const fs = require('node:fs');
const vm = require('node:vm');
const code = fs.readFileSync('Bybit-BTCUSDT-Futures-Bot.user.js','utf8');
new vm.Script(code,{filename:'Bybit-BTCUSDT-Futures-Bot.user.js'});
const required = [
  'function structure(c)', 'function zones(c)', 'function regime(c,v)',
  'function applyFunding(rate,ts)', 'function liquidation(p)',
  'function runBacktest()', 'function manage()', "liq=liquidation(p)", 'Estimated liquidation (Mark Price)', 'orderbook.50.BTCUSDT',
  'publicTrade.BTCUSDT', 'kline.5.BTCUSDT', 'bva-grip',
  'function saveGeom()', 'riskQty=C.risk/dist', 'marginQty=(S.balance*.9)/entry', 'M5 বিশ্লেষণ', 'Trailing Stop', 'function render()', 'মোট লাভ', 'ট্রেড হিসাব · এন্ট্রি থেকে ক্লোজ পর্যন্ত', 'সব হিসাব ভার্চুয়াল'
];
if (code.includes('expiresAt:Date.now()+300000') || code.includes("close(px,'৫ মিনিট পূর্ণ')")) throw new Error('M5 timeframe must not force-close perpetual positions after five minutes');
for (const item of required) {
  if (!code.includes(item)) throw new Error('Missing required module: '+item);
}
if (/\/v5\/order\/create|\/v5\/position\/set-leverage|private\/linear/.test(code)) {
  throw new Error('Private or real-order endpoint must not be present');
}
console.log('Smoke checks passed: syntax, analysis modules, simulator controls, and no real-order endpoints.');
