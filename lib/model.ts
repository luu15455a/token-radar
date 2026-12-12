// The token radar's model: one sealed snapshot of the protocol universe in,
// one ranked board out.
//
// The board ranks every protocol on the snapshot's watchlist (the floor, never
// a ceiling) plus the pre-token protocols below the floor the radar exists to
// find. A protocol is pre-token when its record carries no token at all: no
// market cap, no CoinGecko id, no symbol. Live-token protocols are kept apart
// and shown at the market's own value, never mixed into the ranked board.
//
// Implied value is priced off the market itself, not a fixed guess:
//
//   comparable = the median market-cap / TVL of the live-token protocols in
//                the same category, shrunk toward the global median by sample
//                size: (n * category median + k * global median) / (n + k),
//                k = 4, so a category with one live token still prices from
//                its own market but cannot shout over 120 others. The
//                category's interquartile range, shrunk the same way, gives
//                each row a low-high implied range beside the point value.
//   multiple   = clamp(comparable, 0.03, 1.50)
//   growth     = clamp(change_7d, -60, 120) per cent
//   growthMult = 1 + (growth / 100) * 0.5
//   maturity   = 0.6 + min(age_days, 1095) / 1095 * 0.4  (age unknown: 365)
//   breadth    = 1 + 0.02 * min(chains - 1, 5)
//   implied    = max(1, round(tvl_usd * multiple * growthMult * maturity * breadth))
//
// Coverage follows the house's own watchlist rule at every size, not only
// above the $50M floor: a protocol is rankable when it records no token and
// is not a wrapped, staked or bridged product of one that trades (no Bridge,
// Canonical Bridge, Liquid Staking, Liquid Restaking, Restaked BTC or CEX
// category, no wrapped/staked/staking word, no version marker, no exchange
// prefix). The board ranks every rankable protocol in the snapshot, so big
// pre-token protocols the watchlist's floor-and-parent rule leaves out (a
// $2.8B curator, a prediction market) are found, and wrapped bridges and
// staked products never pad the tail. A 0-100 signal score (growth, maturity,
// breadth, comparable confidence) sits beside the value so a reader can sort
// by momentum as well as by size.
//
// Every input comes from the snapshot's own ten fields. No protocol name is
// ever special-cased: the same function scores every row, and the dashboard
// shows each row's whole equation.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The model's constants, as the dashboard states them and the sandbox may change them. */
export interface ModelConstants {
  growth_weight: number;
  growth_floor: number;
  growth_cap: number;
  maturity_floor: number;
  maturity_range: number;
  maturity_days: number;
  unknown_age_days: number;
  multiple_floor: number;
  multiple_cap: number;
  fallback_multiple: number;
  min_comparables: number;
  shrink_k: number;
  breadth_step: number;
  breadth_max: number;
}

export const MODEL: ModelConstants = {
  growth_weight: 0.5,
  growth_floor: -60,
  growth_cap: 120,
  maturity_floor: 0.6,
  maturity_range: 0.4,
  maturity_days: 1095,
  unknown_age_days: 365,
  multiple_floor: 0.03,
  multiple_cap: 1.5,
  fallback_multiple: 0.25,
  min_comparables: 1,
  shrink_k: 4,
  breadth_step: 0.02,
  breadth_max: 1.1,
};

/** The model's version label: the dashboard names it. */
export const MODEL_VERSION = 'radar-3';

/** The board ranks every rankable pre-token protocol; no early cap. */
export const EARLY_ROWS = 4000;

/** How many live-token protocols the Live token view carries, by market cap. */
export const LIVE_ROWS = 24;

/** One farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** One row of board.json: the ranked board's row. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  age_days: number | null;
  implied_value_usd: number;
  implied_low_usd: number;
  implied_high_usd: number;
  signal_score: number;
  farm_capital_usd: number;
  model: {
    comparable_multiple: number;
    comparable_raw_median: number;
    comparables_used: number;
    comparable_category: string | null;
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    breadth_multiplier: number;
    age_days: number | null;
  };
  farm_steps: string[];
}

/** The dashboard's compact view of one row. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  implied_low_usd: number;
  implied_high_usd: number;
  signal_score: number;
  farm_capital_usd: number;
  farm_gas_usd: number;
  farm_weeks: number;
  comparable_multiple: number;
  comparable_raw_median: number;
  comparable_category: string | null;
  comparables_used: number;
  growth_multiplier: number;
  maturity_multiplier: number;
  breadth_multiplier: number;
  farm_steps: string[];
}

/** A live-token protocol: it already trades, so the board shows the market's own value. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
  mcap_tvl: number | null;
}

/** One category's comparable multiple, for the Method tab. */
export interface Comparable {
  category: string;
  median: number;
  shrunk: number;
  used: number;
  live_count: number;
}

