import { useState, useEffect, useCallback } from "react";

// ─── Keys ──────────────────────────────────────────────────────────────────────
const FRED_KEY = "27591054bb9239d765b145a3835f9d12";
const AV_KEY   = "HM230SPF60RSS8WF";
const TODAY    = new Date().toISOString().split("T")[0];

// ─── Local Storage ─────────────────────────────────────────────────────────────
const ls = {
  get: (k) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};

// ─── Status Palette ────────────────────────────────────────────────────────────
const STATUS = {
  green:   { color: "#00e87a", bg: "rgba(0,232,122,0.09)",  border: "rgba(0,232,122,0.28)",  label: "HEALTHY" },
  yellow:  { color: "#ffd600", bg: "rgba(255,214,0,0.09)",  border: "rgba(255,214,0,0.28)",  label: "CAUTION" },
  red:     { color: "#ff3d3d", bg: "rgba(255,61,61,0.09)",  border: "rgba(255,61,61,0.28)",  label: "AT RISK" },
  neutral: { color: "#3a3a5a", bg: "rgba(20,20,45,0.4)",    border: "rgba(50,50,80,0.3)",    label: "NO DATA" },
};

// ─── Indicator Metadata ────────────────────────────────────────────────────────
const META = {
  vix:     { label: "VIX",                     note: "Pulse rate",             tip: "Expected S&P 500 volatility over 30 days, derived from options pricing. Below 15 is calm. Above 25 signals elevated fear. Above 35 is near-panic. Most useful as a contrarian tool at extremes — VIX spikes often mark bottoms, not tops." },
  hy:      { label: "HY Credit Spread",        note: "Hidden bloodwork",       tip: "Yield gap between high-yield junk bonds and U.S. Treasuries. When weak companies are seen as riskier, this spread widens — often before equity markets react. One of the most important non-equity warning signals available." },
  ig:      { label: "IG Credit Spread",        note: "Hidden bloodwork",       tip: "Yield gap between investment-grade corporate bonds and Treasuries. Subtler than high-yield but meaningful. Rising spreads mean even strong, stable companies are being priced with more risk — a serious warning." },
  fg:      { label: "Fear & Greed",            note: "Patient's mood",         tip: "CNN's composite of 7 sentiment signals: S&P momentum, NYSE highs/lows, breadth, put/call ratio, junk bond demand, VIX level, and safe-haven flows. Used as a contrarian indicator — extreme fear (low score) often precedes rallies." },
  rsi:     { label: "S&P 500 RSI (14-day)",    note: "Momentum check",         tip: "Relative Strength Index for SPY. Measures how far and fast the market has moved. Above 70 means overbought — the market has run hard and may be due for a rest. Below 35 means oversold — a potential contrarian buy opportunity." },
  xlyxlp:  { label: "Cyclical vs Defensive",   note: "Active or resting",      tip: "Tracks the XLY/XLP price ratio trend over 20 days. XLY is Consumer Discretionary (cyclical), XLP is Consumer Staples (defensive). When this ratio rises, investors are embracing risk. When it falls, they are hiding in staples — a caution signal." },
  iwmspy:  { label: "Small vs Large Cap",      note: "Whole body functioning",  tip: "Tracks the IWM/SPY price ratio over 20 days. Small caps (IWM) are more economically sensitive and domestically focused. Healthy bull markets have broad participation including small caps. Narrowing to only mega-caps is a fragility warning." },
  xlixlu:  { label: "Industrials vs Utilities", note: "Exercising or in bed",   tip: "Tracks the XLI/XLU price ratio over 20 days. Industrials reflect economic growth optimism. Utilities are defensive and bond-like. When industrials lead, the patient is active and healthy. When utilities lead, investors are hiding." },
  ad:      { label: "Advance-Decline Line",    note: "Vital sign",             tip: "Cumulative daily count of NYSE advancers minus decliners. The most important breadth indicator. If the market makes new highs but the A-D Line is flat or falling, the rally is narrowing — a classic and reliable warning signal." },
  mc:      { label: "McClellan Oscillator",    note: "Short-term pulse",       tip: "A smoothed version of the A-D Line, tuned to short-term breadth momentum. Above +50 means breadth is expanding — healthy. Below -50 signals deteriorating internals. Think of it as a pulse check within the bigger trend picture." },
  nhvsnl:  { label: "New Highs vs New Lows",   note: "Blood pressure",         tip: "Enter today's NYSE 52-week high and low counts. The app calculates the ratio: Highs / (Highs + Lows). Healthy markets have highs vastly outnumbering lows. When lows catch up while indexes hold steady, internals are deteriorating fast." },
  aaii:    { label: "AAII Sentiment",          note: "Crowd mood (contrarian)", tip: "Weekly survey of retail investors at AAII.com, published every Thursday. The app shows Bull% minus Bear% as a spread. Historically, when bears outnumber bulls by 10+ points, that has been a reliable contrarian buy signal. Extreme bullishness warns of complacency." },
  hl:      { label: "Hi-Lo Logic Index",       note: "Internal X-ray",         tip: "Takes the smaller of NYSE new highs or new lows as a percentage of total issues traded, smoothed over time. A high reading means many stocks simultaneously hitting 52-week highs AND lows — extreme internal divergence. One of the rarest and most powerful warning signals." },
  p200:    { label: "% Above 200-DMA",         note: "Overall fitness",        tip: "What percentage of stocks are trading above their own 200-day moving average. Above 60% means the broad market uptrend is intact. Below 40% means the majority of stocks are in downtrends — even if the index itself looks healthy from the outside." },
  pc:      { label: "Put/Call Ratio",          note: "Risk appetite",          tip: "5-day average of the CBOE total put/call ratio. Above 1.0 means heavy put buying — fear is elevated and hedging is active. This is often a contrarian buy signal. Below 0.7 means complacency — traders are not hedging, which is a warning sign." },
};

// ─── API Functions ─────────────────────────────────────────────────────────────
async function fredHistory(id, limit = 90) {
  const ck = `fred_${id}_${TODAY}`;
  const cached = ls.get(ck);
  if (cached) return cached;
  const url = `https://api.stlouisfed.org/fred/series/observations?series_id=${id}&api_key=${FRED_KEY}&limit=${limit}&sort_order=desc&file_type=json`;
  const r = await fetch(url);
  const d = await r.json();
  const data = d.observations.filter(o => o.value !== ".").map(o => ({ date: o.date, value: parseFloat(o.value) })).reverse();
  ls.set(ck, data);
  return data;
}

