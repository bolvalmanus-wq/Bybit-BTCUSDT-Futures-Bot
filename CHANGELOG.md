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


## 1.2.0
- Added swing-based market structure (HH/HL, LH/LL), heuristic FVG/Order Block zones, regime classification, and maintained top-10 order-book imbalance.
- Added virtual 50% partial close at 1.5R, simplified liquidation estimate, and funding settlement detection at ticker funding-time rollover.
- Corrected fee accounting so entry fee is charged once and each exit incurs its own estimated close fee/slippage.
- Added a historical M5 EMA/RSI/ATR backtest panel with conservative same-candle stop priority.
- Added CI smoke checks for core modules and absence of private/real-order endpoints.
- Documented simulation assumptions and remaining limitations.

- v1.2.1: corrected three-candle FVG boundaries (first and third candle extremes).
- v1.2.2: total virtual trade result now includes partial-close P/L and funding debit/credit when calculating W/L/D and history; avoids treating the remainder-only close as the entire trade outcome.


## 1.3.0
- Rebuilt the mobile dashboard with a modern dark trading-terminal layout and Bengali labels for key account and trade metrics.
- Added separate cumulative virtual profit and loss, daily net result, and clearer W/L/D and win-rate display.
- Added five-minute maximum position review from entry time; earlier stop-loss/take-profit exits remain active and are logged with entry time, entry/exit prices, market move and final P/L.
- Reworked panel sizing to support a smaller 260px minimum width and 210px minimum height, with responsive typography, cards and grid reflow while resizing.


## 1.3.1
- Corrected the perpetual contract lifecycle: M5 is the analysis timeframe, not a five-minute forced exit. Positions now remain open until TP, SL, trailing stop, liquidation simulation, or manual close.
- Position size now respects both the planned $10 stop-risk and available 1x virtual margin; actual stop-risk is reduced when margin is the limiting factor.
- Updated the Bengali dashboard and history wording to show entry-to-close results rather than implying a five-minute expiry.

- Updated the virtual liquidation estimate to Bybit BTCUSDT tier-one MMR (0.33%) and isolated-margin calculation; still an estimate, not exchange account-level liquidation.
