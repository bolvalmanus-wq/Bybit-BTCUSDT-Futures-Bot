const fs = require('node:fs');
const vm = require('node:vm');
const code = fs.readFileSync('Bybit-BTCUSDT-Futures-Bot.user.js','utf8');
new vm.Script(code,{filename:'Bybit-BTCUSDT-Futures-Bot.user.js'});
const required = [
  'function structure(c)', 'function zones(c)', 'function regime(c,v)',
  'function applyFunding(rate,ts)', 'function liquidation(p)',
  'function runBacktest()', 'function manage()', 'orderbook.50.BTCUSDT',
  'publicTrade.BTCUSDT', 'kline.5.BTCUSDT', 'bva-grip',
  'function saveGeom()', 'expiresAt:Date.now()+300000', 'function render()', 'মোট লাভ', 'ট্রেডের হিসাব · ৫ মিনিট ফলাফল', 'সব হিসাব ভার্চুয়াল'
];
for (const item of required) {
  if (!code.includes(item)) throw new Error('Missing required module: '+item);
}
if (/\/v5\/order\/create|\/v5\/position\/set-leverage|private\/linear/.test(code)) {
  throw new Error('Private or real-order endpoint must not be present');
}
console.log('Smoke checks passed: syntax, analysis modules, simulator controls, and no real-order endpoints.');