async function avDaily(symbol, delay = 0) {
  const ck = `av_daily_${symbol}_${TODAY}`;
  const cached = ls.get(ck);
  if (cached) return cached;
  if (delay) await new Promise(r => setTimeout(r, delay));
  const url = `https://www.alphavantage.co/query?function=TIME_SERIES_DAILY&symbol=${symbol}&outputsize=compact&apikey=${AV_KEY}`;
  const r = await fetch(url);
  const d = await r.json();
  const ts = d["Time Series (Daily)"];
  if (!ts) throw new Error("No AV data: " + symbol);
  const data = Object.entries(ts).slice(0, 90).reverse().map(([date, v]) => ({ date, value: parseFloat(v["4. close"]) }));
  ls.set(ck, data);
  return data;
}

async function avRSI(symbol) {
  const ck = `av_rsi_${symbol}_${TODAY}`;
  const cached = ls.get(ck);
  if (cached) return cached;
  await new Promise(r => setTimeout(r, 4000));
  const url = `https://www.alphavantage.co/query?function=RSI&symbol=${symbol}&interval=daily&time_period=14&series_type=close&apikey=${AV_KEY}`;
  const r = await fetch(url);
  const d = await r.json();
  const td = d["Technical Analysis: RSI"];
  if (!td) throw new Error("No RSI");
  const data = Object.entries(td).slice(0, 90).reverse().map(([date, v]) => ({ date, value: parseFloat(v.RSI) }));
  ls.set(ck, data);
  return data;
}

async function fetchFG() {
  const ck = `fg_${TODAY}`;
  const cached = ls.get(ck);
  if (cached) return cached;
  const r = await fetch("https://production.dataviz.cnn.io/index/fearandgreed/graphdata");
  const d = await r.json();
  const current = Math.round(d.fear_and_greed.score);
  const history = (d.fear_and_greed_historical?.data || []).slice(-90).map(p => ({ date: new Date(p.x).toISOString().split("T")[0], value: Math.round(p.y) }));
  const result = { current, history };
  ls.set(ck, result);
  return result;
}

function ratioSeries(s1, s2) {
  if (!s1?.length || !s2?.length) return null;
  const map2 = Object.fromEntries(s2.map(d => [d.date, d.value]));
  return s1.map(d => map2[d.date] ? { date: d.date, value: d.value / map2[d.date] } : null).filter(Boolean);
}

function trend20(series) {
  if (!series || series.length < 5) return null;
  const last = series[series.length - 1].value;
  const prev = series[Math.max(0, series.length - 20)].value;
  return (last - prev) / prev * 100;
}

// ─── Status Calculator ─────────────────────────────────────────────────────────
function calcStatus(key, value) {
  if (value === null || value === undefined || isNaN(value)) return "neutral";
  switch (key) {
    case "vix":    return value <= 15 ? "green" : value <= 25 ? "yellow" : "red";
    case "hy":     return value <= 4  ? "green" : value <= 6  ? "yellow" : "red";
    case "ig":     return value <= 1.5 ? "green" : value <= 2.5 ? "yellow" : "red";
    case "fg":     return value <= 25 ? "green" : value <= 55 ? "yellow" : "red";
    case "rsi":    return value <= 35 ? "green" : value <= 65 ? "yellow" : "red";
    case "xlyxlp":
    case "iwmspy":
    case "xlixlu": return value >= 0.5 ? "green" : value >= -0.5 ? "yellow" : "red";
    case "ad":     return value > 200 ? "green" : value > -200 ? "yellow" : "red";
    case "mc":     return value > 50  ? "green" : value > -50  ? "yellow" : "red";
    case "nhvsnl": return value > 0.7 ? "green" : value > 0.4  ? "yellow" : "red";
    case "aaii":   return value < -10 ? "green" : value < 20   ? "yellow" : "red";
    case "hl":     return value < 2   ? "green" : value < 5    ? "yellow" : "red";
    case "p200":   return value > 60  ? "green" : value > 40   ? "yellow" : "red";
    case "pc":     return value > 1.0 ? "green" : value > 0.7  ? "yellow" : "red";
    default:       return "neutral";
  }
}

function computeMarginScore(statuses) {
  const active = statuses.filter(s => s !== "neutral");
  if (!active.length) return null;
  return Math.round(active.map(s => s === "green" ? 100 : s === "yellow" ? 50 : 0).reduce((a, b) => a + b, 0) / active.length);
}

// ─── Components ────────────────────────────────────────────────────────────────
function Sparkline({ data, color }) {
  if (!data || data.length < 3) return <div style={{ height: 36 }} />;
  const vals = data.map(d => d.value);
  const min = Math.min(...vals), max = Math.max(...vals), range = max - min || 0.001;
  const W = 100, H = 36, pad = 3;
  const pts = vals.map((v, i) => `${(pad + (i / (vals.length - 1)) * (W - 2 * pad)).toFixed(1)},${(H - pad - ((v - min) / range) * (H - 2 * pad)).toFixed(1)}`);
  const [lx, ly] = pts[pts.length - 1].split(",");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: H, display: "block" }} preserveAspectRatio="none">
      <polyline points={pts.join(" ")} fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" opacity="0.55" />
      <circle cx={lx} cy={ly} r="2.5" fill={color} />
    </svg>
  );
}

function Gauge({ score }) {
  const r = 68, cx = 100, cy = 80, circ = Math.PI * r;
  const s = score ?? 0;
  const color = s < 33 ? "#ff3d3d" : s < 66 ? "#ffd600" : "#00e87a";
  const lbl   = s < 33 ? "AT RISK"  : s < 66 ? "CAUTION"  : "HEALTHY";
  return (
    <svg viewBox="0 0 200 100" style={{ width: "100%", maxWidth: 220 }}>
      <path d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`} fill="none" stroke="#11112a" strokeWidth="14" strokeLinecap="round" />
      {s > 0 && (
        <path d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`} fill="none" stroke={color} strokeWidth="14" strokeLinecap="round"
          strokeDasharray={circ} strokeDashoffset={circ * (1 - s / 100)}
          style={{ transition: "stroke-dashoffset 1.2s ease, stroke 0.5s ease" }} />
      )}
      <text x={cx} y={cy - 12} textAnchor="middle" fill={color} fontSize="34" fontWeight="700" fontFamily="'IBM Plex Mono',monospace">{score ?? "—"}</text>
      <text x={cx} y={cy + 16} textAnchor="middle" fill={score !== null ? color : "#334"} fontSize="8.5" fontFamily="'IBM Plex Mono',monospace" letterSpacing="2" opacity="0.65">{score !== null ? lbl : "LOADING"}</text>
    </svg>
  );
}

