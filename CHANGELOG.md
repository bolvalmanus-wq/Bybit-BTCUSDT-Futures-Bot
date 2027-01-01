# Changelog

## 1.0.0
- Bybit public V5 REST candle bootstrap and linear WebSocket subscriptions for M5/M15/H1, public trades, orderbook and ticker.
- Baseline market context: EMA, RSI, ATR, candle size/body, sweep/reclaim, basic FVG and aggressor flow.
- Local virtual long/short simulator: $1,000 start, $10 planned risk, 3R target, estimated fees/slippage, trailing stop.
- Mobile draggable/resizable panel, persisted results and W/L/D.
- No private API, real orders, funding accrual, partial closes or liquidation model.


## 1.0.1
- Added a visible touch-friendly resize handle at the panel's bottom-right.
- Reworked drag behavior for touch/pointer input and constrained the panel to the viewport.
- Persisted panel position and size across reloads.
