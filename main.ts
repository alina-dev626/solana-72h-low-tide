// Low Tide Ledger — cash by default, buy only capitulation.
// Hourly Solana bars mean-revert after washouts and punish chasing strength,
// and the resolved sibling sprint was won by a near-flat washout bot while
// buy-and-hold lost. Entry: close >=3% below 7 bars ago, deepest first,
// max 4 x 25% equity. Exit: 8 bars, 1% trail from peak close in profit,
// or -4% hard stop. Drawdown guard deepens/halves entries; a late
// relaxation meets the 8-trade floor on a calm tape. Fully deterministic.
import { runBars, type BarsState, type OrderInput } from './vendor/makefun-bars.ts';

const LOOK = 7;
const ENTRY = -0.03;
const MAXPOS = 4;
const HOLD = 8;
// Revised: 0.8% trail locks in a washout bounce sooner; hourly bars give
// back gains quickly, so bank the reversal rather than riding it down.
const TRAIL = 0.008;
const STOP = -0.04;
const SLIP = 300;

type Track = { closes: number[]; age: number; best: number };
const tracks = new Map<string, Track>();
let peakEq = 0n;
let sent = 0;

function track(sym: string): Track {
  let t = tracks.get(sym);
  if (!t) { t = { closes: [], age: 0, best: 0 }; tracks.set(sym, t); }
  return t;
}
function drop(t: Track): number | null {
  const n = t.closes.length;
  if (n <= LOOK) return null;
  const then = t.closes[n - 1 - LOOK]!;
  return then > 0 ? t.closes[n - 1]! / then - 1 : null;
}
function bar(seq: number): number {
  if (sent >= 8) return ENTRY;
  if (seq >= 58) return -0.008;
  if (seq >= 44) return -0.014;
  return ENTRY;
}

await runBars({
  onBatch(state: BarsState, batch): OrderInput[] {
    if (state.equity > peakEq) peakEq = state.equity;
    const dd = peakEq > 0n && state.equity * 100n < peakEq * 90n;
    for (const b of batch.bars) {
      const t = track(b.symbol);
      t.closes.push(Number(b.c));
      if (t.closes.length > LOOK + 2) t.closes.shift();
    }
    const orders: OrderInput[] = [];
    const selling = new Set<string>();
    for (const [sym, pos] of state.positions) {
      const t = track(sym);
      t.age += 1;
      const ratio = pos.cost > 0n ? Number(state.value(sym, pos.qty)) / Number(pos.cost) : 1;
      t.best = Math.max(t.best, ratio);
      if (t.age >= HOLD || ratio - 1 <= STOP || (ratio > 1 && ratio < t.best * (1 - TRAIL))) {
        orders.push({ side: 'sell', symbol: sym, qty: pos.qty, max_slippage_bps: SLIP });
        selling.add(sym); t.age = 0; t.best = 0;
      }
    }
    for (const { symbol } of state.hello.symbols) {
      if (!state.positions.has(symbol)) { const t = track(symbol); t.age = 0; t.best = 0; }
    }
    if (state.warmingUp) return orders;

    const need = dd ? -0.042 : bar(state.seq);
    const cand: { symbol: string; ret: number }[] = [];
    for (const { symbol } of state.hello.symbols) {
      if (state.positions.has(symbol)) continue;
      const ret = drop(track(symbol));
      if (ret !== null && ret <= need) cand.push({ symbol, ret });
    }
    cand.sort((a, b) => a.ret - b.ret);
    let room = MAXPOS - (state.positions.size - selling.size);
    let cash = state.cash;
    const frac = dd ? 0.125 : 0.25;
    const target = BigInt(Math.floor(Number(state.equity) * frac));
    const minN = BigInt(state.hello.fees.min_notional_quote_units);
    for (const { symbol } of cand) {
      if (room <= 0 || orders.length >= state.hello.caps.max_orders_per_bar) break;
      let amount = target;
      const wr = state.weightRoom(symbol);
      if (amount > wr) amount = wr;
      if (amount > cash) amount = cash;
      if (amount < minN) continue;
      orders.push({ side: 'buy', symbol, notional_quote_units: amount, max_slippage_bps: SLIP });
      cash -= amount; room -= 1;
    }
    sent += orders.length;
    return orders;
  },
});
