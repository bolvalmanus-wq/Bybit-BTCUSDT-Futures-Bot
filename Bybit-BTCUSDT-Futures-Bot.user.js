// ==UserScript==
// @name Bybit BTCUSDT Futures Virtual Analyst
// @namespace https://github.com/bolvalmanus-wq/Bybit-BTCUSDT-Futures-Bot
// @version 1.8.4
// @connect ueqoiudlhyzktdfhdlai.supabase.co
// @grant GM_xmlhttpRequest
// @updateURL https://raw.githubusercontent.com/bolvalmanus-wq/Bybit-BTCUSDT-Futures-Bot/main/Bybit-BTCUSDT-Futures-Bot.user.js
// @downloadURL https://raw.githubusercontent.com/bolvalmanus-wq/Bybit-BTCUSDT-Futures-Bot/main/Bybit-BTCUSDT-Futures-Bot.user.js
// @description Public Bybit market analysis and virtual-only futures simulator. No orders.
// @match https://www.bybit.com/*
// @match https://bybit.com/*
// @run-at document-idle
// ==/UserScript==
(() => {
'use strict';
if (window.__BVA__) return; window.__BVA__=true;
const C={symbol:'BTCUSDT',telemetryUrl:'https://ueqoiudlhyzktdfhdlai.supabase.co/functions/v1/bybit-telemetry-ingest',telemetryToken:'D0Pnn8GqOvQEEkvGm2Du3dhQck11XWj6YUMYKX7W65Ey0sHA',ws:'wss://stream.bybit.com/v5/public/linear',risk:10,reward:30,balance0:1000,fee:.00055,slip:1.5,stale:12000,dailyMax:30};
const K='bva_virtual_v1', $=s=>document.querySelector(s), n=(v,d=2)=>Number.isFinite(v)?v.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d}):'—';
const S={cs:{5:[],15:[],60:[]},price:0,mark:0,bid:0,ask:0,buy:0,sell:0,flow:[],last:0,ws:null,connected:false,status:'Loading',reason:'Loading public data',signal:'WAIT',score:0,pos:null,balance:1000,realized:0,day:new Date().toISOString().slice(0,10),daily:0,w:0,l:0,d:0,history:[],decisions:[],pending:null,telemetryQueue:[],opportunityCandidates:[],lastTelemetryPositionAt:0,lastOpportunitySaveAt:0,bookB:new Map(),bookA:new Map(),imbalance:0,auto:true,paused:false,lastEntry:0,lastCandle:0,lastExitCandle:0,reversalReady:false,panel:null};
function load(){try{const x=JSON.parse(localStorage.getItem(K)||'{}');if(x.v===1){Object.assign(S,{balance:x.balance??1000,realized:x.realized||0,day:x.day||S.day,daily:x.day===S.day?(x.daily||0):0,w:x.w||0,l:x.l||0,d:x.d||0,history:x.history||[],decisions:x.decisions||[],pos:x.pos&&typeof x.pos==='object'?x.pos:null,lastEntry:x.lastEntry||0,auto:x.auto!==false});}}catch(e){}try{S.telemetryQueue=JSON.parse(localStorage.getItem('bva_telemetry_queue_v1')||'[]');if(!Array.isArray(S.telemetryQueue))S.telemetryQueue=[];}catch(_){S.telemetryQueue=[];}try{S.opportunityCandidates=JSON.parse(localStorage.getItem('bva_opportunity_candidates_v1')||'[]');if(!Array.isArray(S.opportunityCandidates))S.opportunityCandidates=[];}catch(_){S.opportunityCandidates=[];}}
function save(){try{localStorage.setItem(K,JSON.stringify({v:1,balance:S.balance,realized:S.realized,day:S.day,daily:S.daily,w:S.w,l:S.l,d:S.d,history:S.history.slice(-500),decisions:(S.decisions||[]).slice(-100),pos:S.pos,lastEntry:S.lastEntry||0,auto:S.auto}));}catch(e){}}
function telemetry(type,extra={}){
  const f=extra.features||S.lastFeatures||null,p=extra.position||S.pos;
  const row={event_type:type,event_time:new Date().toISOString(),market:C.symbol,instrument_type:'linear_perpetual',timeframe:'M5',position_id:extra.position_id||p?.id||null,direction:extra.direction||p?.side||null,price:Number.isFinite(extra.price)?extra.price:(S.mark||S.price||null),payload:{
    status:S.status,connected:S.connected,signal:S.signal,score:S.score,
    long_score:f?.L??null,short_score:f?.H??null,setup:f?.setupReason??null,
    trend_m5:f?.t5??trend(5),trend_m15:f?.t15??trend(15),trend_h1:f?.t60??trend(60),
    regime:f?.reg??null,structure:f?.ms?.bias??null,atr:f?.v??null,rsi:f?.rr??null,
    candle:f?.x?{start:f.x.start,open:f.x.open,high:f.x.high,low:f.x.low,close:f.x.close,volume:f.x.volume,confirmed:f.x.confirmed}:null,
    spread_bps:f?.spread??null,trade_flow:f?.flow??null,orderbook_imbalance:S.imbalance,
    bid:S.bid||null,ask:S.ask||null,mark:S.mark||null,last_price:S.price||null,
    reason:extra.reason||'',pnl:extra.pnl??null,sl:extra.sl??p?.sl??null,tp:extra.tp??p?.tp??null,
    qty:p?.qty??null,entry:p?.entry??null,opened_at:p?.opened??null,
    balance:S.balance,virtual_only:true
  }};
  S.telemetryQueue=S.telemetryQueue||[];S.telemetryQueue.push(row);if(S.telemetryQueue.length>500)S.telemetryQueue.splice(0,S.telemetryQueue.length-500);
  try{localStorage.setItem('bva_telemetry_queue_v1',JSON.stringify(S.telemetryQueue.slice(-200)));}catch(_){}
  render();
}
function addOpportunityCandidate(f){
  const c=f?.x;if(!c)return;
  const entry=S.mark||S.price||c.close;if(!Number.isFinite(entry)||entry<=0)return;
  const side=f.L>=f.H?'LONG':'SHORT',qualified=f.dir===side;
  const id='opp-'+c.start;
  if((S.opportunityCandidates||[]).some(x=>x.id===id))return;
  const blocker=qualified?entryBlockReason(f):f.setupReason;
  S.opportunityCandidates=S.opportunityCandidates||[];
  S.opportunityCandidates.push({id,at:Date.now(),entry,high:entry,low:entry,side,qualified,signal:f.dir,blocker,
    features:{L:f.L,H:f.H,setupReason:f.setupReason,t5:f.t5,t15:f.t15,t60:f.t60,reg:f.reg,ms:f.ms,v:f.v,rr:f.rr,x:f.x,spread:f.spread,flow:f.flow}});
  S.opportunityCandidates=S.opportunityCandidates.slice(-150);
  try{localStorage.setItem('bva_opportunity_candidates_v1',JSON.stringify(S.opportunityCandidates));}catch(_){}
}
function trackOpportunities(price){
  if(!Number.isFinite(price)||price<=0)return;
  const now=Date.now(),keep=[];
  for(const c of (S.opportunityCandidates||[])){
    c.high=Math.max(c.high,price);c.low=Math.min(c.low,price);
    for(const minutes of [5,15,30,60]){
      const key='h'+minutes;
      if(!c[key]&&now-c.at>=minutes*60000){
        const favourable=c.side==='LONG'?c.high-c.entry:c.entry-c.low;
        const adverse=c.side==='LONG'?c.entry-c.low:c.high-c.entry;
        telemetry('opportunity_outcome',{direction:c.side,position_id:c.id,price,
          features:c.features,reason:(c.qualified?'Qualified signal':'WAIT / unqualified')+' · '+c.blocker,
          pnl:null,sl:null,tp:null});
        const last=S.telemetryQueue?.at(-1);
        if(last){last.payload.opportunity={candidate_id:c.id,qualified:c.qualified,original_signal:c.signal,blocker:c.blocker,horizon_minutes:minutes,
          entry:c.entry,observed_high:c.high,observed_low:c.low,mfe_usd:favourable,mae_usd:adverse,
          mfe_pct:favourable/c.entry*100,mae_pct:adverse/c.entry*100};}
        c[key]=true;
      }
    }
    if(now-c.at<60*60000)keep.push(c);
  }
  S.opportunityCandidates=keep;
  if(now-S.lastOpportunitySaveAt>30000){S.lastOpportunitySaveAt=now;try{localStorage.setItem('bva_opportunity_candidates_v1',JSON.stringify(keep));}catch(_){}}
}
function sendTelemetryBatch(batch){
  const body=JSON.stringify({events:batch});
  if(typeof GM_xmlhttpRequest==='function'){
    return new Promise((resolve,reject)=>GM_xmlhttpRequest({method:'POST',url:C.telemetryUrl,headers:{'Content-Type':'application/json','x-bva-token':C.telemetryToken},data:body,timeout:15000,onload:r=>{try{const j=JSON.parse(r.responseText||'{}');if(r.status<200||r.status>=300||!j.ok)throw Error(j.error||('HTTP '+r.status));resolve(j);}catch(e){reject(e);}},onerror:()=>reject(Error('নেটওয়ার্ক/CSP সংযোগ ব্যর্থ')),ontimeout:()=>reject(Error('সিঙ্ক টাইমআউট'))}));
  }
  return fetch(C.telemetryUrl,{method:'POST',headers:{'Content-Type':'application/json','x-bva-token':C.telemetryToken},body,keepalive:true,cache:'no-store'}).then(async r=>{const j=await r.json();if(!r.ok||!j.ok)throw Error(j.error||('HTTP '+r.status));return j;});
}
async function flushTelemetry(){
  if(!S.telemetryQueue?.length||S.telemetryBusy)return;
  S.telemetryBusy=true;const batch=S.telemetryQueue.slice(0,25);
  try{await sendTelemetryBatch(batch);
    S.telemetryQueue.splice(0,batch.length);try{localStorage.setItem('bva_telemetry_queue_v1',JSON.stringify(S.telemetryQueue.slice(-200)));}catch(_){}
    S.telemetryStatus=S.telemetryQueue.length?'অপেক্ষমাণ ('+S.telemetryQueue.length+')':'সিঙ্ক হয়েছে';
  }catch(e){S.telemetryStatus='সিঙ্ক ব্যর্থ · '+String(e?.message||e).slice(0,55);}
  finally{S.telemetryBusy=false;render();}
}
function day(){const d=new Date().toISOString().slice(0,10);if(S.day!==d){S.day=d;S.daily=0;save();}}
const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
function ema(a,p){if(a.length<p)return null;let v=avg(a.slice(0,p)),k=2/(p+1);for(let i=p;i<a.length;i++)v=a[i]*k+v*(1-k);return v;}
function rsi(a,p=14){if(a.length<p+1)return null;let u=0,d=0;for(let i=a.length-p;i<a.length;i++){let z=a[i]-a[i-1];if(z>0)u+=z;else d-=z;}return d===0?100:100-100/(1+u/d);}
function atr(c,p=14){if(c.length<p+1)return null;let z=[];for(let i=c.length-p;i<c.length;i++){let x=c[i],q=c[i-1];z.push(Math.max(x.high-x.low,Math.abs(x.high-q.close),Math.abs(x.low-q.close)));}return avg(z);}
function trend(tf){let c=S.cs[tf],a=c.map(x=>x.close);if(a.length<55)return '?';let e9=ema(a,9),e21=ema(a,21),e50=ema(a,50),v=a.at(-1);return v>e21&&e9>e21&&e21>e50?'UP':v<e21&&e9<e21&&e21<e50?'DOWN':'RANGE';}
function structure(c){let piv=[];for(let i=2;i<c.length-2;i++){let x=c[i],ph=x.high>c[i-1].high&&x.high>c[i-2].high&&x.high>=c[i+1].high&&x.high>=c[i+2].high,pl=x.low<c[i-1].low&&x.low<c[i-2].low&&x.low<=c[i+1].low&&x.low<=c[i+2].low;if(ph)piv.push({i,type:'H',v:x.high});if(pl)piv.push({i,type:'L',v:x.low});}let hs=piv.filter(x=>x.type==='H').slice(-2),ls=piv.filter(x=>x.type==='L').slice(-2);let bias='RANGE';if(hs.length===2&&ls.length===2){if(hs[1].v>hs[0].v&&ls[1].v>ls[0].v)bias='BULL HH/HL';else if(hs[1].v<hs[0].v&&ls[1].v<ls[0].v)bias='BEAR LH/LL';}return {bias,highs:hs,lows:ls};}
function zones(c){let out=[];for(let i=Math.max(2,c.length-45);i<c.length-2;i++){let a=c[i],b=c[i+1],d=c[i+2];if(d.low>a.high)out.push({type:'BULL FVG',low:a.high,high:d.low,at:d.start});if(d.high<a.low)out.push({type:'BEAR FVG',low:d.high,high:a.low,at:d.start});let body=Math.abs(a.close-a.open),rng=a.high-a.low;if(rng>0&&body/rng>.62&&Math.abs(b.close-b.open)<body*.65){out.push({type:a.close>a.open?'BULL OB':'BEAR OB',low:a.low,high:a.high,at:a.start});}}return out.slice(-12);}
function regime(c,v){if(c.length<25||!v)return 'UNKNOWN';let recent=c.slice(-20),ranges=recent.map(x=>x.high-x.low),avgR=avg(ranges),net=Math.abs(recent.at(-1).close-recent[0].open),sum=ranges.reduce((a,b)=>a+b,0),eff=sum?net/sum:0;return eff>.42?'TRENDING':avgR<v*.72?'QUIET':'CHOP / RANGE';}
function liquidation(p){const mmr=.0033,lev=p.leverage||1,q=p.qty,fee=C.fee,extra=p.extraMargin||0,mmDeduction=0;if(!q||lev<=0)return null;const num=p.side==='LONG'?(p.entry*q-p.entry*q/lev-extra/(1-fee)-mmDeduction):(p.entry*q+p.entry*q/lev+extra/(1+fee)+mmDeduction);const den=p.side==='LONG'?q*(1-mmr):q*(1+mmr);return den>0?Math.max(0,num/den):null;}
function applyFunding(rate,ts){let p=S.pos;if(!p||!Number.isFinite(rate)||!ts||Date.now()<ts||p.lastFundingAt===ts)return;let notional=p.qty*(S.mark||S.price||p.entry),cost=notional*rate*(p.side==='LONG'?1:-1);p.fundingPaid=(p.fundingPaid||0)+cost;p.lastFundingAt=ts;S.balance-=cost;S.realized-=cost;day();S.daily-=cost;save();}
function features(){let c=S.cs[5];if(c.length<60)return null;let a=c.map(x=>x.close),x=c.at(-1),prev=c.at(-2),v=atr(c),rr=rsi(a),e9=ema(a,9),e21=ema(a,21),e50=ema(a,50),ranges=c.slice(-21,-1).map(x=>x.high-x.low),ar=avg(ranges),range=Math.max(x.high-x.low,1e-8),body=Math.abs(x.close-x.open),bodyRatio=body/range,hi=Math.max(...c.slice(-21,-1).map(z=>z.high)),lo=Math.min(...c.slice(-21,-1).map(z=>z.low)),sweepL=x.low<lo&&x.close>lo,sweepH=x.high>hi&&x.close<hi,flow=S.buy+S.sell?(S.buy-S.sell)/(S.buy+S.sell):0,spread=S.bid&&S.ask?(S.ask-S.bid)/((S.ask+S.bid)/2)*10000:null,t5=trend(5),t15=trend(15),t60=trend(60),ms=structure(c),zs=zones(c),near=zs.filter(z=>x.close>=z.low-v*.35&&x.close<=z.high+v*.35),bullGap=near.some(z=>z.type==='BULL FVG'),bearGap=near.some(z=>z.type==='BEAR FVG'),bullOB=near.some(z=>z.type==='BULL OB'),bearOB=near.some(z=>z.type==='BEAR OB'),reg=regime(c,v);let L=0,H=0,why=[];
if(t5==='UP')L+=2;if(t5==='DOWN')H+=2;if(t15==='UP')L+=1.5;if(t15==='DOWN')H+=1.5;if(t60==='UP')L+=1;if(t60==='DOWN')H+=1;
if(x.close>e9&&x.close>e21)L++;if(x.close<e9&&x.close<e21)H++;
if(rr!==null){if(rr>48&&rr<70)L+=.7;if(rr<52&&rr>30)H+=.7;}
if(bodyRatio>=.55&&x.close>x.open)L+=.8;if(bodyRatio>=.55&&x.close<x.open)H+=.8;
if(sweepL)L+=1.5;if(sweepH)H+=1.5;if(bullGap)L+=.7;if(bearGap)H+=.7;if(bullOB)L+=.7;if(bearOB)H+=.7;if(ms.bias==='BULL HH/HL')L+=1;if(ms.bias==='BEAR LH/LL')H+=1;if(flow>.12)L++;if(flow<-.12)H++;if(S.imbalance>.18)L+=.7;if(S.imbalance<-.18)H+=.7;
if(ar&&range<ar*.45){L*=.75;H*=.75;why.push('small candle');}if(ar&&range>ar*2.4){L*=.8;H*=.8;why.push('large candle');}if(spread!==null&&spread>8)why.push('wide spread');if(reg==='CHOP / RANGE')why.push('choppy market');if(t5==='RANGE')why.push('M5 range');
let longContext=t15==='UP'||t60==='UP'||ms.bias==='BULL HH/HL',shortContext=t15==='DOWN'||t60==='DOWN'||ms.bias==='BEAR LH/LL';
let longPullback=!!(e21&&x.low<=e21+v*.35&&x.close>e21&&x.close>x.open),shortPullback=!!(e21&&x.high>=e21-v*.35&&x.close<e21&&x.close<x.open);
let longBreakout=x.close>hi&&bodyRatio>=.5&&x.close>x.open,shortBreakout=x.close<lo&&bodyRatio>=.5&&x.close<x.open;
let longReversal=sweepL&&x.close>x.open&&bodyRatio>=.35,shortReversal=sweepH&&x.close<x.open&&bodyRatio>=.35;
let longZone=(bullGap||bullOB)&&x.close>x.open,shortZone=(bearGap||bearOB)&&x.close<x.open;
let longSetup=(longContext&&(longPullback||longZone||longReversal))||(longBreakout&&t15!=='DOWN'&&t60!=='DOWN');
let shortSetup=(shortContext&&(shortPullback||shortZone||shortReversal))||(shortBreakout&&t15!=='UP'&&t60!=='UP');
let longType=longBreakout?'Breakout':longReversal?'Liquidity sweep/reclaim':longPullback?'EMA21 pullback':longZone?'Demand zone reaction':'No confirmed LONG setup';
let shortType=shortBreakout?'Breakout':shortReversal?'Liquidity sweep/reclaim':shortPullback?'EMA21 pullback':shortZone?'Supply zone reaction':'No confirmed SHORT setup';
let scoreLong=L>=6&&L-H>=2,scoreShort=H>=6&&H-L>=2;
let dir=scoreLong&&longSetup?'LONG':scoreShort&&shortSetup?'SHORT':'WAIT';
let setupReason=dir==='LONG'?longType:dir==='SHORT'?shortType:(scoreLong&&!longSetup?longType:scoreShort&&!shortSetup?shortType:'Score confirmation missing');
return {x,v,rr,ar,range,bodyRatio,flow,imbalance:S.imbalance,spread,t5,t15,t60,L,H,score:Math.max(L,H),dir,why,sweepL,sweepH,ms,reg,zones:zs,near,longSetup,shortSetup,longType,shortType,setupReason,longBreakout,shortBreakout,longPullback,shortPullback};}
function entryBlockReason(f){day();if(!S.auto)return 'অটো এন্ট্রি বন্ধ';if(S.paused)return 'এন্ট্রি বিরতিতে আছে';if(S.pos)return 'আগের পজিশন এখনো খোলা';if(S.daily<=-C.dailyMax)return 'দৈনিক সর্বোচ্চ ক্ষতির সীমা';if(Date.now()-S.lastEntry<300000&&!S.reversalReady)return 'আগের এন্ট্রির ৫ মিনিটের বিরতি';if(!S.connected)return 'লাইভ সংযোগ নেই';if(!S.last||Date.now()-S.last>C.stale)return 'লাইভ ডেটা পুরোনো';if(!S.price)return 'বর্তমান দাম পাওয়া যায়নি';if(!f?.v)return 'ATR/ক্যান্ডেল ডেটা অসম্পূর্ণ';if(f.spread!==null&&f.spread>8)return 'Spread ৮ bps-এর বেশি';return '';}
function entryTimingReason(f,side){const c=S.cs[5],x=f?.x;if(!x||!f?.v||c.length<25)return '';const prev=c.slice(-13,-1),res=Math.max(...prev.map(z=>z.high)),sup=Math.min(...prev.map(z=>z.low)),e21=ema(c.map(z=>z.close),21),range=Math.max(x.high-x.low,1e-8),body=Math.abs(x.close-x.open),upper=x.high-Math.max(x.open,x.close),lower=Math.min(x.open,x.close)-x.low,extended=side==='LONG'?(x.close-e21)/f.v:(e21-x.close)/f.v,nearLevel=side==='LONG'?res-x.close<=f.v*.22&&res-x.close>=-f.v*.12:x.close-sup<=f.v*.22&&x.close-sup>=-f.v*.12,rejection=side==='LONG'?upper/range>.42&&x.close<x.open+body*.72:lower/range>.42&&x.close>x.open-body*.72,impulse=body/f.v>.72;if(extended>1.35&&impulse&&!f[side==='LONG'?'longBreakout':'shortBreakout'])return 'দাম EMA21 থেকে অনেক দূরে সরে গেছে—পুলব্যাক/রিটেস্টের অপেক্ষা';if(nearLevel&&rejection&&!f[side==='LONG'?'longBreakout':'shortBreakout'])return side==='LONG'?'কাছের রেজিস্ট্যান্সে বিক্রির চাপ—ব্রেকআউট নিশ্চিত হওয়া পর্যন্ত অপেক্ষা':'কাছের সাপোর্টে কেনার চাপ—ব্রেকডাউন নিশ্চিত হওয়া পর্যন্ত অপেক্ষা';return '';} function recordDecision(kind,side,f,reason){let row={at:Date.now(),kind,side:side||'—',score:f?.score??0,long:f?.L??0,short:f?.H??0,reason:reason||''};S.decisions=S.decisions||[];let last=S.decisions.at(-1),emit=true;if(last&&last.kind===row.kind&&last.side===row.side&&last.reason===row.reason&&last.at>row.at-4000){last.at=row.at;last.score=row.score;last.long=row.long;last.short=row.short;emit=false;}else S.decisions.push(row);S.decisions=S.decisions.slice(-100);save();if(emit)telemetry('decision',{direction:side,features:f,reason:reason||kind});}
function open(side,f){let blocked=entryBlockReason(f);if(blocked)return false;let entry=S.price*(1+(side==='LONG'?1:-1)*C.slip/10000),dist=Math.max(f.v*1.25,entry*.0012),riskQty=C.risk/dist,marginQty=(S.balance*.9)/entry,qty=Math.min(riskQty,marginQty),notional=qty*entry,margin=notional,actualRisk=qty*dist;if(!Number.isFinite(qty)||qty<=0||margin>S.balance*.9)return false;
S.pos={id:'bva-'+Date.now().toString(36),side,entry,qty,margin,sl:entry+(side==='LONG'?-dist:dist),tp:entry+(side==='LONG'?3*dist:-3*dist),initial:dist,risk:actualRisk,fees:notional*C.fee,peak:entry,trail:false,partial:false,leverage:1,fundingPaid:0,lastFunding:Date.now(),opened:Date.now(),qtyInitial:qty};S.lastEntry=Date.now();S.reversalReady=false;S.reason='Virtual '+side+' opened';save();telemetry('position_open',{direction:side,features:f,position:S.pos,reason:'Virtual entry · '+f.setupReason});return true;}
function attemptPending(){let p=S.pending;if(!p)return;if(Date.now()-p.at>60000){recordDecision('EXPIRED',p.side,p.f,'এক মিনিটের মধ্যে সাময়িক বাধা দূর হয়নি');S.pending=null;return;}let live=features();if(!live||live.dir!==p.side){recordDecision('SETUP LOST',p.side,live||p.f,'লাইভ বাজারে আগের এন্ট্রি সেটআপ আর নিশ্চিত নেই');S.pending=null;return;}p.f=live;let blocked=entryBlockReason(live);if(blocked){let transient=['লাইভ সংযোগ নেই','লাইভ ডেটা পুরোনো','বর্তমান দাম পাওয়া যায়নি','Spread ৮ bps-এর বেশি'].includes(blocked);recordDecision(transient?'RETRY WAIT':'BLOCKED',p.side,live,blocked);if(!transient)S.pending=null;return;}if(open(p.side,live)){recordDecision('ENTRY',p.side,live,'সেটআপ নিশ্চিত: '+live.setupReason);S.pending=null;render();}}
function close(price,why){let p=S.pos;if(!p)return;let raw=(price-p.entry)*p.qty*(p.side==='LONG'?1:-1),fees=p.fees+price*p.qty*C.fee,slip=price*p.qty*C.slip/10000,pnl=raw-fees-slip,totalPnl=(p.realizedPartial||0)+pnl-(p.fundingPaid||0);S.balance+=pnl;S.realized+=pnl;day();S.daily+=pnl;if(Math.abs(totalPnl)<.005)S.d++;else if(totalPnl>0)S.w++;else S.l++;S.history.push({id:p.id,side:p.side,pnl:totalPnl,grossPnl:raw+(p.realizedPartial||0),fees:fees+slip,partialPnl:p.realizedPartial||0,why,at:Date.now(),opened:p.opened,entry:p.entry,exit:price,qty:p.qtyInitial||p.qty,movePct:(price-p.entry)/p.entry*100*(p.side==='LONG'?1:-1),funding:p.fundingPaid||0,manual:why==='ম্যানুয়াল ভার্চুয়াল ক্লোজ'||why==='লাভ তুলে নেওয়া হয়েছে'});telemetry('position_close',{direction:p.side,position:p,price,pnl:totalPnl,reason:why,features:S.lastFeatures});S.pos=null;S.reason='Closed '+why+' · '+(totalPnl>=0?'+':'')+'$'+n(totalPnl);save();render();}
function manage(){let p=S.pos;if(!p||!S.price)return;let px=S.mark||S.price,move=(px-p.entry)*(p.side==='LONG'?1:-1),liq=liquidation(p);if(liq!==null&&((p.side==='LONG'&&px<=liq)||(p.side==='SHORT'&&px>=liq))){close(px,'Estimated liquidation (Mark Price)');return;}
let f=features();if(f?.x?.confirmed&&p.lastExitCandle!==f.x.start){p.lastExitCandle=f.x.start;let reverse=p.side==='LONG'?f.dir==='SHORT':f.dir==='LONG';if(reverse){close(px,'Confirmed M5 trend reversal: '+f.setupReason);S.reversalReady=true;return;}}
if(!p.partial&&move>=p.initial*1.5){let q=p.qty*.5,raw=move*q,fee=px*q*C.fee,slip=px*q*C.slip/10000,part=raw-fee-slip;S.balance+=part;S.realized+=part;day();S.daily+=part;p.realizedPartial=(p.realizedPartial||0)+part;p.qty-=q;p.partial=true;p.tp=null;p.sl=p.side==='LONG'?Math.max(p.sl,p.entry+p.entry*C.fee*2):Math.min(p.sl,p.entry-p.entry*C.fee*2);save();telemetry('partial_close',{position:p,price:px,pnl:part,reason:'1.5R partial profit'});}
if(move>p.initial*1.25){p.trail=true;p.peak=p.side==='LONG'?Math.max(p.peak,px):Math.min(p.peak,px);let av=atr(S.cs[5]),trailDist=Math.max((av||p.initial)*1.8,p.initial*.8),recent=S.cs[5].filter(z=>z.confirmed).slice(-5),swing=p.side==='LONG'?Math.min(...recent.map(z=>z.low)):Math.max(...recent.map(z=>z.high));let candidate=p.side==='LONG'?Math.max(p.peak-trailDist,swing-(av||0)*.15):Math.min(p.peak+trailDist,swing+(av||0)*.15);p.sl=p.side==='LONG'?Math.max(p.sl,candidate):Math.min(p.sl,candidate);}
if((p.side==='LONG'&&px<=p.sl)||(p.side==='SHORT'&&px>=p.sl))close(px,p.trail?'Dynamic ATR / swing trailing stop':'Stop loss');else if(!p.partial&&p.tp&&((p.side==='LONG'&&px>=p.tp)||(p.side==='SHORT'&&px<=p.tp)))close(px,'Take profit');}
function runBacktest(){
let c=S.cs[5].filter(x=>x.confirmed),trades=[],balance=1000,skipTo=0;
for(let i=60;i<c.length-2;i++){if(i<skipTo)continue;let h=c.slice(0,i+1),cl=h.map(x=>x.close),a=ema(cl,9),b=ema(cl,21),d=ema(cl,50),r=rsi(cl),v=atr(h),x=h.at(-1);if(!v||!d)continue;
let side=a>b&&b>d&&x.close>x.open&&r>48&&r<72?'LONG':a<b&&b<d&&x.close<x.open&&r<52&&r>28?'SHORT':null;if(!side)continue;
let entry=c[i+1].open*(1+(side==='LONG'?1:-1)*C.slip/10000),dist=Math.max(v*1.25,entry*.0012),qty=Math.min(C.risk/dist,balance*.9/entry);if(!Number.isFinite(qty)||qty<=0)continue;
let sl=entry+(side==='LONG'?-dist:dist),tp=entry+(side==='LONG'?3*dist:-3*dist),half=qty*.5,partial=false,partPnl=0,exit=entry,why='End of sample',exitAt=i+1;
for(let j=i+1;j<c.length;j++){let z=c[j],stop=side==='LONG'?z.low<=sl:z.high>=sl,target=side==='LONG'?z.high>=tp:z.low<=tp;
if(stop){exit=sl;why='Stop';exitAt=j;break;}if(!partial){let hit=side==='LONG'?z.high>=entry+1.5*dist:z.low<=entry-1.5*dist;if(hit){partial=true;let px=entry+(side==='LONG'?1:-1)*1.5*dist;partPnl=(px-entry)*half*(side==='LONG'?1:-1)-px*half*C.fee-px*half*C.slip/10000;sl=entry+(side==='LONG'?1:-1)*entry*C.fee*2;}}
if(target){exit=tp;why='Target';exitAt=j;break;}if(j===c.length-1){exit=z.close;exitAt=j;}}
let remain=partial?half:qty,raw=(exit-entry)*remain*(side==='LONG'?1:-1),pnl=partPnl+raw-qty*entry*C.fee-exit*remain*C.fee-exit*remain*C.slip/10000;balance+=pnl;trades.push({side,pnl,why});skipTo=exitAt;}
let wins=trades.filter(t=>t.pnl>0).length,loss=trades.filter(t=>t.pnl<0).length,net=trades.reduce((a,t)=>a+t.pnl,0),wr=wins+loss?100*wins/(wins+loss):0;S.backtest={count:trades.length,wins,loss,net,wr,balance};return S.backtest;}
function evaluate(){
 day();
 const f=features();
 if(!f){S.signal='WAIT';S.reason='Collecting 60 M5 candles…';render();return;}
 S.lastFeatures=f;S.score=f.score;S.signal=f.dir;
 S.reason='M5 '+f.t5+' / M15 '+f.t15+' / H1 '+f.t60+' · '+f.ms.bias+' · '+f.reg+' · Long '+n(f.L,1)+' vs Short '+n(f.H,1)+' · Setup: '+f.setupReason+(f.why.length?' · '+f.why.join(', '):'');
 const c=S.cs[5].at(-1);
 // Closed candles are used for market-history telemetry only. Entry evaluation runs on every live M5 update.
 if(c?.confirmed&&c.start!==S.lastCandle){
   S.lastCandle=c.start;
   telemetry('market_snapshot',{features:f,reason:'Confirmed M5 candle'});
   addOpportunityCandidate(f);
   if(f.dir==='WAIT'){
     let r=f.L>=6&&f.L-f.H>=2?'LONG setup নেই: '+f.longType:f.H>=6&&f.H-f.L>=2?'SHORT setup নেই: '+f.shortType:'স্কোর/দিকের confirmation যথেষ্ট নয়';
     recordDecision('WAIT','—',f,r);
   }
 }
 if(f.dir!=='WAIT'){
   const timingWait=entryTimingReason(f,f.dir);
   if(timingWait){S.reason+=' · সময় যাচাই: '+timingWait;recordDecision('TIMING WAIT',f.dir,f,timingWait);}
   else {const blocked=entryBlockReason(f);
   if(blocked){
     S.reason+=' · এন্ট্রি আটকে আছে: '+blocked;
     recordDecision('BLOCKED',f.dir,f,blocked);
   } else if(!S.pos){
     if(open(f.dir,f)){
       recordDecision('ENTRY',f.dir,f,'লাইভ M5 সেটআপ নিশ্চিত: '+f.setupReason);
       S.pending=null;
     } else {
       const why='এন্ট্রি তৈরি হয়নি: পরিমাণ/ব্যালেন্স/রিস্ক হিসাব গ্রহণযোগ্য নয়';
       S.reason+=' · '+why;
       recordDecision('BLOCKED',f.dir,f,why);
     }
   }}
 } else if(S.pending){
   recordDecision('SETUP LOST',S.pending.side,f,'লাইভ M5 সেটআপ আর নিশ্চিত নেই');
   S.pending=null;
 }
 render();
}
async function klines(tf){let u='https://api.bybit.com/v5/market/kline?category=linear&symbol=BTCUSDT&interval='+tf+'&limit=300',r=await fetch(u,{cache:'no-store'});if(!r.ok)throw Error('Bybit HTTP '+r.status);let j=await r.json();if(j.retCode!==0)throw Error(j.retMsg);return j.result.list.reverse().map(z=>({start:+z[0],open:+z[1],high:+z[2],low:+z[3],close:+z[4],volume:+z[5],confirmed:+z[0]+({5:300000,15:900000,60:3600000}[tf])<=Date.now()}));}
async function boot(){try{for(let tf of [5,15,60])S.cs[tf]=await klines(tf);S.last=Date.now();connect();evaluate();}catch(e){S.status='REST error';S.reason=e.message;render();setTimeout(boot,10000);}}
function connect(){try{S.ws?.close();let w=new WebSocket(C.ws);S.ws=w;w.onopen=()=>{S.connected=true;S.status='Live feed connected';attemptPending();w.send(JSON.stringify({op:'subscribe',args:['kline.5.BTCUSDT','kline.15.BTCUSDT','kline.60.BTCUSDT','publicTrade.BTCUSDT','orderbook.50.BTCUSDT','tickers.BTCUSDT']}));render();};w.onmessage=e=>{let m;try{m=JSON.parse(e.data);}catch(_){return;}if(!m.topic)return;S.last=Date.now();
if(m.topic.startsWith('kline.')){let tf=+m.topic.split('.')[1];for(let z of m.data||[]){let c={start:+z.start,open:+z.open,high:+z.high,low:+z.low,close:+z.close,volume:+z.volume,confirmed:!!z.confirm},a=S.cs[tf],i=a.findIndex(q=>q.start===c.start);if(i>=0)a[i]=c;else{a.push(c);a.sort((x,y)=>x.start-y.start);if(a.length>300)a.shift();}}if(tf===5)evaluate();}
else if(m.topic==='publicTrade.BTCUSDT'){for(let t of m.data||[])S.flow.push({at:+t.T,side:t.S,qty:+t.v});S.flow=S.flow.filter(t=>t.at>Date.now()-60000);S.buy=S.flow.filter(t=>t.side==='Buy').reduce((a,b)=>a+b.qty,0);S.sell=S.flow.filter(t=>t.side==='Sell').reduce((a,b)=>a+b.qty,0);}
else if(m.topic.startsWith('orderbook.')){let d=m.data;if(m.type==='snapshot'){S.bookB.clear();S.bookA.clear();}for(let [p,q] of d.b||[]){p=+p;q=+q;if(q)S.bookB.set(p,q);else S.bookB.delete(p);}for(let [p,q] of d.a||[]){p=+p;q=+q;if(q)S.bookA.set(p,q);else S.bookA.delete(p);}let bids=[...S.bookB.entries()].sort((a,b)=>b[0]-a[0]).slice(0,10),asks=[...S.bookA.entries()].sort((a,b)=>a[0]-b[0]).slice(0,10);if(bids.length)S.bid=bids[0][0];if(asks.length)S.ask=asks[0][0];let bv=bids.reduce((z,x)=>z+x[0]*x[1],0),av=asks.reduce((z,x)=>z+x[0]*x[1],0);S.imbalance=bv+av?(bv-av)/(bv+av):0;}
else if(m.topic==='tickers.BTCUSDT'){let d=m.data||{};S.price=+(d.lastPrice||S.price);S.mark=+(d.markPrice||S.price);S.bid=+(d.bid1Price||S.bid);S.ask=+(d.ask1Price||S.ask);trackOpportunities(S.mark||S.price);if(d.fundingRate!==undefined){let next=+d.nextFundingTime;if(S.pos&&S.nextFundingTime&&next>S.nextFundingTime)applyFunding(S.fundingRate,S.nextFundingTime);S.fundingRate=+d.fundingRate;if(next)S.nextFundingTime=next;}manage();attemptPending();render();}};
w.onerror=()=>{S.status='WebSocket error';render();};w.onclose=()=>{S.connected=false;S.status='Disconnected — reconnecting';render();setTimeout(connect,5000);};}catch(e){S.connected=false;setTimeout(connect,8000);}}
function styles(){let s=document.createElement('style');s.textContent=`
#bva{position:fixed;z-index:2147483646;top:64px;right:8px;width:92vw;max-width:96vw;min-width:260px;max-height:90vh;display:flex;flex-direction:column;overflow:hidden;container-type:inline-size;background:radial-gradient(ellipse at 8% 0%,#203a58 0%,transparent 42%),linear-gradient(155deg,#0c1422,#101d30 60%,#101827);color:#edf4ff;border:1px solid #35516f;border-radius:18px;box-shadow:0 18px 55px #000b,0 0 0 1px #ffffff08 inset;font:calc(13px * var(--ui-scale,1))/1.38 system-ui,-apple-system,sans-serif;touch-action:pan-y;--ui-scale:1}
#bva *{box-sizing:border-box;min-width:0}
#bva header{flex:0 0 auto;background:linear-gradient(100deg,#172b43,#203b58);border-bottom:1px solid #45617d;padding:clamp(9px,3cqi,15px);display:flex;justify-content:space-between;align-items:center;gap:8px;cursor:move;touch-action:none;user-select:none;-webkit-user-select:none;font-size:clamp(13px,3.7cqi,17px);font-weight:800;letter-spacing:.02em}
#bva .brand{display:flex;align-items:center;gap:8px}
#bva .live-dot{width:8px;height:8px;border-radius:50%;background:#3ce2a0;box-shadow:0 0 12px #3ce2a0;flex:0 0 auto}
#bva .body{padding:clamp(8px,2.8cqi,14px);display:grid;gap:clamp(7px,2.2cqi,11px);overflow:auto;min-height:0;overscroll-behavior:contain;align-content:start}
#bva .section-title{font-size:clamp(10px,2.8cqi,12px);font-weight:800;color:#a9bfd8;text-transform:uppercase;letter-spacing:.08em;margin-bottom:6px}
#bva .grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
#bva .grid.three{grid-template-columns:repeat(3,minmax(0,1fr))}
#bva .tile{background:linear-gradient(145deg,#1b2b40,#172538);border:1px solid #2d435d;padding:clamp(8px,2.5cqi,12px);border-radius:12px;overflow-wrap:anywhere;min-width:0;box-shadow:0 4px 12px #0002}
#bva small{display:block;color:#9eb3ca;font-size:clamp(9px,2.5cqi,11px);line-height:1.35;margin-bottom:3px}
#bva strong{font-size:clamp(14px,4.4cqi,21px);font-weight:800;line-height:1.2;overflow-wrap:anywhere}
#bva .hero{padding:clamp(11px,3.4cqi,17px);background:linear-gradient(125deg,#183651,#17283d 65%,#1c2940);border:1px solid #3c5d7a;border-radius:14px}
#bva .hero .signal{font-size:clamp(22px,8cqi,36px);font-weight:900;letter-spacing:.03em}
#bva .hero .sub{color:#a9bfd8;font-size:clamp(10px,2.8cqi,12px)}
#bva .metric{font-size:clamp(17px,5.5cqi,26px);font-weight:850;letter-spacing:-.02em}
#bva .green{color:#48e2a4}#bva .red{color:#ff778b}#bva .amber{color:#ffd27a}#bva .muted{color:#9eb3ca}
#bva .row{display:flex;gap:6px;justify-content:space-between;align-items:center;flex-wrap:wrap}
#bva button{background:linear-gradient(180deg,#2b4a69,#203750);color:#f2f7ff;border:1px solid #4a6887;border-radius:9px;padding:8px 10px;font-size:clamp(10px,2.8cqi,12px);font-weight:700;touch-action:manipulation;max-width:100%}
#bva .primary{background:linear-gradient(120deg,#176a62,#214d68);border-color:#3b9b91}
#bva .danger{background:linear-gradient(120deg,#5a2636,#3d2637);border-color:#8a4b5d}
#bva .hidden{display:none}
#bva .log{max-height:220px;overflow:auto;display:grid;gap:7px}
#bva .trade{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 8px;padding:9px;border:1px solid #304761;border-radius:10px;background:#101d2d}
#bva .trade-time{font-size:clamp(11px,3cqi,13px);font-weight:800;color:#eaf2ff}
#bva .trade-detail{font-size:clamp(9px,2.5cqi,11px);color:#a9bfd1;overflow-wrap:anywhere}
#bva .trade-pnl{font-size:clamp(15px,4.6cqi,20px);font-weight:900;text-align:right;align-self:center}
#bva .bva-grip{position:absolute;right:2px;bottom:2px;width:30px;height:30px;z-index:5;border-radius:9px 0 14px 0;background:linear-gradient(135deg,#41688e,#263e5a);color:#fff;display:grid;place-items:center;font-size:19px;line-height:1;touch-action:none;user-select:none;box-shadow:0 0 12px #0005}
#bva .body{padding-bottom:36px}
@container (max-width:340px){#bva .grid.three{grid-template-columns:repeat(2,minmax(0,1fr))}#bva .hero .signal{font-size:23px}#bva .trade{grid-template-columns:minmax(0,1fr)}#bva .trade-pnl{text-align:left}}
#bva header{font-size:calc(15px * var(--ui-scale));padding:calc(12px * var(--ui-scale))}
#bva .body{padding:calc(11px * var(--ui-scale));gap:calc(9px * var(--ui-scale));padding-bottom:calc(34px * var(--ui-scale))}
#bva .section-title{font-size:calc(11px * var(--ui-scale));margin-bottom:calc(5px * var(--ui-scale))}
#bva .grid{gap:calc(7px * var(--ui-scale))}
#bva .tile{padding:calc(10px * var(--ui-scale));border-radius:calc(12px * var(--ui-scale))}
#bva small{font-size:calc(10px * var(--ui-scale));margin-bottom:calc(3px * var(--ui-scale))}
#bva strong{font-size:calc(18px * var(--ui-scale));line-height:1.18}
#bva .hero{padding:calc(13px * var(--ui-scale));border-radius:calc(14px * var(--ui-scale))}
#bva .hero .signal{font-size:calc(30px * var(--ui-scale))}
#bva .hero .sub{font-size:calc(11px * var(--ui-scale))}
#bva .metric{font-size:calc(22px * var(--ui-scale))}
#bva button{padding:calc(8px * var(--ui-scale)) calc(10px * var(--ui-scale));font-size:calc(11px * var(--ui-scale))}
#bva .trade{padding:calc(8px * var(--ui-scale));gap:calc(4px * var(--ui-scale)) calc(8px * var(--ui-scale))}
#bva .trade-time{font-size:calc(12px * var(--ui-scale))}#bva .trade-detail{font-size:calc(10px * var(--ui-scale))}#bva .trade-pnl{font-size:calc(18px * var(--ui-scale))}
#bva .position-card{border:1px solid #3a607d;background:linear-gradient(135deg,#1a344b,#132337 72%);padding:calc(12px * var(--ui-scale));border-radius:calc(15px * var(--ui-scale));box-shadow:0 8px 22px #0003}
#bva .position-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:calc(9px * var(--ui-scale))}
#bva .position-side{font-weight:900;font-size:calc(14px * var(--ui-scale));letter-spacing:.06em;padding:4px 9px;border-radius:8px;background:#ffffff12}
#bva .position-pnl{font-size:calc(28px * var(--ui-scale));font-weight:950;letter-spacing:-.04em;line-height:1.1;transition:color .2s,transform .2s;text-align:right}
#bva .position-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:calc(7px * var(--ui-scale))}
#bva .position-cell{padding:calc(7px * var(--ui-scale));border-radius:9px;background:#07142166;border:1px solid #ffffff0b}
#bva .position-cell b{display:block;font-size:calc(13px * var(--ui-scale));overflow-wrap:anywhere}
#bva .position-empty{color:#b9c9d9;font-size:calc(12px * var(--ui-scale));padding:calc(8px * var(--ui-scale)) 0}
#bva .position-live{font-size:calc(10px * var(--ui-scale));color:#9fb6ca}
#bva .position-card.no-position{border-color:#31465c;background:linear-gradient(135deg,#18283a,#121f30)}
#bva .bva-grip{width:calc(30px * var(--ui-scale));height:calc(30px * var(--ui-scale));font-size:calc(19px * var(--ui-scale))}
@media(max-width:360px){#bva .position-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
`;document.head.append(s);}
function render(){if(!S.panel)return;let p=S.pos,u=p?(S.mark-p.entry)*p.qty*(p.side==='LONG'?1:-1)-p.fees:0,total=S.w+S.l,profit=S.history.filter(x=>x.pnl>0).reduce((a,x)=>a+x.pnl,0),loss=-S.history.filter(x=>x.pnl<0).reduce((a,x)=>a+x.pnl,0);$('#bva-status').textContent=S.status;const ts=$('#bva-telemetry');if(ts)ts.textContent='ডেটা সিঙ্ক: '+(S.telemetryStatus|| (S.telemetryQueue?.length?'অপেক্ষমাণ ('+S.telemetryQueue.length+')':'প্রস্তুত'));$('#bva-price').textContent=S.price?'$'+n(S.price,1):'—';$('#bva-signal').textContent=S.signal;$('#bva-signal').className='signal '+(S.signal==='LONG'?'green':S.signal==='SHORT'?'red':'muted');$('#bva-score').textContent=n(S.score,1);$('#bva-reason').textContent=S.reason;$('#bva-diag').innerHTML=(S.decisions||[]).slice(-8).reverse().map(x=>'<div class="trade-detail">'+new Date(x.at).toLocaleTimeString()+' · <b>'+x.kind+'</b> '+x.side+' · L '+n(x.long,1)+' / S '+n(x.short,1)+' · '+x.reason+'</div>').join('')||'এখনও কোনো এন্ট্রি সিদ্ধান্ত রেকর্ড হয়নি';$('#bva-bal').textContent='$'+n(S.balance);$('#bva-eq').textContent='$'+n(S.balance+u);$('#bva-day').textContent=(S.daily>=0?'+':'')+'$'+n(S.daily);$('#bva-day').className='metric '+(S.daily>=0?'green':'red');$('#bva-profit').textContent='+$'+n(profit);$('#bva-loss').textContent='-$'+n(loss);$('#bva-wld').textContent=S.w+' / '+S.l+' / '+S.d;$('#bva-wr').textContent=n(total?100*S.w/total:0,1)+'%';const pos=$('#bva-open');if(p){const live=(S.mark||S.price||p.entry),gross=(live-p.entry)*p.qty*(p.side==='LONG'?1:-1),livePnl=gross-(p.fees||0)+(p.realizedPartial||0)-(p.fundingPaid||0),pct=p.margin?livePnl/p.margin*100:0;pos.className='position-card';$('#bva-pos-side').textContent=p.side==='LONG'?'LONG · BUY':'SHORT · SELL';$('#bva-pos-side').className='position-side '+(p.side==='LONG'?'green':'red');$('#bva-pos-pnl').textContent=(livePnl>=0?'+':'−')+'$'+n(Math.abs(livePnl));$('#bva-pos-pnl').className='position-pnl '+(livePnl>=0?'green':'red');$('#bva-pos-pct').textContent=(pct>=0?'+':'')+n(pct,2)+'% · আনুমানিক লাইভ P/L';$('#bva-pos-time').textContent=new Date(p.opened||Date.now()).toLocaleString();$('#bva-pos-entry').textContent='$'+n(p.entry,1);$('#bva-pos-mark').textContent='$'+n(live,1);$('#bva-pos-sl').textContent='$'+n(p.sl,1);$('#bva-pos-tp').textContent='$'+n(p.tp,1);$('#bva-pos-qty').textContent=n(p.qty,4)+' BTC';$('#bva-pos-risk').textContent='$'+n(p.risk,2);$('#bva-pos-empty').classList.add('hidden');$('#bva-pos-detail').classList.remove('hidden');}else{pos.className='position-card no-position';$('#bva-pos-side').textContent='NO OPEN POSITION';$('#bva-pos-pnl').textContent='—';$('#bva-pos-pnl').className='position-pnl muted';$('#bva-pos-pct').textContent='ভার্চুয়াল পজিশন খোলা হলে লাইভ ফল এখানে দেখা যাবে';$('#bva-pos-empty').classList.remove('hidden');$('#bva-pos-detail').classList.add('hidden');}const take=$('#bva-takeprofit');if(take){let liveTake=p?((S.mark||S.price||p.entry)-p.entry)*p.qty*(p.side==='LONG'?1:-1)-(p.fees||0)+(p.realizedPartial||0)-(p.fundingPaid||0):0;take.disabled=!p||liveTake<=0;take.textContent=liveTake>0?'লাভ তুলে নাও · +$('#bva-age').textContent=S.last?Math.round((Date.now()-S.last)/1000)+'s':'—';$('#bva-ctx').textContent='M5 '+trend(5)+' · M15 '+trend(15)+' · H1 '+trend(60)+' · '+(S.lastFeatures?S.lastFeatures.ms.bias:'Structure loading')+' · '+(S.lastFeatures?S.lastFeatures.reg:'Regime loading')+' · Orderbook '+n(S.imbalance*100,0)+'%';$('#bva-history').innerHTML=S.history.slice(-12).reverse().map(x=>{let side=x.side==='LONG'?'LONG':'SHORT';return '<div class="trade"><div><div class="trade-time">'+new Date(x.opened||x.at).toLocaleTimeString()+' · '+side+' এন্ট্রি</div><div class="trade-detail">এন্ট্রি $'+n(x.entry||0,1)+' → ক্লোজ $'+n(x.exit||0,1)+'</div><div class="trade-detail">বাজার '+(x.movePct>=0?'উপরে':'নিচে')+' '+n(Math.abs(x.movePct||0),3)+'% · '+x.why+'</div></div><div class="trade-pnl '+(x.pnl>=0?'green':'red')+'">'+(x.pnl>=0?'+':'−')+'$'+n(Math.abs(x.pnl))+'</div></div>';}).join('')||'<div class="muted">এখনও কোনো ট্রেড সম্পন্ন হয়নি</div>';$('#bva-count').textContent=S.history.length+'টি সম্পন্ন ট্রেড';}
function ui(){styles();let e=document.createElement('section');e.id='bva';e.innerHTML='<header id="bva-head"><span class="brand"><i class="live-dot"></i> BYBIT · BTCUSDT ANALYTICS</span><button id="bva-min">−</button></header><div class="body" id="bva-body"><div class="row"><span id="bva-status" class="muted">সংযোগ হচ্ছে…</span><span id="bva-telemetry" class="muted">ডেটা সিঙ্ক: প্রস্তুত</span><span class="muted">ডেটা <b id="bva-age">—</b></span></div><div class="position-card no-position" id="bva-open"><div class="position-head"><span id="bva-pos-side" class="position-side muted">NO OPEN POSITION</span><span class="position-live">LIVE VIRTUAL P/L</span></div><div class="position-head"><div><div id="bva-pos-pct" class="position-live">ভার্চুয়াল পজিশন খোলা হলে লাইভ ফল এখানে দেখা যাবে</div></div><div id="bva-pos-pnl" class="position-pnl muted">—</div></div><div id="bva-pos-empty" class="position-empty">এখন কোনো খোলা ভার্চুয়াল পজিশন নেই</div><div id="bva-pos-detail" class="position-grid hidden"><div class="position-cell"><small>এন্ট্রির সময়</small><b id="bva-pos-time">—</b></div><div class="position-cell"><small>এন্ট্রি মূল্য</small><b id="bva-pos-entry">—</b></div><div class="position-cell"><small>বর্তমান Mark Price</small><b id="bva-pos-mark">—</b></div><div class="position-cell"><small>পরিমাণ</small><b id="bva-pos-qty">—</b></div><div class="position-cell"><small>Stop Loss</small><b id="bva-pos-sl">—</b></div><div class="position-cell"><small>Take Profit</small><b id="bva-pos-tp">—</b></div><div class="position-cell"><small>প্রাথমিক ঝুঁকি</small><b id="bva-pos-risk">—</b></div></div></div><div class="hero"><div class="row"><div><small>বর্তমান মার্কেট সিগন্যাল</small><div id="bva-signal" class="signal muted">WAIT</div></div><div style="text-align:right"><small>বিশ্লেষণ স্কোর</small><strong id="bva-score">0</strong></div></div><div class="row" style="margin-top:8px"><span class="sub">BTCUSDT · মার্ক মূল্য</span><strong id="bva-price">$—</strong></div></div><div class="tile"><div class="section-title">বাজারের অবস্থা</div><div id="bva-ctx">ডেটা সংগ্রহ হচ্ছে</div><small id="bva-reason">সিদ্ধান্তের কারণ অপেক্ষমাণ</small><div class="section-title">এন্ট্রি সিদ্ধান্ত ও বাধার হিসাব</div><div id="bva-diag" class="log">ডেটা অপেক্ষমাণ</div></div><div class="grid"><div class="tile"><small>ভার্চুয়াল ব্যালেন্স</small><strong id="bva-bal">$1,000</strong></div><div class="tile"><small>মোট ইকুইটি</small><strong id="bva-eq">$1,000</strong></div></div><div class="grid three"><div class="tile"><small>মোট লাভ</small><div class="metric green" id="bva-profit">$0.00</div></div><div class="tile"><small>মোট ক্ষতি</small><div class="metric red" id="bva-loss">$0.00</div></div><div class="tile"><small>আজকের নিট ফল</small><div class="metric" id="bva-day">$0.00</div></div></div><div class="grid"><div class="tile"><small>জয় / হার / ড্র</small><strong id="bva-wld">0 / 0 / 0</strong></div><div class="tile"><small>জয়ের হার</small><strong id="bva-wr">0%</strong></div></div><div class="row"><button class="primary" id="bva-auto">অটো এন্ট্রি চালু</button><button id="bva-pause">এন্ট্রি বিরতি</button><button class="primary" id="bva-takeprofit" disabled>লাভ তুলে নাও</button><button class="danger" id="bva-close">ট্রেড বন্ধ</button></div><div class="tile"><div class="section-title">ট্রেডের নিয়ম</div><div class="trade-detail">M5 বিশ্লেষণ · লাভ/ক্ষতির লক্ষ্য, Stop Loss ও Trailing Stop অনুযায়ী এক্সিট · সর্বোচ্চ পরিকল্পিত ঝুঁকি $10 (মার্জিন অনুযায়ী কম হতে পারে) · 1x · আনুমানিক Taker fee 0.055%</div></div><div class="tile"><div class="row"><div class="section-title">ট্রেড হিসাব · এন্ট্রি থেকে ক্লোজ পর্যন্ত</div><strong id="bva-count">0টি</strong></div><div id="bva-history" class="log">এখনও কোনো ট্রেড সম্পন্ন হয়নি</div></div><div class="tile"><div class="section-title">পুরোনো ক্যান্ডেল পরীক্ষা</div><button id="bva-backtest">Backtest চালাও</button><div id="bva-backtest-result" class="trade-detail">এখনও পরীক্ষা করা হয়নি</div></div><div class="row"><button id="bva-reset">ভার্চুয়াল হিসাব রিসেট</button><button id="bva-refresh">ডেটা পুনরায় সংযোগ</button></div><small class="muted">সব হিসাব ভার্চুয়াল। কোনো বাস্তব অর্ডার দেওয়া হয় না। জয়ের হার ড্র বাদ দিয়ে হিসাব করা হয়।</small></div>';e.insertAdjacentHTML('beforeend','<div class="bva-grip" id="bva-grip" aria-label="Resize panel">⤢</div>');document.body.append(e);S.panel=e;
$('#bva-min').onclick=()=>{$('#bva-body').classList.toggle('hidden');$('#bva-min').textContent=$('#bva-body').classList.contains('hidden')?'+':'−';};
$('#bva-auto').onclick=()=>{S.auto=!S.auto;save();render();};$('#bva-pause').onclick=()=>{S.paused=!S.paused;save();$('#bva-pause').textContent=S.paused?'এন্ট্রি চালু করো':'এন্ট্রি বিরতি';};
$('#bva-close').onclick=()=>{if(S.pos)close(S.mark||S.price,'ম্যানুয়াল ভার্চুয়াল ক্লোজ');};$('#bva-takeprofit').onclick=()=>{if(!S.pos)return;let px=S.mark||S.price,p=S.pos,live=(px-p.entry)*p.qty*(p.side==='LONG'?1:-1)-(p.fees||0)+(p.realizedPartial||0)-(p.fundingPaid||0);if(live>0)close(px,'লাভ তুলে নেওয়া হয়েছে');};$('#bva-refresh').onclick=()=>{S.ws?.close();boot();};
$('#bva-backtest').onclick=()=>{let b=runBacktest();$('#bva-backtest-result').textContent=b.count+' trades · W '+b.wins+' / L '+b.loss+' · Win rate '+n(b.wr,1)+'% · Net '+(b.net>=0?'+':'')+'$'+n(b.net)+' · End balance $'+n(b.balance);};$('#bva-reset').onclick=()=>{if(!confirm('ভার্চুয়াল ব্যালেন্স ও ফলাফল $1,000 থেকে রিসেট করবেন?'))return;S.balance=1000;S.realized=S.daily=0;S.w=S.l=S.d=0;S.history=[];S.pos=null;save();render();};
let h=$('#bva-head'),grip=$('#bva-grip'),drag=null,resize=null,panel=e;const fitScale=()=>{let r=panel.getBoundingClientRect(),scale=Math.max(.58,Math.min(1,Math.min(r.width/420,r.height/720)));panel.style.setProperty('--ui-scale',scale.toFixed(3));};if(typeof ResizeObserver!=='undefined'){const ro=new ResizeObserver(fitScale);ro.observe(panel);}fitScale();
function clampPanel(){let r=panel.getBoundingClientRect(),w=Math.min(r.width,innerWidth-8),hh=Math.min(r.height,innerHeight-8),left=Math.max(4,Math.min(r.left,innerWidth-w-4)),top=Math.max(4,Math.min(r.top,innerHeight-hh-4));panel.style.left=left+'px';panel.style.top=top+'px';panel.style.right='auto';panel.style.width=w+'px';}
function saveGeom(){let r=panel.getBoundingClientRect();try{localStorage.setItem('bva_geom_v1',JSON.stringify({left:r.left,top:r.top,width:r.width,height:panel.style.height||''}));}catch(_){}}
try{let g=JSON.parse(localStorage.getItem('bva_geom_v1')||'null');if(g){panel.style.left=Math.max(4,Math.min(+g.left||8,innerWidth-100))+'px';panel.style.top=Math.max(4,Math.min(+g.top||70,innerHeight-80))+'px';panel.style.right='auto';if(g.width)panel.style.width=Math.max(260,Math.min(+g.width,innerWidth*.96))+'px';if(g.height)panel.style.height=g.height;}}catch(_){}
h.onpointerdown=e=>{if(e.target.closest('button'))return;e.preventDefault();let r=panel.getBoundingClientRect();drag={x:e.clientX-r.left,y:e.clientY-r.top};h.setPointerCapture(e.pointerId);};
h.onpointermove=e=>{if(!drag)return;let w=panel.getBoundingClientRect().width,hh=panel.getBoundingClientRect().height;panel.style.left=Math.max(4,Math.min(innerWidth-w-4,e.clientX-drag.x))+'px';panel.style.top=Math.max(4,Math.min(innerHeight-hh-4,e.clientY-drag.y))+'px';panel.style.right='auto';};
h.onpointerup=h.onpointercancel=()=>{if(drag){drag=null;saveGeom();}};
grip.onpointerdown=e=>{e.preventDefault();e.stopPropagation();let r=panel.getBoundingClientRect();resize={x:e.clientX,y:e.clientY,w:r.width,h:r.height};grip.setPointerCapture(e.pointerId);};
grip.onpointermove=e=>{if(!resize)return;let w=Math.max(260,Math.min(innerWidth*.96,resize.w+e.clientX-resize.x)),hh=Math.max(210,Math.min(innerHeight*.92,resize.h+e.clientY-resize.y));panel.style.width=w+'px';panel.style.height=hh+'px';panel.style.left=Math.max(4,Math.min(panel.offsetLeft,innerWidth-w-4))+'px';panel.style.top=Math.max(4,Math.min(panel.offsetTop,innerHeight-hh-4))+'px';panel.style.right='auto';};
grip.onpointerup=grip.onpointercancel=()=>{if(resize){resize=null;saveGeom();}};
window.addEventListener('resize',()=>{clampPanel();saveGeom();});render();}
load();function start(){if(!document.body){setTimeout(start,400);return;}ui();boot();setInterval(()=>{if(S.last&&Date.now()-S.last>C.stale){S.status='Feed stale — entries blocked';S.connected=false;}if(S.pos)save();if(S.pos&&Date.now()-S.lastTelemetryPositionAt>30000){S.lastTelemetryPositionAt=Date.now();let px=S.mark||S.price||S.pos.entry;let pp=(px-S.pos.entry)*S.pos.qty*(S.pos.side==='LONG'?1:-1)-(S.pos.fees||0)+(S.pos.realizedPartial||0)-(S.pos.fundingPaid||0);telemetry('position_update',{position:S.pos,price:px,pnl:pp,reason:'30-second position heartbeat'});}render();},1000);setInterval(flushTelemetry,5000);}start();
})();
+n(liveTake):'লাভ তুলে নাও';}$('#bva-auto').textContent=S.auto?'অটো এন্ট্রি চালু':'অটো এন্ট্রি বন্ধ';$('#bva-age').textContent=S.last?Math.round((Date.now()-S.last)/1000)+'s':'—';$('#bva-ctx').textContent='M5 '+trend(5)+' · M15 '+trend(15)+' · H1 '+trend(60)+' · '+(S.lastFeatures?S.lastFeatures.ms.bias:'Structure loading')+' · '+(S.lastFeatures?S.lastFeatures.reg:'Regime loading')+' · Orderbook '+n(S.imbalance*100,0)+'%';$('#bva-history').innerHTML=S.history.slice(-12).reverse().map(x=>{let side=x.side==='LONG'?'LONG':'SHORT';return '<div class="trade"><div><div class="trade-time">'+new Date(x.opened||x.at).toLocaleTimeString()+' · '+side+' এন্ট্রি</div><div class="trade-detail">এন্ট্রি $'+n(x.entry||0,1)+' → ক্লোজ $'+n(x.exit||0,1)+'</div><div class="trade-detail">বাজার '+(x.movePct>=0?'উপরে':'নিচে')+' '+n(Math.abs(x.movePct||0),3)+'% · '+x.why+'</div></div><div class="trade-pnl '+(x.pnl>=0?'green':'red')+'">'+(x.pnl>=0?'+':'−')+'$'+n(Math.abs(x.pnl))+'</div></div>';}).join('')||'<div class="muted">এখনও কোনো ট্রেড সম্পন্ন হয়নি</div>';$('#bva-count').textContent=S.history.length+'টি সম্পন্ন ট্রেড';}
function ui(){styles();let e=document.createElement('section');e.id='bva';e.innerHTML='<header id="bva-head"><span class="brand"><i class="live-dot"></i> BYBIT · BTCUSDT ANALYTICS</span><button id="bva-min">−</button></header><div class="body" id="bva-body"><div class="row"><span id="bva-status" class="muted">সংযোগ হচ্ছে…</span><span id="bva-telemetry" class="muted">ডেটা সিঙ্ক: প্রস্তুত</span><span class="muted">ডেটা <b id="bva-age">—</b></span></div><div class="position-card no-position" id="bva-open"><div class="position-head"><span id="bva-pos-side" class="position-side muted">NO OPEN POSITION</span><span class="position-live">LIVE VIRTUAL P/L</span></div><div class="position-head"><div><div id="bva-pos-pct" class="position-live">ভার্চুয়াল পজিশন খোলা হলে লাইভ ফল এখানে দেখা যাবে</div></div><div id="bva-pos-pnl" class="position-pnl muted">—</div></div><div id="bva-pos-empty" class="position-empty">এখন কোনো খোলা ভার্চুয়াল পজিশন নেই</div><div id="bva-pos-detail" class="position-grid hidden"><div class="position-cell"><small>এন্ট্রির সময়</small><b id="bva-pos-time">—</b></div><div class="position-cell"><small>এন্ট্রি মূল্য</small><b id="bva-pos-entry">—</b></div><div class="position-cell"><small>বর্তমান Mark Price</small><b id="bva-pos-mark">—</b></div><div class="position-cell"><small>পরিমাণ</small><b id="bva-pos-qty">—</b></div><div class="position-cell"><small>Stop Loss</small><b id="bva-pos-sl">—</b></div><div class="position-cell"><small>Take Profit</small><b id="bva-pos-tp">—</b></div><div class="position-cell"><small>প্রাথমিক ঝুঁকি</small><b id="bva-pos-risk">—</b></div></div></div><div class="hero"><div class="row"><div><small>বর্তমান মার্কেট সিগন্যাল</small><div id="bva-signal" class="signal muted">WAIT</div></div><div style="text-align:right"><small>বিশ্লেষণ স্কোর</small><strong id="bva-score">0</strong></div></div><div class="row" style="margin-top:8px"><span class="sub">BTCUSDT · মার্ক মূল্য</span><strong id="bva-price">$—</strong></div></div><div class="tile"><div class="section-title">বাজারের অবস্থা</div><div id="bva-ctx">ডেটা সংগ্রহ হচ্ছে</div><small id="bva-reason">সিদ্ধান্তের কারণ অপেক্ষমাণ</small><div class="section-title">এন্ট্রি সিদ্ধান্ত ও বাধার হিসাব</div><div id="bva-diag" class="log">ডেটা অপেক্ষমাণ</div></div><div class="grid"><div class="tile"><small>ভার্চুয়াল ব্যালেন্স</small><strong id="bva-bal">$1,000</strong></div><div class="tile"><small>মোট ইকুইটি</small><strong id="bva-eq">$1,000</strong></div></div><div class="grid three"><div class="tile"><small>মোট লাভ</small><div class="metric green" id="bva-profit">$0.00</div></div><div class="tile"><small>মোট ক্ষতি</small><div class="metric red" id="bva-loss">$0.00</div></div><div class="tile"><small>আজকের নিট ফল</small><div class="metric" id="bva-day">$0.00</div></div></div><div class="grid"><div class="tile"><small>জয় / হার / ড্র</small><strong id="bva-wld">0 / 0 / 0</strong></div><div class="tile"><small>জয়ের হার</small><strong id="bva-wr">0%</strong></div></div><div class="row"><button class="primary" id="bva-auto">অটো এন্ট্রি চালু</button><button id="bva-pause">এন্ট্রি বিরতি</button><button class="primary" id="bva-takeprofit" disabled>লাভ তুলে নাও</button><button class="danger" id="bva-close">ট্রেড বন্ধ</button></div><div class="tile"><div class="section-title">ট্রেডের নিয়ম</div><div class="trade-detail">M5 বিশ্লেষণ · লাভ/ক্ষতির লক্ষ্য, Stop Loss ও Trailing Stop অনুযায়ী এক্সিট · সর্বোচ্চ পরিকল্পিত ঝুঁকি $10 (মার্জিন অনুযায়ী কম হতে পারে) · 1x · আনুমানিক Taker fee 0.055%</div></div><div class="tile"><div class="row"><div class="section-title">ট্রেড হিসাব · এন্ট্রি থেকে ক্লোজ পর্যন্ত</div><strong id="bva-count">0টি</strong></div><div id="bva-history" class="log">এখনও কোনো ট্রেড সম্পন্ন হয়নি</div></div><div class="tile"><div class="section-title">পুরোনো ক্যান্ডেল পরীক্ষা</div><button id="bva-backtest">Backtest চালাও</button><div id="bva-backtest-result" class="trade-detail">এখনও পরীক্ষা করা হয়নি</div></div><div class="row"><button id="bva-reset">ভার্চুয়াল হিসাব রিসেট</button><button id="bva-refresh">ডেটা পুনরায় সংযোগ</button></div><small class="muted">সব হিসাব ভার্চুয়াল। কোনো বাস্তব অর্ডার দেওয়া হয় না। জয়ের হার ড্র বাদ দিয়ে হিসাব করা হয়।</small></div>';e.insertAdjacentHTML('beforeend','<div class="bva-grip" id="bva-grip" aria-label="Resize panel">⤢</div>');document.body.append(e);S.panel=e;
$('#bva-min').onclick=()=>{$('#bva-body').classList.toggle('hidden');$('#bva-min').textContent=$('#bva-body').classList.contains('hidden')?'+':'−';};
$('#bva-auto').onclick=()=>{S.auto=!S.auto;save();render();};$('#bva-pause').onclick=()=>{S.paused=!S.paused;$('#bva-pause').textContent=S.paused?'এন্ট্রি চালু করো':'এন্ট্রি বিরতি';};
$('#bva-close').onclick=()=>{if(S.pos)close(S.mark||S.price,'ম্যানুয়াল ভার্চুয়াল ক্লোজ');};$('#bva-takeprofit').onclick=()=>{if(!S.pos)return;let px=S.mark||S.price,p=S.pos,live=(px-p.entry)*p.qty*(p.side==='LONG'?1:-1)-(p.fees||0)+(p.realizedPartial||0)-(p.fundingPaid||0);if(live>0)close(px,'লাভ তুলে নেওয়া হয়েছে');};$('#bva-refresh').onclick=()=>{S.ws?.close();boot();};
$('#bva-backtest').onclick=()=>{let b=runBacktest();$('#bva-backtest-result').textContent=b.count+' trades · W '+b.wins+' / L '+b.loss+' · Win rate '+n(b.wr,1)+'% · Net '+(b.net>=0?'+':'')+'$'+n(b.net)+' · End balance $'+n(b.balance);};$('#bva-reset').onclick=()=>{if(!confirm('ভার্চুয়াল ব্যালেন্স ও ফলাফল $1,000 থেকে রিসেট করবেন?'))return;S.balance=1000;S.realized=S.daily=0;S.w=S.l=S.d=0;S.history=[];S.pos=null;save();render();};
let h=$('#bva-head'),grip=$('#bva-grip'),drag=null,resize=null,panel=e;const fitScale=()=>{let r=panel.getBoundingClientRect(),scale=Math.max(.58,Math.min(1,Math.min(r.width/420,r.height/720)));panel.style.setProperty('--ui-scale',scale.toFixed(3));};if(typeof ResizeObserver!=='undefined'){const ro=new ResizeObserver(fitScale);ro.observe(panel);}fitScale();
function clampPanel(){let r=panel.getBoundingClientRect(),w=Math.min(r.width,innerWidth-8),hh=Math.min(r.height,innerHeight-8),left=Math.max(4,Math.min(r.left,innerWidth-w-4)),top=Math.max(4,Math.min(r.top,innerHeight-hh-4));panel.style.left=left+'px';panel.style.top=top+'px';panel.style.right='auto';panel.style.width=w+'px';}
function saveGeom(){let r=panel.getBoundingClientRect();try{localStorage.setItem('bva_geom_v1',JSON.stringify({left:r.left,top:r.top,width:r.width,height:panel.style.height||''}));}catch(_){}}
try{let g=JSON.parse(localStorage.getItem('bva_geom_v1')||'null');if(g){panel.style.left=Math.max(4,Math.min(+g.left||8,innerWidth-100))+'px';panel.style.top=Math.max(4,Math.min(+g.top||70,innerHeight-80))+'px';panel.style.right='auto';if(g.width)panel.style.width=Math.max(260,Math.min(+g.width,innerWidth*.96))+'px';if(g.height)panel.style.height=g.height;}}catch(_){}
h.onpointerdown=e=>{if(e.target.closest('button'))return;e.preventDefault();let r=panel.getBoundingClientRect();drag={x:e.clientX-r.left,y:e.clientY-r.top};h.setPointerCapture(e.pointerId);};
h.onpointermove=e=>{if(!drag)return;let w=panel.getBoundingClientRect().width,hh=panel.getBoundingClientRect().height;panel.style.left=Math.max(4,Math.min(innerWidth-w-4,e.clientX-drag.x))+'px';panel.style.top=Math.max(4,Math.min(innerHeight-hh-4,e.clientY-drag.y))+'px';panel.style.right='auto';};
h.onpointerup=h.onpointercancel=()=>{if(drag){drag=null;saveGeom();}};
grip.onpointerdown=e=>{e.preventDefault();e.stopPropagation();let r=panel.getBoundingClientRect();resize={x:e.clientX,y:e.clientY,w:r.width,h:r.height};grip.setPointerCapture(e.pointerId);};
grip.onpointermove=e=>{if(!resize)return;let w=Math.max(260,Math.min(innerWidth*.96,resize.w+e.clientX-resize.x)),hh=Math.max(210,Math.min(innerHeight*.92,resize.h+e.clientY-resize.y));panel.style.width=w+'px';panel.style.height=hh+'px';panel.style.left=Math.max(4,Math.min(panel.offsetLeft,innerWidth-w-4))+'px';panel.style.top=Math.max(4,Math.min(panel.offsetTop,innerHeight-hh-4))+'px';panel.style.right='auto';};
grip.onpointerup=grip.onpointercancel=()=>{if(resize){resize=null;saveGeom();}};
window.addEventListener('resize',()=>{clampPanel();saveGeom();});render();}
load();function start(){if(!document.body){setTimeout(start,400);return;}ui();boot();setInterval(()=>{if(S.last&&Date.now()-S.last>C.stale){S.status='Feed stale — entries blocked';S.connected=false;}if(S.pos)save();if(S.pos&&Date.now()-S.lastTelemetryPositionAt>30000){S.lastTelemetryPositionAt=Date.now();let px=S.mark||S.price||S.pos.entry;let pp=(px-S.pos.entry)*S.pos.qty*(S.pos.side==='LONG'?1:-1)-(S.pos.fees||0)+(S.pos.realizedPartial||0)-(S.pos.fundingPaid||0);telemetry('position_update',{position:S.pos,price:px,pnl:pp,reason:'30-second position heartbeat'});}render();},1000);setInterval(flushTelemetry,5000);}start();
})();