/** Everything the dashboard needs: the board, the live set, the comparables and the model. */
export interface RadarData {
  as_of: string;
  source_label: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  protocols_tracked: number;
  pretoken_size: number;
  excluded_size: number;
  live_priced: number;
  global_multiple: number;
  watchlist_slugs: string[];
  total_implied_usd: number;
  comparables: Comparable[];
  rows: RadarRow[];
  live: LiveRow[];
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;
const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** Categories that are a wrapped, staked or bridged product of a token that already trades. */
const PRODUCT_CATEGORIES = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);

/** Exchanges whose prefixed products record no token of their own to launch. */
const EXCHANGE_PREFIXES = ['Binance', 'Coinbase', 'Bybit', 'Kraken', 'Bitget', 'OKX', 'Bitfinex', 'Gemini'];

/**
 * Whether a protocol is one the board may rank: the house's watchlist rule at
 * every size. Pre-token, not a wrapped/staked/bridged product category, no
 * wrapped/staked/staking word in the name, no version marker, no exchange
 * prefix. Size never disqualifies: the floor is a watchlist rule, not a
 * ranking rule, so a large pre-token protocol off the watchlist still ranks.
 */
export function isRankable(p: SnapshotProtocol): boolean {
  if (!isPreToken(p)) return false;
  if (p.category !== null && PRODUCT_CATEGORIES.has(p.category)) return false;
  if (VERSIONED.test(p.name)) return false;
  if (/\b(wrapped|staked|staking)\b/i.test(p.name)) return false;
  if (EXCHANGE_PREFIXES.some((x) => p.name.startsWith(x))) return false;
  return true;
}

/** The median of a sorted list of numbers. */
function median(sorted: number[]): number {
  const n = sorted.length;
  if (n === 0) return NaN;
  const mid = Math.floor(n / 2);
  return n % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** A quantile of a sorted list, linearly interpolated. */
function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return NaN;
  const pos = q * (sorted.length - 1);
  const lo = Math.floor(pos);
  const hi = Math.min(sorted.length - 1, lo + 1);
  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (pos - lo);
}

/** One category's comparable pricing: raw median, quartiles, and the shrunk multiple actually used. */
export interface CategoryMultiple {
  median: number;
  shrunk: number;
  low: number;
  high: number;
  used: number;
}

/**
 * The comparable multiples: for each category, the median market-cap / TVL of
 * the live-token protocols in it, shrunk toward the global median with weight
 * shrink_k pseudo-observations. Every category with even one live token
 * prices from its own market; the shrinkage keeps a one-token category (a
 * 9.5x outlier median) from pricing a whole board row on its own. Quartiles
 * shrink the same way and bound each row's implied range.
 */