function Card({ id, display, status, sparkData }) {
  const [open, setOpen] = useState(false);
  const s = STATUS[status], m = META[id];
  return (
    <div onClick={() => setOpen(o => !o)} style={{ background: s.bg, border: `1px solid ${s.border}`, borderLeft: `3px solid ${s.color}`, borderRadius: 9, padding: "11px 13px", cursor: "pointer" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 4 }}>
        <span style={{ color: "#8888b8", fontSize: 10, textTransform: "uppercase", letterSpacing: "0.05em", lineHeight: 1.3 }}>{m.label}</span>
        <span style={{ color: s.color, fontSize: 9, fontWeight: 700, letterSpacing: "0.1em", flexShrink: 0, marginLeft: 6 }}>{s.label}</span>
      </div>
      <div style={{ color: "#eeeef8", fontSize: 20, fontWeight: 700, fontFamily: "'IBM Plex Mono',monospace", lineHeight: 1, marginBottom: 4 }}>{display}</div>
      <div style={{ color: "#5858a0", fontSize: 10, marginBottom: sparkData ? 6 : 0 }}>{m.note}</div>
      {sparkData && <Sparkline data={sparkData} color={s.color} />}
      {open
        ? <div style={{ marginTop: 10, paddingTop: 10, borderTop: `1px solid ${s.border}`, color: "#c8c8e8", fontSize: 12, lineHeight: 1.7 }}>{m.tip}</div>
        : <div style={{ color: "#282848", fontSize: 9, marginTop: 4, textAlign: "right" }}>tap for details</div>
      }
    </div>
  );
}

