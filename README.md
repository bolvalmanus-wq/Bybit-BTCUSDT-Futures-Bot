# Bybit BTCUSDT Futures Bot

**Version 1.0.1 · Virtual-only · BTCUSDT USDT Perpetual (linear)**

Mobile-friendly Mises Browser userscript. It reads Bybit public V5 market data and simulates long/short positions locally. It does **not** send orders, read account balances, or require API keys.

## Install
1. Open the raw userscript URL in Mises Browser/userscript manager:
   https://raw.githubusercontent.com/bolvalmanus-wq/Bybit-BTCUSDT-Futures-Bot/main/Bybit-BTCUSDT-Futures-Bot.user.js
2. Enable it for bybit.com and reload Bybit.
3. The compact panel appears over the page. Drag the top header to move it. Use the visible ⤢ handle at the bottom-right to resize; the panel remembers its position and size.
4. Keep the page open for live updates. Android may suspend background tabs; screen-off operation is not guaranteed.

## Initial virtual settings
| Setting | Default |
|---|---:|
| Virtual starting balance | $1,000 |
| Planned risk | $10 per trade |
| Target reward | $30 (1:3 before costs) |
| Leverage assumption | 1x |
| Daily realized-loss entry limit | $30 |
| Concurrent positions | 1 |
| Timeframes | M5 main, M15/H1 context |

$10 is planned stop-distance risk, not a guaranteed maximum loss. Fees, gaps and slippage can change realized results. Win rate excludes draws; W/L/D is shown separately.

## Analysis
EMA 9/21/50 trend alignment, RSI, ATR, candle body/range vs recent average, recent high/low sweep-and-reclaim, basic three-candle FVG, public aggressor buy/sell volume and best bid/ask spread. Entry is evaluated on a newly confirmed M5 candle and requires fresh live feed. WAIT is valid when conditions do not align.

## Simulator limitations in v1.0
Includes estimated opening/closing fees and slippage, stop loss, 3R target and a basic trailing stop. Does not yet include funding accrual, partial closes or liquidation-price modeling. No historical backtest or profitability claim is made; strategy validation is still required.

## Safety
Virtual practice only, not financial advice or an execution bot. No private API or real order endpoint is used. Do not add API keys. Browser suspension, outages and exchange feed changes can interrupt updates.

## Official API references
- [WebSocket connection](https://bybit-exchange.github.io/docs/v5/ws/connect)
- [Public trades](https://bybit-exchange.github.io/docs/v5/websocket/public/trade)
- [Public orderbook](https://bybit-exchange.github.io/docs/v5/websocket/public/orderbook)
- [Market klines](https://bybit-exchange.github.io/docs/v5/market/kline)