export function comparables(snapshot: Snapshot, model: ModelConstants = MODEL): { byCategory: Map<string, CategoryMultiple>; global: number; globalLow: number; globalHigh: number; liveCount: number } {
  const byCat = new Map<string, number[]>();
  const all: number[] = [];
  let liveCount = 0;
  for (const p of snapshot.protocols) {
    if (isPreToken(p) || p.category === 'CEX') continue;
    if (p.mcap_usd === null || p.tvl_usd <= 0 || p.mcap_usd <= 0) continue;
    liveCount++;
    // Winsorise: a live token on $6M of TVL can print a 400x ratio; no single
    // comparable may price a category beyond 3x TVL or below 0.01x.
    const ratio = Math.min(3, Math.max(0.01, p.mcap_usd / p.tvl_usd));
    all.push(ratio);
    const key = p.category ?? 'Uncategorised';
    const list = byCat.get(key) ?? [];
    list.push(ratio);
    byCat.set(key, list);
  }
  all.sort((a, b) => a - b);
  const clampM = (n: number): number => Math.min(model.multiple_cap, Math.max(model.multiple_floor, n));
  const globalRaw = median(all);
  const global = Number.isFinite(globalRaw) ? clampM(globalRaw) : model.fallback_multiple;
  // Shrinkage in log space: multiples are ratios, so a category median 10x
  // the global one is pulled down geometrically, not arithmetically.
  const shrink = (value: number, n: number, toward: number = global): number =>
    clampM(Math.exp((n * Math.log(Math.max(0.01, value)) + model.shrink_k * Math.log(toward)) / (n + model.shrink_k)));
  const globalLow = all.length > 0 ? clampM(quantile(all, 0.25)) : global;
  const globalHigh = all.length > 0 ? clampM(quantile(all, 0.75)) : global;
  const byCategory = new Map<string, CategoryMultiple>();
  for (const [key, ratios] of byCat) {
    ratios.sort((a, b) => a - b);
    if (ratios.length >= model.min_comparables) {
      byCategory.set(key, {
        median: median(ratios),
        shrunk: shrink(median(ratios), ratios.length),
        // Quartiles shrink toward the global quartiles, so even a one-token
        // category carries an honest range instead of a degenerate point.
        low: shrink(quantile(ratios, 0.25), ratios.length, globalLow),
        high: shrink(quantile(ratios, 0.75), ratios.length, globalHigh),
        used: ratios.length,
      });
    }
  }
  return { byCategory, global, globalLow, globalHigh, liveCount };
}

/** The comparable multiple one protocol gets, its raw category median, range and sample size. */
export function multipleFor(p: SnapshotProtocol, comps: ReturnType<typeof comparables>, model: ModelConstants = MODEL): { multiple: number; rawMedian: number; low: number; high: number; used: number; category: string | null } {
  void model;
  const key = p.category ?? 'Uncategorised';
  const hit = comps.byCategory.get(key);
  if (hit !== undefined) return { multiple: hit.shrunk, rawMedian: hit.median, low: hit.low, high: hit.high, used: hit.used, category: p.category };
  return { multiple: comps.global, rawMedian: comps.global, low: comps.globalLow, high: comps.globalHigh, used: comps.liveCount, category: null };
}

/** The multipliers and the implied value one protocol gets under `model`. */
export function impliedValue(
  protocol: SnapshotProtocol,
  asOf: string,
  comps: ReturnType<typeof comparables>,
  model: ModelConstants = MODEL,
): { implied: number; impliedLow: number; impliedHigh: number; signal: number; multiple: number; rawMedian: number; used: number; multipleCategory: string | null; growthPct: number; growthMult: number; maturityMult: number; breadthMult: number; age: number | null } {
  const age = ageDays(asOf, protocol.listed_at);
  const { multiple, rawMedian, low, high, used, category } = multipleFor(protocol, comps, model);
  const rawGrowth = finite(protocol.change_7d, 0);
  const growthPct = Math.min(model.growth_cap, Math.max(model.growth_floor, rawGrowth));
  // The multipliers are rounded to 4 decimals first, and the implied value is
  // the product of those rounded numbers: the board, the detail view and the
  // sandbox all read the same figures, so the shown equation multiplies out.
  const multiple4 = round4(Math.min(model.multiple_cap, Math.max(model.multiple_floor, multiple)));
  const growthMult = round4(1 + (growthPct / 100) * model.growth_weight);
  const ageForModel = age ?? model.unknown_age_days;
  const maturityMult = round4(model.maturity_floor + (Math.min(Math.max(ageForModel, 0), model.maturity_days) / model.maturity_days) * model.maturity_range);
  const breadthMult = round4(Math.min(model.breadth_max, 1 + model.breadth_step * Math.max(0, Math.min(protocol.chains.length - 1, 5))));
  const implied = Math.max(1, Math.round(protocol.tvl_usd * multiple4 * growthMult * maturityMult * breadthMult));
  const rest = protocol.tvl_usd * growthMult * maturityMult * breadthMult;
  // The range is an interquartile band, not a tail: never wider than 3x
  // either side of the point multiple, however wild the category's ratios.
  const lowM = Math.max(round4(low), multiple4 / 3);
  const highM = Math.min(round4(high), multiple4 * 3);
  const impliedLow = Math.max(1, Math.min(implied, Math.round(rest * lowM)));
  const impliedHigh = Math.max(implied, Math.round(rest * highM));
  // Signal 0-100: momentum and staying power, not size. Growth 40 points
  // (clamped -20%..+60% maps 0..40), maturity 25, breadth 15, and comparable
  // confidence 20 (sample size saturating at 12 live protocols).
  const growthScore = (Math.min(60, Math.max(-20, growthPct)) + 20) / 80;
  const confidence = Math.min(used, 12) / 12;
  const signal = Math.round(35 * growthScore + 25 * maturityMult + 15 * ((breadthMult - 1) / (model.breadth_max - 1)) + 25 * confidence);
  return { implied, impliedLow, impliedHigh, signal, multiple: multiple4, rawMedian: round4(rawMedian), used, multipleCategory: category, growthPct, growthMult, maturityMult, breadthMult, age };
}