// ─── Main App ──────────────────────────────────────────────────────────────────
export default function App() {
  const [tab, setTab]         = useState("main");
  const [live, setLive]       = useState({});
  const [loading, setLoading] = useState(false);
  const [updated, setUpdated] = useState(null);
  const [alertsOn, setAlertsOn] = useState(() => ls.get("alerts_enabled") || false);
  const [manual, setManual]   = useState(() => ls.get("manual_v2") || {});
  const [editManual, setEditManual] = useState(false);
  const [history, setHistory] = useState(() => ls.get("signal_history") || []);
  const [valuation, setVal]   = useState(() => ls.get("valuation") || {});
  const [editVal, setEditVal] = useState(false);
  const [copied, setCopied]   = useState(false);

  const mn  = k => { const v = manual[k]; return v !== "" && v !== undefined ? parseFloat(v) : null; };
  const setM = (k, v) => setManual(p => ({ ...p, [k]: v }));
  const setV = (k, v) => setVal(p => ({ ...p, [k]: v }));

  // ── Fetch all data ──
  const fetchAll = useCallback(async () => {
    setLoading(true);
    const d = {};
    await Promise.allSettled([
      fredHistory("BAMLH0A0HYM2", 90).then(v => { d.hy = v; }).catch(() => {}),
      fredHistory("BAMLC0A0CM",   90).then(v => { d.ig = v; }).catch(() => {}),
      fredHistory("WILL5000PRFC", 20).then(v => { d.will = v; }).catch(() => {}),
      fredHistory("GDP",           8).then(v => { d.gdp  = v; }).catch(() => {}),
      fredHistory("DGS10",        10).then(v => { d.t10  = v; }).catch(() => {}),
      fredHistory("SP500DIV",     10).then(v => { d.spDiv = v; }).catch(() => {}),
    ]);
    const avSymbols = [["VIX",0],["XLY",700],["XLP",1400],["IWM",2100],["SPY",2800],["XLI",3500],["XLU",4200]];
    await Promise.allSettled(avSymbols.map(([sym, delay]) =>
      avDaily(sym, delay).then(v => { d[sym.toLowerCase()] = v; }).catch(() => {})
    ));
    await avRSI("SPY").then(v => { d.rsi = v; }).catch(() => {});
    await fetchFG().then(v => { d.fg = v; }).catch(() => {});
    setLive(d);
    setUpdated(new Date());
    setLoading(false);
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // ── Derived values ──
  const hyVal  = live.hy?.[live.hy.length - 1]?.value    ?? null;
  const igVal  = live.ig?.[live.ig.length - 1]?.value    ?? null;
  const vixVal = live.vix?.[live.vix.length - 1]?.value  ?? null;
  const fgVal  = live.fg?.current                        ?? null;
  const rsiVal = live.rsi?.[live.rsi.length - 1]?.value  ?? null;

  const xlyxlpS = ratioSeries(live.xly, live.xlp);
  const iwmspyS = ratioSeries(live.iwm, live.spy);
  const xlixluS = ratioSeries(live.xli, live.xlu);

  const willVal = live.will?.[live.will.length - 1]?.value ?? null;
  const gdpVal  = live.gdp?.[live.gdp.length - 1]?.value  ?? null;
  const t10Val  = live.t10?.[live.t10.length - 1]?.value  ?? null;
  const buffett = willVal && gdpVal ? (willVal / gdpVal * 100).toFixed(1) : null;

  // Equity Risk Premium = Earnings Yield (1/ForwardPE * 100) minus 10-yr Treasury yield
  const fwdPE   = valuation.forwardPE ? parseFloat(valuation.forwardPE) : null;
  const earningsYield = fwdPE ? (1 / fwdPE * 100) : null;
  const erp = earningsYield && t10Val ? (earningsYield - t10Val).toFixed(2) : null;
  const erpStatus = erp === null ? "neutral" : parseFloat(erp) > 3 ? "green" : parseFloat(erp) > 1 ? "yellow" : "red";

  const nh = mn("newHighs"), nl = mn("newLows");
  const nhvsnlVal = nh !== null && nl !== null && (nh + nl) > 0 ? nh / (nh + nl) : null;
  const aaiiVal   = mn("aaiiBull") !== null && mn("aaiiBear") !== null ? mn("aaiiBull") - mn("aaiiBear") : null;

  const f   = (v, fn) => loading && v === null ? "···" : v === null ? "—" : fn(v);
  const pct = v => `${v >= 0 ? "+" : ""}${v.toFixed(1)}%`;

  const statuses = {
    vix: calcStatus("vix", vixVal), hy: calcStatus("hy", hyVal), ig: calcStatus("ig", igVal),
    fg: calcStatus("fg", fgVal), rsi: calcStatus("rsi", rsiVal),
    xlyxlp: calcStatus("xlyxlp", trend20(xlyxlpS)),
    iwmspy: calcStatus("iwmspy", trend20(iwmspyS)),
    xlixlu: calcStatus("xlixlu", trend20(xlixluS)),
    ad: calcStatus("ad", mn("adLine")), mc: calcStatus("mc", mn("mcClellan")),
    nhvsnl: calcStatus("nhvsnl", nhvsnlVal), aaii: calcStatus("aaii", aaiiVal),
    hl: calcStatus("hl", mn("highLowLogic")), p200: calcStatus("p200", mn("pct200")), pc: calcStatus("pc", mn("putCall")),
  };
  const score = computeMarginScore(Object.values(statuses));
  const gs = Object.values(statuses).filter(s => s === "green").length;
  const ys = Object.values(statuses).filter(s => s === "yellow").length;
  const rs = Object.values(statuses).filter(s => s === "red").length;

  // ── Log history ──
  useEffect(() => {
    if (score === null) return;
    const last = history[0];
    const os = score < 33 ? "red" : score < 66 ? "yellow" : "green";
    if (!last || Math.abs(last.score - score) >= 5) {
      const entry = { date: new Date().toLocaleString(), score, status: os };
      const updated = [entry, ...history].slice(0, 60);
      setHistory(updated);
      ls.set("signal_history", updated);
      if (alertsOn && last && last.status !== os) {
        try { new Notification("The Margin Dashboard", { body: `Condition → ${os.toUpperCase()}  ·  Score: ${score}/100` }); } catch {}
      }
    }
  }, [score]);

  const toggleAlerts = async () => {
    if (!alertsOn) {
      const p = await Notification.requestPermission().catch(() => "denied");
      if (p === "granted") { setAlertsOn(true); ls.set("alerts_enabled", true); }
    } else { setAlertsOn(false); ls.set("alerts_enabled", false); }
  };

  const doExport = () => {
    const pad = (s, n) => s.toString().padEnd(n);
    const row = (lbl, val, st) => `${STATUS[st].label.padEnd(9)} ${pad(lbl, 26)} ${val}`;
    const text = [
      `THE MARGIN SCORE™: ${score ?? "—"}/100  ·  ${new Date().toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" })}`,
      "",
      "─── LIVE INDICATORS ──────────────────────────",
      row("VIX", f(vixVal, v => v.toFixed(1)), statuses.vix),
      row("HY Credit Spread", f(hyVal, v => `${v.toFixed(2)}%`), statuses.hy),
      row("IG Credit Spread", f(igVal, v => `${v.toFixed(2)}%`), statuses.ig),
      row("Fear & Greed Index", fgVal !== null ? `${fgVal}/100` : "—", statuses.fg),
      row("S&P 500 RSI (14)", f(rsiVal, v => v.toFixed(1)), statuses.rsi),
      row("Cyclical vs Defensive", f(trend20(xlyxlpS), pct), statuses.xlyxlp),
      row("Small vs Large Cap", f(trend20(iwmspyS), pct), statuses.iwmspy),
      row("Industrials vs Utilities", f(trend20(xlixluS), pct), statuses.xlixlu),
      "",
      "─── MANUAL INDICATORS ────────────────────────",
      row("A-D Line", manual.adLine || "—", statuses.ad),
      row("McClellan Oscillator", manual.mcClellan || "—", statuses.mc),
      row("New Highs / Lows", nh !== null && nl !== null ? `${nh} / ${nl}` : "—", statuses.nhvsnl),
      row("AAII Bull / Bear", mn("aaiiBull") !== null ? `${mn("aaiiBull")}% / ${mn("aaiiBear")}%` : "—", statuses.aaii),
      row("Hi-Lo Logic Index", manual.highLowLogic || "—", statuses.hl),
      row("% Above 200-DMA", manual.pct200 ? `${manual.pct200}%` : "—", statuses.p200),
      row("Put/Call Ratio", manual.putCall || "—", statuses.pc),
      "",
      "─── VALUATION ────────────────────────────────",
      `${pad("", 9)} ${pad("Buffett Indicator", 26)} ${buffett ? `${buffett}%` : "—"}`,
      `${pad("", 9)} ${pad("Trailing P/E", 26)} ${valuation.trailingPE || "—"}`,
      `${pad("", 9)} ${pad("Forward P/E", 26)} ${valuation.forwardPE || "—"}`,
      `${pad("", 9)} ${pad("Equity Risk Premium", 26)} ${erp ? `${erp}%` : "—"}`,
      `${pad("", 9)} ${pad("S&P 500 Dividend Yield", 26)} ${valuation.spDivYield ? `${valuation.spDivYield}%` : "—"}`,
    ].join("\n");
    navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2500); });
  };

  // ── Layout helpers ──
  const overallSt = score === null ? "neutral" : score < 33 ? "red" : score < 66 ? "yellow" : "green";
  const os = STATUS[overallSt];
  const grid = { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, padding: "0 16px 12px" };
  const secTitle = (label) => (
    <div style={{ color: "#282850", fontSize: 9, letterSpacing: "0.2em", textTransform: "uppercase", padding: "0 16px 8px", borderBottom: "1px solid #0e0e22", marginBottom: 10 }}>
      ▸ {label}
    </div>
  );
  const inp = { background: "#0a0a1c", border: "1px solid #1a1a35", color: "#d0d0f0", borderRadius: 6, padding: "8px 10px", fontSize: 13, fontFamily: "'IBM Plex Mono',monospace", width: "100%", outline: "none" };
  const tabBtn = (id) => ({
    flex: 1, background: "none", border: "none",
    color: tab === id ? "#00e87a" : "#2a2a50",
    padding: "13px 0 10px", fontSize: 10, cursor: "pointer",
    fontFamily: "'IBM Plex Mono',monospace", letterSpacing: "0.04em",
    borderTop: tab === id ? "1px solid #00e87a" : "1px solid transparent",
  });

  return (
    <div style={{ background: "#080812", minHeight: "100vh", color: "#e0e0f0", fontFamily: "'IBM Plex Mono',monospace", maxWidth: 600, margin: "0 auto", paddingBottom: 80 }}>

      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", padding: "16px 16px 12px", borderBottom: "1px solid #0e0e22" }}>
        <div>
          <div style={{ fontFamily: "'Syne',sans-serif", fontSize: 22, fontWeight: 800, color: "#fff", letterSpacing: "0.04em" }}>The Margin</div>
          <div style={{ color: "#1e1e3a", fontSize: 9, marginTop: 2 }}>Market Health Dashboard</div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={toggleAlerts} title={alertsOn ? "Alerts on" : "Alerts off"} style={{ background: "none", border: "1px solid #1a1a35", borderRadius: 6, padding: "7px 10px", cursor: "pointer", fontSize: 14, opacity: alertsOn ? 1 : 0.3 }}>🔔</button>
          <button onClick={fetchAll} disabled={loading} style={{ background: "#0c0c20", border: "1px solid #1a1a35", color: loading ? "#1a1a35" : "#444470", borderRadius: 6, padding: "7px 13px", fontSize: 11, cursor: loading ? "not-allowed" : "pointer", fontFamily: "'IBM Plex Mono',monospace" }}>
            {loading ? "···" : "↻ Refresh"}
          </button>
        </div>
      </div>
      {updated && <div style={{ color: "#181838", fontSize: 9, padding: "5px 16px 0", textAlign: "right" }}>Last updated {updated.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</div>}

      {/* ───── MAIN TAB ───── */}
      {tab === "main" && <>

        {/* Gauge */}
        <div style={{ margin: "12px 16px 0", background: os.bg, border: `1px solid ${os.border}`, borderRadius: 12, padding: "14px 16px", textAlign: "center" }}>
          <div style={{ display: "flex", justifyContent: "center" }}><Gauge score={score} /></div>
          <div style={{ color: "#1e1e3c", fontSize: 9, letterSpacing: "0.18em", marginTop: 2, marginBottom: 6 }}>THE MARGIN SCORE™ · TAP ANY CARD FOR DETAILS</div>
          {score !== null && <div style={{ color: "#1e1e3c", fontSize: 9 }}>{gs} healthy &nbsp;·&nbsp; {ys} caution &nbsp;·&nbsp; {rs} at risk</div>}
        </div>

        {/* Live */}
        <div style={{ paddingTop: 16 }}>
          {secTitle("Live Data")}
          <div style={grid}>
            <Card id="vix"     display={f(vixVal, v => v.toFixed(1))}                                 status={statuses.vix}    sparkData={live.vix} />
            <Card id="fg"      display={loading && fgVal === null ? "···" : fgVal !== null ? String(fgVal) : "N/A"}  status={statuses.fg}   sparkData={live.fg?.history} />
            <Card id="hy"      display={f(hyVal,  v => `${v.toFixed(2)}%`)}                           status={statuses.hy}     sparkData={live.hy} />
            <Card id="ig"      display={f(igVal,  v => `${v.toFixed(2)}%`)}                           status={statuses.ig}     sparkData={live.ig} />
            <Card id="rsi"     display={f(rsiVal, v => v.toFixed(1))}                                 status={statuses.rsi}    sparkData={live.rsi} />
            <Card id="xlyxlp"  display={f(trend20(xlyxlpS), pct)}                                    status={statuses.xlyxlp} sparkData={xlyxlpS} />
            <Card id="iwmspy"  display={f(trend20(iwmspyS), pct)}                                    status={statuses.iwmspy} sparkData={iwmspyS} />
            <Card id="xlixlu"  display={f(trend20(xlixluS), pct)}                                    status={statuses.xlixlu} sparkData={xlixluS} />
          </div>
        </div>

        {/* Manual */}
        <div style={{ paddingTop: 4 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0 16px 8px", borderBottom: "1px solid #0e0e22", marginBottom: 10 }}>
            <span style={{ color: "#282850", fontSize: 9, letterSpacing: "0.2em", textTransform: "uppercase" }}>▸ Weekly Manual Entry</span>
            <button onClick={() => { if (editManual) ls.set("manual_v2", manual); setEditManual(e => !e); }}
              style={{ background: "none", border: `1px solid ${editManual ? "rgba(255,214,0,0.4)" : "#1a1a35"}`, color: editManual ? "#ffd600" : "#2a2a48", borderRadius: 5, padding: "4px 10px", fontSize: 9, cursor: "pointer", fontFamily: "'IBM Plex Mono',monospace" }}>
              {editManual ? "✓ Save" : "✎ Edit"}
            </button>
          </div>

          {editManual ? (
            <div style={{ padding: "0 16px 16px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 10 }}>
                {[["adLine","A-D Line","e.g. 1500"],["mcClellan","McClellan Osc.","e.g. 45"],["newHighs","52-wk Highs","e.g. 150"],["newLows","52-wk Lows","e.g. 40"],["aaiiBull","AAII Bulls %","e.g. 38"],["aaiiBear","AAII Bears %","e.g. 28"],["highLowLogic","Hi-Lo Logic","e.g. 2.5"],["pct200","% Above 200-DMA","e.g. 58"]].map(([k, lbl, ph]) => (
                  <div key={k}>
                    <div style={{ color: "#444470", fontSize: 9, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 4 }}>{lbl}</div>
                    <input type="number" placeholder={ph} value={manual[k] || ""} onChange={e => setM(k, e.target.value)} style={inp} />
                  </div>
                ))}
              </div>
              <div style={{ marginBottom: 10 }}>
                <div style={{ color: "#444470", fontSize: 9, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 4 }}>Put/Call Ratio (5-day avg)</div>
                <input type="number" placeholder="e.g. 0.85" value={manual.putCall || ""} onChange={e => setM("putCall", e.target.value)} style={inp} />
              </div>
              <div style={{ color: "#1a1a36", fontSize: 9, lineHeight: 1.8 }}>
                StockCharts: $NYAD (A-D) · $NYMO (McClellan) · $NYA200R (% above 200)<br />
                AAII.com every Thursday · Barchart for Highs/Lows · CBOE for Put/Call
              </div>
            </div>
          ) : (
            <div style={grid}>
              <Card id="ad"     display={manual.adLine || "—"}                                                status={statuses.ad}     sparkData={null} />
              <Card id="mc"     display={manual.mcClellan || "—"}                                             status={statuses.mc}     sparkData={null} />
              <Card id="nhvsnl" display={nh !== null && nl !== null ? `${nh} / ${nl}` : "—"}                  status={statuses.nhvsnl} sparkData={null} />
              <Card id="aaii"   display={mn("aaiiBull") !== null ? `${mn("aaiiBull")}% / ${mn("aaiiBear")}%` : "—"} status={statuses.aaii}   sparkData={null} />
              <Card id="hl"     display={manual.highLowLogic || "—"}                                          status={statuses.hl}     sparkData={null} />
              <Card id="p200"   display={manual.pct200 ? `${manual.pct200}%` : "—"}                          status={statuses.p200}   sparkData={null} />
              <Card id="pc"     display={manual.putCall || "—"}                                               status={statuses.pc}     sparkData={null} />
            </div>
          )}
        </div>
      </>}

      {/* ───── HISTORY TAB ───── */}
      {tab === "history" && (
        <div style={{ padding: 16 }}>
          <div style={{ color: "#f0f0f8", fontSize: 15, fontWeight: 700, marginBottom: 4 }}>Signal History</div>
          <div style={{ color: "#2a2a4a", fontSize: 10, marginBottom: 18 }}>Auto-logged when The Margin Score changes by 5+ points</div>
          {history.length === 0 ? (
            <div style={{ color: "#1e1e38", textAlign: "center", padding: "48px 0", fontSize: 12 }}>No history yet. The app logs automatically as you use it.</div>
          ) : history.map((h, i) => {
            const sc = STATUS[h.status] || STATUS.neutral;
            return (
              <div key={i} style={{ display: "flex", gap: 14, alignItems: "center", padding: "13px 0", borderBottom: "1px solid #0c0c1e" }}>
                <div style={{ width: 9, height: 9, borderRadius: "50%", background: sc.color, flexShrink: 0 }} />
                <div>
                  <div style={{ color: sc.color, fontSize: 14, fontWeight: 700 }}>{h.score}<span style={{ color: "#2a2a4a", fontSize: 11 }}>/100</span> &nbsp;— {(h.status || "").toUpperCase()}</div>
                  <div style={{ color: "#1e1e38", fontSize: 10, marginTop: 2 }}>{h.date}</div>
                </div>
              </div>
            );
          })}
          {history.length > 0 && (
            <button onClick={() => { setHistory([]); ls.set("signal_history", []); }} style={{ marginTop: 24, background: "none", border: "1px solid #1a1a35", color: "#2a2a48", borderRadius: 6, padding: "9px 18px", fontSize: 10, cursor: "pointer", fontFamily: "'IBM Plex Mono',monospace" }}>
              Clear History
            </button>
          )}
        </div>
      )}

      {/* ───── VALUATION TAB ───── */}
      {tab === "valuation" && (
        <div style={{ padding: 16 }}>
          <div style={{ color: "#f0f0f8", fontSize: 15, fontWeight: 700, marginBottom: 4 }}>Valuation</div>
          <div style={{ color: "#2a2a4a", fontSize: 10, marginBottom: 16 }}>Structural health — is the market expensive or cheap relative to history?</div>

          {/* Edit toggle */}
          <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 12 }}>
            <button onClick={() => { if (editVal) ls.set("valuation", valuation); setEditVal(e => !e); }}
              style={{ background: "none", border: `1px solid ${editVal ? "rgba(255,214,0,0.4)" : "#1a1a35"}`, color: editVal ? "#ffd600" : "#2a2a48", borderRadius: 5, padding: "5px 12px", fontSize: 9, cursor: "pointer", fontFamily: "'IBM Plex Mono',monospace" }}>
              {editVal ? "✓ Save" : "✎ Edit Manual Fields"}
            </button>
          </div>

          {/* Buffett Indicator — AUTO */}
          {(() => {
            const bv = buffett ? parseFloat(buffett) : null;
            const bc = bv === null ? "#3a3a5a" : bv > 160 ? "#ff3d3d" : bv > 120 ? "#ffd600" : "#00e87a";
            const bl = bv === null ? "NO DATA" : bv > 160 ? "OVERVALUED" : bv > 120 ? "STRETCHED" : "FAIR VALUE";
            return (
              <div style={{ background: "rgba(18,18,45,0.6)", border: `1px solid ${bv === null ? "#18183a" : bv > 160 ? "rgba(255,61,61,0.3)" : bv > 120 ? "rgba(255,214,0,0.3)" : "rgba(0,232,122,0.3)"}`, borderLeft: `3px solid ${bc}`, borderRadius: 10, padding: 14, marginBottom: 10 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div>
                    <div style={{ color: "#7070a8", fontSize: 9, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 4 }}>Buffett Indicator <span style={{ color: "#00e87a", fontSize: 8 }}>● LIVE</span></div>
                    <div style={{ color: "#eeeef8", fontSize: 26, fontWeight: 700, fontFamily: "'IBM Plex Mono',monospace" }}>{loading && !buffett ? "···" : buffett ? `${buffett}%` : "—"}</div>
                    {t10Val && <div style={{ color: "#3a3a6a", fontSize: 9, marginTop: 2 }}>10-yr Treasury: {t10Val.toFixed(2)}%</div>}
                  </div>
                  <div style={{ color: bc, fontSize: 9, fontWeight: 700, letterSpacing: "0.1em", marginTop: 4 }}>{bl}</div>
                </div>
                <div style={{ color: "#5050a0", fontSize: 10, lineHeight: 1.65, marginTop: 10 }}>Wilshire 5000 market cap ÷ U.S. GDP. Buffett's preferred big-picture metric. Pulled live from FRED. &lt;100% = undervalued · 100–160% = stretched · &gt;160% = overvalued.</div>
              </div>
            );
          })()}

          {/* Trailing P/E — MANUAL */}
          {(() => {
            const v = valuation.trailingPE ? parseFloat(valuation.trailingPE) : null;
            const c = v === null ? "#3a3a5a" : v > 25 ? "#ff3d3d" : v > 18 ? "#ffd600" : "#00e87a";
            const l = v === null ? "NO DATA" : v > 25 ? "STRETCHED" : v > 18 ? "ELEVATED" : "FAIR VALUE";
            return (
              <div style={{ background: "rgba(18,18,45,0.6)", border: `1px solid ${v === null ? "#18183a" : v > 25 ? "rgba(255,61,61,0.3)" : v > 18 ? "rgba(255,214,0,0.3)" : "rgba(0,232,122,0.3)"}`, borderLeft: `3px solid ${c}`, borderRadius: 10, padding: 14, marginBottom: 10 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div>
                    <div style={{ color: "#7070a8", fontSize: 9, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 4 }}>Trailing P/E (S&P 500) <span style={{ color: "#444470", fontSize: 8 }}>● MANUAL</span></div>
                    {editVal
                      ? <input type="number" step="0.1" placeholder="e.g. 24.5" value={valuation.trailingPE || ""} onChange={e => setV("trailingPE", e.target.value)} style={{ ...inp, fontSize: 20, padding: "6px 10px", width: 120 }} />
                      : <div style={{ color: "#eeeef8", fontSize: 26, fontWeight: 700, fontFamily: "'IBM Plex Mono',monospace" }}>{valuation.trailingPE || "—"}</div>
                    }
                  </div>
                  <div style={{ color: c, fontSize: 9, fontWeight: 700, letterSpacing: "0.1em", marginTop: 4 }}>{l}</div>
                </div>
                <div style={{ color: "#5050a0", fontSize: 10, lineHeight: 1.65, marginTop: 10 }}>What you pay per $1 of actual earnings over the past 12 months. Historical average ~16x. Source: multpl.com (updated monthly). &lt;18 = fair · 18–25 = elevated · &gt;25 = stretched.</div>
              </div>
            );
          })()}

          {/* Forward P/E — MANUAL */}
          {(() => {
            const v = valuation.forwardPE ? parseFloat(valuation.forwardPE) : null;
            const c = v === null ? "#3a3a5a" : v > 22 ? "#ff3d3d" : v > 17 ? "#ffd600" : "#00e87a";
            const l = v === null ? "NO DATA" : v > 22 ? "EXPENSIVE" : v > 17 ? "ELEVATED" : "FAIR VALUE";
            return (
              <div style={{ background: "rgba(18,18,45,0.6)", border: `1px solid ${v === null ? "#18183a" : v > 22 ? "rgba(255,61,61,0.3)" : v > 17 ? "rgba(255,214,0,0.3)" : "rgba(0,232,122,0.3)"}`, borderLeft: `3px solid ${c}`, borderRadius: 10, padding: 14, marginBottom: 10 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div>
                    <div style={{ color: "#7070a8", fontSize: 9, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 4 }}>Forward P/E (S&P 500) <span style={{ color: "#444470", fontSize: 8 }}>● MANUAL</span></div>
                    {editVal
                      ? <input type="number" step="0.1" placeholder="e.g. 20.0" value={valuation.forwardPE || ""} onChange={e => setV("forwardPE", e.target.value)} style={{ ...inp, fontSize: 20, padding: "6px 10px", width: 120 }} />
                      : <div style={{ color: "#eeeef8", fontSize: 26, fontWeight: 700, fontFamily: "'IBM Plex Mono',monospace" }}>{valuation.forwardPE || "—"}</div>
                    }
                  </div>
                  <div style={{ color: c, fontSize: 9, fontWeight: 700, letterSpacing: "0.1em", marginTop: 4 }}>{l}</div>
                </div>
                <div style={{ color: "#5050a0", fontSize: 10, lineHeight: 1.65, marginTop: 10 }}>What you pay per $1 of estimated next-12-month earnings. More forward-looking than trailing P/E but dependent on analyst estimates. Source: Yardeni Research (yardeni.com). &lt;17 = fair · 17–22 = elevated · &gt;22 = expensive.</div>
              </div>
            );
          })()}

          {/* Equity Risk Premium — AUTO (from forward P/E + FRED 10yr) */}
          {(() => {
            const c = STATUS[erpStatus].color;
            const l = STATUS[erpStatus].label;
            return (
              <div style={{ background: `${STATUS[erpStatus].bg}`, border: `1px solid ${STATUS[erpStatus].border}`, borderLeft: `3px solid ${c}`, borderRadius: 10, padding: 14, marginBottom: 10 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div>
                    <div style={{ color: "#7070a8", fontSize: 9, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 4 }}>
                      Equity Risk Premium <span style={{ color: "#00e87a", fontSize: 8 }}>● AUTO</span>
                    </div>
                    <div style={{ color: "#eeeef8", fontSize: 26, fontWeight: 700, fontFamily: "'IBM Plex Mono',monospace" }}>{erp ? `${erp}%` : (fwdPE && !t10Val) ? "···" : "Enter Fwd P/E"}</div>
                    {earningsYield && t10Val && (
                      <div style={{ color: "#3a3a6a", fontSize: 9, marginTop: 3 }}>
                        Earnings yield {earningsYield.toFixed(2)}% − 10-yr {t10Val.toFixed(2)}%
                      </div>
                    )}
                  </div>
                  <div style={{ color: c, fontSize: 9, fontWeight: 700, letterSpacing: "0.1em", marginTop: 4 }}>{l}</div>
                </div>
                <div style={{ color: "#5050a0", fontSize: 10, lineHeight: 1.65, marginTop: 10 }}>
                  Earnings yield (1 ÷ Forward P/E) minus the 10-year Treasury yield. Answers: are you being compensated enough to own stocks over bonds? Above 3% = stocks attractive. Below 1% = bonds competing hard. Auto-calculated once you enter Forward P/E above.
                </div>
                <div style={{ display: "flex", gap: 16, marginTop: 10, flexWrap: "wrap" }}>
                  {[["> 3%","Stocks attractive","#00e87a"],["1–3%","Neutral","#ffd600"],["< 1%","Bonds competitive","#ff3d3d"]].map(([range, lbl, col]) => (
                    <div key={range}>
                      <div style={{ color: col, fontSize: 10, fontWeight: 700 }}>{range}</div>
                      <div style={{ color: "#2a2a4a", fontSize: 9 }}>{lbl}</div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* S&P 500 Dividend Yield — MANUAL */}
          {(() => {
            const v = valuation.spDivYield ? parseFloat(valuation.spDivYield) : null;
            const c = v === null ? "#3a3a5a" : v >= 3 ? "#00e87a" : v >= 1.5 ? "#ffd600" : "#ff3d3d";
            const l = v === null ? "NO DATA" : v >= 3 ? "ATTRACTIVE" : v >= 1.5 ? "MODERATE" : "COMPRESSED";
            return (
              <div style={{ background: "rgba(18,18,45,0.6)", border: `1px solid ${v === null ? "#18183a" : v >= 3 ? "rgba(0,232,122,0.3)" : v >= 1.5 ? "rgba(255,214,0,0.3)" : "rgba(255,61,61,0.3)"}`, borderLeft: `3px solid ${c}`, borderRadius: 10, padding: 14, marginBottom: 10 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div>
                    <div style={{ color: "#7070a8", fontSize: 9, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 4 }}>S&P 500 Dividend Yield <span style={{ color: "#444470", fontSize: 8 }}>● MANUAL</span></div>
                    {editVal
                      ? <input type="number" step="0.01" placeholder="e.g. 1.35" value={valuation.spDivYield || ""} onChange={e => setV("spDivYield", e.target.value)} style={{ ...inp, fontSize: 20, padding: "6px 10px", width: 120 }} />
                      : <div style={{ color: "#eeeef8", fontSize: 26, fontWeight: 700, fontFamily: "'IBM Plex Mono',monospace" }}>{valuation.spDivYield ? `${valuation.spDivYield}%` : "—"}</div>
                    }
                  </div>
                  <div style={{ color: c, fontSize: 9, fontWeight: 700, letterSpacing: "0.1em", marginTop: 4 }}>{l}</div>
                </div>
                <div style={{ color: "#5050a0", fontSize: 10, lineHeight: 1.65, marginTop: 10 }}>What you get paid to hold the S&P 500 as an income stream. Historically above 4% signaled undervaluation. Today's compressed yield reflects buybacks replacing dividends. Compare to 10-yr Treasury ({t10Val ? `${t10Val.toFixed(2)}%` : "loading..."}) to see if bonds are out-yielding stocks. Source: multpl.com.</div>
              </div>
            );
          })()}

          <div style={{ background: "rgba(18,18,45,0.4)", border: "1px solid #0e0e22", borderRadius: 9, padding: 14 }}>
            <div style={{ color: "#5050a0", fontSize: 11, lineHeight: 1.75 }}>
              Valuation operates on a longer timeframe than breadth and sentiment. A market can stay expensive for years. Use these metrics to calibrate position sizing and conviction — not to time daily entries and exits.
            </div>
          </div>
        </div>
      )}

      {/* ───── EXPORT TAB ───── */}
      {tab === "export" && (
        <div style={{ padding: 16 }}>
          <div style={{ color: "#f0f0f8", fontSize: 15, fontWeight: 700, marginBottom: 4 }}>Export Snapshot</div>
          <div style={{ color: "#2a2a4a", fontSize: 10, marginBottom: 16 }}>One tap to copy a formatted summary for The Margin section of your newsletter</div>

          {/* Preview */}
          <div style={{ background: "#050510", border: "1px solid #141430", borderRadius: 10, padding: 16, marginBottom: 16 }}>
            <div style={{ color: "#00e87a", fontWeight: 700, fontSize: 13, marginBottom: 10, fontFamily: "'IBM Plex Mono',monospace" }}>
              THE MARGIN SCORE™: {score ?? "—"}/100
            </div>
            {[
              ["VIX",           f(vixVal, v => v.toFixed(1)),             statuses.vix],
              ["HY Spread",     f(hyVal, v => `${v.toFixed(2)}%`),        statuses.hy],
              ["IG Spread",     f(igVal, v => `${v.toFixed(2)}%`),        statuses.ig],
              ["Fear & Greed",  fgVal !== null ? `${fgVal}/100` : "—",    statuses.fg],
              ["S&P RSI",       f(rsiVal, v => v.toFixed(1)),             statuses.rsi],
              ["A-D Line",      manual.adLine || "—",                     statuses.ad],
              ["McClellan",     manual.mcClellan || "—",                  statuses.mc],
              ["% > 200-DMA",   manual.pct200 ? `${manual.pct200}%` : "—", statuses.p200],
              ["Buffett Ind.",  buffett ? `${buffett}%` : "—",            buffett ? (parseFloat(buffett) > 160 ? "red" : parseFloat(buffett) > 120 ? "yellow" : "green") : "neutral"],
            ].map(([lbl, val, st]) => (
              <div key={lbl} style={{ display: "flex", alignItems: "center", gap: 10, padding: "5px 0", borderBottom: "1px solid #0a0a1e" }}>
                <div style={{ width: 8, height: 8, borderRadius: "50%", background: STATUS[st]?.color || "#333", flexShrink: 0 }} />
                <span style={{ color: "#444470", fontSize: 11, minWidth: 130, fontFamily: "'IBM Plex Mono',monospace" }}>{lbl}</span>
                <span style={{ color: "#b0b0d8", fontSize: 12, fontFamily: "'IBM Plex Mono',monospace" }}>{val}</span>
              </div>
            ))}
          </div>

          <button onClick={doExport} style={{
            width: "100%", padding: 16, borderRadius: 9, fontSize: 13, fontWeight: 700, cursor: "pointer",
            fontFamily: "'IBM Plex Mono',monospace", letterSpacing: "0.05em", transition: "all 0.2s",
            background: copied ? "rgba(0,232,122,0.12)" : "rgba(0,232,122,0.06)",
            border: `1px solid ${copied ? "rgba(0,232,122,0.5)" : "rgba(0,232,122,0.2)"}`,
            color: "#00e87a",
          }}>
            {copied ? "✓  Copied to Clipboard" : "Copy Full Snapshot"}
          </button>

          <div style={{ marginTop: 16, background: "rgba(18,18,45,0.4)", border: "1px solid #0e0e22", borderRadius: 9, padding: 14 }}>
            <div style={{ color: "#8888b8", fontSize: 10, fontWeight: 700, letterSpacing: "0.1em", marginBottom: 10 }}>HOW TO USE IN YOUR NEWSLETTER</div>
            {["Paste the snapshot into The Margin section", "Add 2–3 sentences on what changed week-over-week", "Connect the score to your current options thesis (put spreads, etc.)", "Highlight the one indicator that is most actionable right now"].map((s, i) => (
              <div key={i} style={{ display: "flex", gap: 10, padding: "5px 0", color: "#444470", fontSize: 11, lineHeight: 1.5 }}>
                <span style={{ color: "#00e87a" }}>{i + 1}.</span> {s}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Bottom Nav */}
      <div style={{ position: "fixed", bottom: 0, left: "50%", transform: "translateX(-50%)", width: "100%", maxWidth: 600, background: "#060610", borderTop: "1px solid #0e0e22", display: "flex", zIndex: 100 }}>
        {[["main","Dashboard"],["history","History"],["valuation","Valuation"],["export","Export"]].map(([id, lbl]) => (
          <button key={id} onClick={() => setTab(id)} style={tabBtn(id)}>{lbl}</button>
        ))}
      </div>
    </div>
  );
}
