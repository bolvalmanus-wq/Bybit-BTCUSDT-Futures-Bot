# Bybit BTCUSDT Futures Virtual Analyst

**Version 1.3.1 · Virtual-only · No real orders**

This mobile userscript reads public Bybit BTCUSDT USDT perpetual market data and runs a local virtual simulator. It does not request API keys, authenticate to a trading account, or submit orders.

## Install
1. Open Bybit in Mises Browser with a userscript manager enabled.
2. Install or update the script from the [Raw userscript](https://raw.githubusercontent.com/bolvalmanus-wq/Bybit-BTCUSDT-Futures-Bot/main/Bybit-BTCUSDT-Futures-Bot.user.js).
3. Open the BTCUSDT perpetual market page and confirm the panel reports a live feed.
4. Drag the panel header to move it; drag the bottom-right ⤢ handle to resize. Position and size are saved locally.

## Included
- Public REST candle bootstrap and public linear WebSocket feeds for M5, M15, H1, trades, order book and ticker.
- EMA 9/21/50, RSI, ATR, candle body/range, recent-range comparison, taker buy/sell flow and top-10 order-book notional imbalance.
- M5/M15/H1 trend context, swing-based HH/HL and LH/LL structure, simple FVG/Order Block zones, liquidity sweep/reclaim and a trend/range regime estimate.
- Virtual Long/Short positions, ATR-based stop, 3R target, trailing stop, 50% partial close at 1.5R, estimated fees and slippage.
- Funding-rate debit when a live position crosses the next funding timestamp and ticker updates deliver the funding fields.
- Estimated liquidation reference, virtual balance/equity, daily P/L, W/L/D, win rate excluding draws, recent history.
- A historical M5 backtest button using the loaded confirmed candles, EMA/RSI/ATR entry rules, 1.5R partial and 3R target/stop assumptions.
- Redesigned responsive mobile trading dashboard with Bengali labels, separate total profit/loss, net daily result, W/L/D and recent trade ledger.
- M5 is the analysis/entry timeframe, not a five-minute expiry. Perpetual virtual positions remain open until Stop Loss, Take Profit, trailing stop, liquidation simulation, or manual close. The ledger records entry time, entry/exit prices, market direction change and final virtual P/L.
- Position quantity is capped by both the planned $10 stop-risk and available 1x virtual margin. If margin capacity is the tighter limit, actual planned stop-risk is lower than $10 and is shown on the open position.
- Touch-friendly bottom-right resize handle and header drag; panel text, cards and grid reflow with panel width, and geometry is saved locally.

## Simulation assumptions and limitations
- M5 candles are used for analysis; there is no automatic five-minute time exit. TP/SL and trailing stop logic close positions based on price conditions. Liquidation is a virtual estimate using Bybit BTCUSDT tier-one MMR (0.33%) and the isolated-margin formula. It is not an exact reproduction of account-level liquidation, fees, risk-tier changes, insurance-fund or ADL processes.
- Starting virtual balance: $1,000; planned risk: $10; target distance: 3R; leverage assumption: 1x; one position at a time; daily realized loss cap: $30.
- Fee estimate: 0.055% per side; slippage estimate: 1.5 basis points. These are configurable constants, not a guarantee of actual Bybit execution costs.
- Position sizing is capped by available virtual balance at 1x; actual planned risk may be lower than $10.
- Liquidation price is an indicative simplified estimate using a fixed 0.5% maintenance-margin assumption, not Bybit's tier-specific liquidation calculation.
- Funding is only simulated at the detected funding timestamp while the script is running and receiving ticker updates. Missed/background funding events are not reconstructed.
- The backtest is a simplified EMA/RSI/ATR model, not a tick-accurate replay of the full live scoring engine. It uses only the currently loaded confirmed M5 candles and cannot establish future profitability.
- Order Block/FVG identification and market regime are heuristic approximations, not exchange-certified signals.
- Browser suspension, Android battery management, or screen-off behavior can interrupt data and simulation. Keep the page active during a test.
- No profitability or win-rate guarantee. Test in virtual mode only.

## Safety
No API keys or private endpoints are used. The script contains no real-order functionality. Resetting the virtual account affects only local browser data.