/** The snapshot's protocol by slug. */
function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardRow[] {
  const comps = comparables(snapshot, model);
  const index = bySlug(snapshot.protocols);
  const chosen = new Map<string, SnapshotProtocol>();
  // The watchlist is the floor: every slug, even one the snapshot no longer carries.
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  // Every rankable pre-token protocol, at any size: the watchlist is the
  // floor, and the house exclusion rule (not the $50M floor) decides what
  // else ranks, so a large curator or prediction market off the watchlist is
  // found and a wrapped bridge below the floor never pads the board.
  const rest = snapshot.protocols
    .filter((p) => !chosen.has(p.slug) && isRankable(p))
    .sort((a, b) => b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0))
    .slice(0, EARLY_ROWS);
  for (const p of rest) chosen.set(p.slug, p);

  const scored = [...chosen.values()].map((p) => {
    const v = impliedValue(p, snapshot.as_of, comps, model);
    return { p, ...v };
  });
  scored.sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((s, i) => ({
    rank: i + 1,
    slug: s.p.slug,
    name: s.p.name,
    category: s.p.category,
    chains: s.p.chains,
    tvl_usd: s.p.tvl_usd,
    change_7d: s.p.change_7d,
    mcap_usd: s.p.mcap_usd,
    listed_at: s.p.listed_at,
    gecko_id: s.p.gecko_id,
    symbol: s.p.symbol,
    token_status: 'pre-token',
    age_days: s.age,
    implied_value_usd: s.implied,
    implied_low_usd: s.impliedLow,
    implied_high_usd: s.impliedHigh,
    signal_score: s.signal,
    farm_capital_usd: capitalFor(s.p),
    model: {
      comparable_multiple: round4(s.multiple),
      comparable_raw_median: round4(s.rawMedian),
      comparables_used: s.used,
      comparable_category: s.multipleCategory,
      growth_pct: s.growthPct,
      growth_multiplier: round4(s.growthMult),
      maturity_multiplier: round4(s.maturityMult),
      breadth_multiplier: round4(s.breadthMult),
      age_days: s.age,
    },
    farm_steps: farmSteps(s.p, s.age).map(stepText),
  }));
}

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** The category's one action, in the words a farmer can follow. */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('risk') || c.includes('curator') || c.includes('allocator')) return `Deposit $${capital} into a ${name} vault on ${chain} and keep the shares.`;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Supply $${capital} of USDC to ${name} on ${chain} and keep the position open.`;
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm')) return `Provide $${capital} of liquidity to ${name}'s main pool on ${chain} and keep the position open.`;
  if (c.includes('bridge')) return `Bridge $${capital} of USDC to ${chain} through ${name} and use the bridged funds in its app.`;
  if (c.includes('stak') || c.includes('restak')) return `Stake $${capital} of the chain's staking asset through ${name} and keep the receipt.`;
  if (c.includes('perpetual') || c.includes('derivative')) return `Deposit $${capital} of USDC as margin on ${name} and open one small hedge.`;
  if (c.includes('prediction')) return `Fund $${capital} and place one market position on ${name}.`;
  if (c.includes('stable')) return `Mint or deposit $${capital} of the stable asset through ${name} on ${chain}.`;
  if (c.includes('rwa')) return `Mint $${capital} of the protocol's yield-bearing asset on ${chain} and hold it.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy.`;
  if (c.includes('basis')) return `Deposit $${capital} of USDC into ${name}'s basis vault on ${chain} and keep the position open.`;
  if (c.includes('payment')) return `Pay one real invoice of $${capital} through ${name} on ${chain} and keep the receipt.`;
  if (c.includes('chain')) return `Bridge $${capital} of USDC to the chain ${name} secures and use it in one app there.`;
  return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`;
}

/** Gas for one transaction on a chain, in whole dollars: mainnet is dear, L2s and fast L1s cheap. */
function gasFor(chain: string): number {
  const c = chain.toLowerCase();
  if (c === 'ethereum') return 6;
  if (c.includes('bitcoin')) return 4;
  if (['solana', 'base', 'arbitrum', 'optimism', 'polygon', 'bsc', 'avalanche', 'near', 'sui', 'aptos', 'tron', 'ink', 'unichain', 'monad', 'megaeth', 'robinhood chain'].some((x) => c.includes(x))) return 1;
  return 2;
}

/** The category's second qualifying action: the thing beyond depositing that a snapshot can count. */
function secondActionFor(p: SnapshotProtocol, name: string): string {
  const c = (p.category ?? '').toLowerCase();
  if (c.includes('dex')) return `Swap $25 through ${name} once a week and add to a second pool, so volume and LP time both count.`;
  if (c.includes('lend') || c.includes('cdp')) return `Borrow $20 against the supply on ${name} for one week, then repay: lenders who also borrow are the users snapshots remember.`;
  if (c.includes('perpetual') || c.includes('derivative')) return `Trade one $25 notional position a week on ${name}, long and short in turn, and keep fees paid above $5 in total.`;
  if (c.includes('prediction')) return `Hold positions in three different ${name} markets at once, $15 each, and let at least one settle.`;
  if (c.includes('bridge') || c.includes('chain')) return `Use one app on the far side every week after bridging through ${name}: a bridge with no far-side activity reads as a pass-through.`;
  if (c.includes('risk') || c.includes('curator') || c.includes('allocator') || c.includes('yield')) return `Split the deposit across two ${name} vaults with different curators or strategies, and rebalance once mid-hold.`;
  if (c.includes('stable') || c.includes('rwa')) return `Use the ${name} asset as collateral or in a pool for one week instead of only holding it in the wallet.`;
  if (c.includes('stak') || c.includes('restak')) return `Delegate or vote once with the ${name} receipt token if the protocol opens governance, and keep the receipt unmoved between snapshots.`;
  return `Use a second ${name} feature each week (a swap, a vote, a borrow or a claim) so the wallet reads as a user, not a deposit.`;
}

/** A plan's budget: capital tied up, total gas over the hold, and the hold in weeks. */
export function farmBudget(p: SnapshotProtocol, age: number | null): { capital: number; gas: number; weeks: number } {
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const weeks = Math.ceil(hold / 7);
  const gas = gasFor(chainOf(p)) * (4 + weeks);
  return { capital, gas, weeks };
}

/**
 * A protocol's farm plan: eight steps, each an action with a cost and a time.
 * The plan is derived from the protocol's own record (category, chains, TVL,
 * age, 7-day change), never from a hand-written list of names: capital scales
 * with TVL, gas with the chain, the second action with the category, the
 * split with chain count, and the exit rule with the protocol's own momentum.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const weeks = Math.ceil(hold / 7);
  const gas = gasFor(chain);
  const action = actionFor(p, capital, chain);
  const second = secondActionFor(p, p.name);
  const split = p.chains.length >= 2
    ? `Put 70% on ${chain} and 30% on ${p.chains[1]}, the same wallet: two chains of activity outrank one deeper position.`
    : `Keep the whole position on ${chain}; a second wallet later is worth more than splitting this one thin.`;
  const momentum = p.change_7d !== null && p.change_7d < -10
    ? `TVL fell ${Math.abs(p.change_7d).toFixed(1)}% in seven days: halve the first deposit and top up only if the fall stops.`
    : `Check the position every Sunday: if TVL drops 25% from entry or the app stops crediting activity, withdraw and stop.`;
  return [
    {
      text: `Open a fresh wallet that holds only the farm funds plus $${gas * 3} of ${chain} gas money, and keep its seed phrase offline.`,
      cost: `about $${gas} of gas for the first transaction`,
      time: '5 minutes',
    },
    {
      text: action,
      cost: `$${capital} of capital and about $${gas * 2} of gas`,
      time: '15 minutes to set up',
    },
    {
      text: split,
      cost: `about $${gas} of gas to open the second leg`,
      time: '10 minutes',
    },
    {
      text: second,
      cost: `about $${gas} of gas a week, $${gas * weeks} over the hold`,
      time: '10 minutes a week',
    },
    {
      text: `Hold at least ${hold} days (${weeks} weekly actions) so the wallet appears in more than one snapshot, and top up $10 at day ${Math.floor(hold / 2)} to show a rising balance.`,
      cost: `the $${capital} stays in the position, plus $10`,
      time: `${hold} days`,
    },
    {
      text: momentum,
      cost: 'nothing to check; withdrawing early costs about $' + gas + ' of gas',
      time: '5 minutes a week',
    },
    {
      text: `Before you withdraw, open the protocol's own points or rewards page and claim only from the link it publishes; a claim that asks for a payment or a seed phrase is a scam.`,
      cost: 'no fee to check, and never pay to claim',
      time: '10 minutes',
    },
    {
      text: `Log the wallet, dates, amounts and transaction hashes in a farm log; total budget is $${capital + 10} of capital and about $${gas * (4 + weeks)} of gas over ${weeks} weeks.`,
      cost: 'nothing but the log',
      time: '5 minutes',
    },
  ];
}

/** The live-token protocols, by market cap, for the dashboard's Live token view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
      mcap_tvl: p.mcap_usd !== null && p.tvl_usd > 0 ? round4(p.mcap_usd / p.tvl_usd) : null,
    }));
}

/** A board row's compact form for data.js. */
export function radarRow(row: BoardRow): RadarRow {
  const budget = farmBudget({ slug: row.slug, name: row.name, category: row.category, chains: row.chains, tvl_usd: row.tvl_usd, change_7d: row.change_7d, mcap_usd: row.mcap_usd, listed_at: row.listed_at, gecko_id: row.gecko_id, symbol: row.symbol }, row.age_days);
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    listed_at: row.listed_at,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    implied_low_usd: row.implied_low_usd,
    implied_high_usd: row.implied_high_usd,
    signal_score: row.signal_score,
    farm_capital_usd: budget.capital,
    farm_gas_usd: budget.gas,
    farm_weeks: budget.weeks,
    comparable_multiple: row.model.comparable_multiple,
    comparable_raw_median: row.model.comparable_raw_median,
    comparable_category: row.model.comparable_category,
    comparables_used: row.model.comparables_used,
    growth_multiplier: row.model.growth_multiplier,
    maturity_multiplier: row.model.maturity_multiplier,
    breadth_multiplier: row.model.breadth_multiplier,
    farm_steps: row.farm_steps,
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot, model);
  const live = liveRows(snapshot);
  const comps = comparables(snapshot, model);
  const early = board.filter((r) => !snapshot.watchlist.includes(r.slug)).length;
  const comparableList: Comparable[] = [...comps.byCategory.entries()]
    .map(([category, v]) => ({ category, median: round4(v.median), shrunk: round4(v.shrunk), used: v.used, live_count: v.used }))
    .sort((a, b) => b.used - a.used || (a.category < b.category ? -1 : 1));
  const pretoken = snapshot.protocols.filter(isPreToken).length;
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source_label: 'DefiLlama protocols API, fetched 2026-11-14',
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    protocols_tracked: snapshot.protocols.length,
    pretoken_size: pretoken,
    excluded_size: pretoken - board.length,
    live_priced: comps.liveCount,
    global_multiple: round4(comps.global),
    watchlist_slugs: [...snapshot.watchlist],
    total_implied_usd: board.reduce((n, r) => n + r.implied_value_usd, 0),
    comparables: comparableList,
    rows: board.map(radarRow),
    live,
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
