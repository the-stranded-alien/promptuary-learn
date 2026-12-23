// Every chart of the course. draw() gets the slider values and returns the picture and one sentence that says what it shows.
// All numbers are calculated here, from the rule the lesson explains. Where a curve is only a sketch, the sentence says so.
const css = (name) => (typeof document === "undefined" ? "#000" : getComputedStyle(document.documentElement).getPropertyValue(name).trim());
const V = () => css("--pr-violet"), C = () => css("--pr-coral"), A = () => css("--pr-amber"), T = () => css("--pr-teal"), INK = () => css("--text-1");
const n = (v, digits = 0) => (+v.toFixed(digits) || 0).toLocaleString("en-GB", { maximumFractionDigits: digits });
const range = (from, to, count = 121) => Array.from({ length: count }, (_, i) => from + ((to - from) * i) / (count - 1)), curve = (f, from, to, count) => range(from, to, count).map((x) => [x, f(x)]);
const time = (ns) => (ns < 1e3 ? `${n(ns, 1)} ns` : ns < 1e6 ? `${n(ns / 1e3, 1)} µs` : ns < 1e9 ? `${n(ns / 1e6, 1)} ms` : ns < 6e10 ? `${n(ns / 1e9, 1)} s` : ns < 3.6e12 ? `${n(ns / 6e10)} minutes` : ns < 8.64e13 ? `${n(ns / 3.6e12)} hours` : ns < 3.15e16 ? `${n(ns / 8.64e13)} days` : `${big(ns / 3.15e16)} years`);
const big = (v) => (v < 1e6 ? n(v) : v < 1e9 ? `${n(v / 1e6, 1)} million` : v < 1e12 ? `${n(v / 1e9, 1)} billion` : v < 1e15 ? `${n(v / 1e12, 1)} trillion` : `10^${Math.floor(Math.log10(v))}`);
const pc = (v, digits = 0) => `${n(v * 100, digits)}%`;
/** Random numbers that are the same on every visit. */
const dice = (seed) => { let a = seed; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

const ln = (name, data, color, more = {}) => ({ name, type: "line", data, showSymbol: false, itemStyle: { color }, ...more, lineStyle: { width: 3, color, ...more.lineStyle } });
const dot = (name, data, color) => ({ name, type: "scatter", data, symbolSize: 14, itemStyle: { color, borderColor: css("--ink-line"), borderWidth: 1.5 } });
/** Two number axes. x and y are [name, min, max]. */
const plot = (series, x = [], y = [], more = {}) => ({
  legend: { show: series.length > 1, top: 0, data: series.map((s) => s.name) }, tooltip: { trigger: "item", formatter: (p) => `${p.seriesName}<br>${p.value.slice(0, 2).map((v) => n(v, 2)).join(" · ")}` },
  grid: { left: 12, right: 24, top: series.length > 1 ? 56 : 34, bottom: 32, containLabel: true },
  xAxis: { type: "value", name: x[0], nameLocation: "middle", nameGap: 28, min: x[1], max: x[2], splitLine: { show: false }, ...more.xAxis },
  yAxis: { type: "value", name: y[0], nameLocation: "end", nameTextStyle: { align: "left" }, min: y[1], max: y[2], ...more.yAxis }, series,
});
/** Lying bars: rows of [name, value, colour]. With log, the axis jumps by tens. */
const bars = (rows, show = (v) => n(v, 2), { max, log, min = 1 } = {}) => ({
  grid: { left: 8, right: 86, top: 8, bottom: 8, containLabel: true }, xAxis: { type: log ? "log" : "value", min: log ? min : 0, max, axisLabel: { formatter: show, hideOverlap: true } }, tooltip: { trigger: "item", valueFormatter: show },
  yAxis: { type: "category", inverse: true, data: rows.map((r) => r[0]), axisLabel: { width: 130, overflow: "break", color: INK() } },
  series: [{ type: "bar", barMaxWidth: 28, data: rows.map(([, value, color]) => ({ value, itemStyle: { color, borderColor: css("--ink-line"), borderWidth: 1.5 } })), label: { show: true, position: "right", formatter: (p) => show(p.value), color: INK() } }],
});

export const CHARTS = {
  amdahl: {
    height: 300, sliders: [["p", "Part that can be divided, in %", 50, 99, 90], ["m", "Machines or cores", 1, 256, 16]],
    draw({ p, m }) { const f = (k) => 1 / (1 - p / 100 + p / 100 / k); return { option: plot([ln("Speed-up", curve(f, 1, 256), V()), dot("Yours", [[m, f(m)]], A())], ["Machines", 1, 256], ["Times faster", 0]), says: `With ${m} machines it gets ${n(f(m), 1)} times as fast. Even with endlessly many, never more than ${n(1 / (1 - p / 100), 1)} times: the ${100 - p}% that can't be divided set the limit.` }; },
  },
  availability: {
    height: 260, sliders: [["a", "Availability of one part, in %", 95, 99.9, 99.5, 0.1], ["k", "How many parts", 1, 10, 4]],
    draw({ a, k }) { const one = a / 100, row = one ** k, side = 1 - (1 - one) ** k, down = (x) => (1 - x) * 8760; const say = (h) => (h >= 1 ? `${n(h, 1)} hours` : h * 60 >= 1 ? `${n(h * 60, 1)} minutes` : `${n(h * 3600, 2)} seconds`); return { option: bars([["One part", down(one), V()], [`All ${k} needed`, down(row), C()], [`One of ${k} is enough`, down(side), T()]], say), says: `Hours down per year. If all ${k} are needed, the whole reaches ${pc(row, 2)}: down for ${say(down(row))} a year. If one of them is enough and they fail independently, down for ${say(down(side))}.` }; },
  },
  bloom: {
    height: 300, sliders: [["bits", "Bits per entry", 2, 20, 10], ["k", "Hash functions", 1, 14, 7]],
    draw({ bits, k }) { const f = (b) => (1 - Math.exp(-k / b)) ** k * 100, best = Math.max(1, Math.round(bits * Math.LN2)); return { option: plot([ln("False alarms", curve(f, 2, 20), V()), dot("Yours", [[bits, f(bits)]], A())], ["Bits per entry", 2, 20], ["% false alarms", 0, 100]), says: `${bits} bits per entry and ${k} hash functions: ${n(f(bits), 2)}% false alarms. For ${bits} bits, ${best} would be best. A million entries need ${n((bits * 1e6) / 8 / 1024)} KB.` }; },
  },
  bucket: {
    height: 300, sliders: [["size", "Size of the bucket", 5, 60, 20, 5], ["rate", "Refill per second", 1, 10, 5]],
    draw({ size, rate }) {
      let tokens = size, through = 0, asked = 0; const want = [], got = [];
      for (let s = 0; s < 20; s++) { const w = s >= 5 && s < 10 ? 20 : 3; if (s) tokens = Math.min(size, tokens + rate); const g = Math.min(w, Math.floor(tokens)); tokens -= g; want.push([s, w]); got.push([s, g]); asked += w; through += g; }
      return { option: plot([ln("Asked for", want, C(), { step: "end" }), ln("Let through", got, T(), { step: "end" })], ["Seconds", 0, 19], ["Requests per second", 0, 22]), says: `At second 5, a burst of 20 per second begins. A bucket for ${size} lets ${got[5][1]} through at once. After that, only the ${rate} per second that are refilled. ${through} of ${asked} got through.` };
    },
  },
  cache: {
    height: 280, sliders: [["h", "Hit rate, in %", 0, 99.9, 90, 0.1], ["db", "Database, in ms", 5, 100, 20]],
    draw({ h, db }) { const f = (x) => 1 + (1 - x / 100) * db; return { option: plot([ln("Average time", curve(f, 0, 100), V()), dot("Yours", [[h, f(h)]], A())], ["Hit rate in %", 0, 100], ["ms", 0]), says: `With ${n(h, 1)}% hits, an answer takes ${n(f(h), 1)} ms on average. Of 10,000 requests, ${n(10000 * (1 - h / 100))} reach the database. If the cache is suddenly empty, it's 10,000: ${n(1 / (1 - h / 100), 1)} times as many.` }; },
  },
  cascade: {
    height: 300, sliders: [["cap", "What the system can handle", 200, 1000, 500, 50], ["retry", "Attempts per request", 1, 4, 3]],
    draw({ cap, retry }) {
      const f = (x) => { let load = x; for (let i = 0; i < 60; i++) { const fail = Math.max(0, 1 - cap / load); let l = 0; for (let r = 0; r < retry; r++) l += x * fail ** r; load = l; } return Math.min(x, load <= cap ? x : Math.max(cap * (cap / load), 0)); };
      const at = f(cap * 1.3); return { option: plot([ln("Useful answers", curve(f, 1, 1500), V()), ln("With refusing early", curve((x) => Math.min(x, cap), 1, 1500), T(), { lineStyle: { type: "dashed" } })], ["Requests per second", 0, 1500], ["Answers per second", 0]), says: `A sketch, with ${retry} ${retry === 1 ? "attempt" : "attempts"} per request. Up to ${cap} per second, all is well. At ${n(cap * 1.3)}, only ${n(at)} useful answers come out, because part of the work goes into requests that nobody is waiting for any more. If you refuse the surplus at once, ${cap} remain.` };
    },
  },
  growth: {
    height: 300, sliders: [["e", "Size of the input: 10 to the power of", 1, 7, 3]],
    draw({ e }) { const s = 10 ** e, l = Math.log2(s), rows = [["log n", l, T()], ["n", s, V()], ["n log n", s * l, A()], ["n²", s * s, C()]]; return { option: bars(rows, big, { log: true, max: 1e15 }), says: `For n = ${n(s)}: log n is ${n(l, 1)} steps and n² is ${big(s * s)}. At a billion steps per second, n log n takes ${time(s * l)}, and n² takes ${time(s * s)}. The axis jumps by tens.` }; },
  },
  index: {
    height: 220, sliders: [["e", "Rows in the table: 10 to the power of", 3, 9, 6], ["hit", "Rows you want", 1, 1000, 10]],
    draw({ e, hit }) { const rows = 10 ** e, want = Math.min(hit, rows), scan = Math.ceil(rows / 80), levels = Math.max(1, Math.ceil(Math.log(rows) / Math.log(300))), idx = levels + want; return { option: bars([["Without an index", scan, C()], ["With an index", idx, T()]], big, { log: true, max: 1e8 }), says: `Pages read, for ${big(rows)} rows of 100 bytes: ${big(scan)} without an index. With one, ${levels} levels of the tree and at most ${n(want)} pages with rows: ${n(idx)}. The axis jumps by tens.` }; },
  },
  "js-cost": {
    height: 260, sliders: [["kb", "JavaScript, compressed, in KB", 50, 1500, 400, 50]],
    draw({ kb }) { const rows = [["Laptop, cable", 50, 0.9], ["Good phone, 5G", 20, 1.6], ["Cheap phone, 4G", 6, 6]].map(([name, mbit, ms]) => [name, (kb * 8) / mbit / 1000 + (kb * ms) / 1000]); return { option: bars([[...rows[0], T()], [...rows[1], V()], [...rows[2], C()]], (v) => `${n(v, 1)} s`), says: `A sketch with rounded assumptions for the network and the processor: ${kb} KB take ${n(rows[0][1], 1)} s to load, read and run on a laptop, and ${n(rows[2][1], 1)} s on a cheap phone. Most of it isn't the network but the processor.` }; },
  },
  "latency-map": {
    height: 400, sliders: [["times", "How often, one after another", 1, 1000, 1]],
    draw({ times }) { const rows = [["Processor cache", 1, T()], ["Main memory", 100, T()], ["SSD, one read", 1e5, V()], ["Same data centre", 5e5, V()], ["Another zone", 1.5e6, A()], ["Hard disk, one seek", 5e6, A()], ["Europe to America", 9e7, C()], ["Europe to Australia", 2.7e8, C()]].map(([a, b, c]) => [a, b * times, c]); return { option: bars(rows, time, { log: true, max: 1e12 }), says: `Rounded values, and the axis jumps by tens. ${times === 1 ? "Once" : `${n(times)} times in a row`}: main memory ${time(100 * times)}, within the data centre ${time(5e5 * times)}, to America and back ${time(9e7 * times)}.` }; },
  },
  "littles-law": {
    height: 300, sliders: [["wip", "Things in progress", 1, 40, 12], ["rate", "Finished per week", 1, 10, 4]],
    draw({ wip, rate }) { const f = (x) => x / rate; return { option: plot([ln("Time until finished", curve(f, 0, 40), V()), dot("Yours", [[wip, f(wip)]], A())], ["Things in progress", 0, 40], ["Weeks", 0]), says: `${wip} in progress and ${rate} finished per week: a new one takes ${n(f(wip), 1)} weeks on average. With half as many in progress, ${n(f(wip) / 2, 1)}.` }; },
  },
  percentiles: {
    height: 300, sliders: [["slow", "Share of slow requests, in %", 0, 20, 3], ["k", "Requests per page", 1, 100, 40]],
    draw({ slow, k }) {
      const r = dice(4), all = Array.from({ length: 4000 }, (_, i) => (i < (4000 * slow) / 100 ? 1500 + r() * 1500 : 60 + (r() + r() + r()) * 27)).sort((a, b) => a - b), q = (p) => all[Math.min(3999, Math.floor(p * 4000))], mean = all.reduce((a, b) => a + b, 0) / 4000;
      return { option: bars([["Average", mean, A()], ["p50, the middle", q(0.5), T()], ["p95", q(0.95), V()], ["p99", q(0.99), C()]], (v) => `${n(v)} ms`, { max: 3200 }), says: `The middle is ${n(q(0.5))} ms, the average ${n(mean)} ms, and p99 ${n(q(0.99))} ms. A page with ${k} such requests meets at least one slow one in ${n((1 - (1 - slow / 100) ** k) * 100)}% of cases.` };
    },
  },
  queue: {
    height: 300, sliders: [["load", "Load, in %", 5, 99, 70], ["work", "Work per request, in ms", 5, 100, 20, 5]],
    draw({ load, work }) { const f = (x) => work / (1 - x / 100); return { option: plot([ln("Time in the system", curve(f, 0, 99, 300), V()), dot("Yours", [[load, f(load)]], A())], ["Load in %", 0, 100], ["ms", 0, work * 25]), says: `For one server and random arrivals: at ${load}% load, a request takes ${n(f(load))} ms, of which ${n(f(load) - work)} ms are waiting. At 90% it would be ${n(f(90))} ms.` }; },
  },
  quorum: {
    height: 220, sliders: [["nn", "Copies", 1, 9, 3], ["w", "Confirmations for a write", 1, 9, 2], ["r", "Copies asked by a read", 1, 9, 2]],
    draw({ nn, w, r }) { const W = Math.min(w, nn), R = Math.min(r, nn), over = W + R - nn, capped = w > nn || r > nn ? ` (More than ${nn} isn't possible, so W = ${W} and R = ${R}.)` : ""; return { option: bars([["May fail for writing", nn - W, V()], ["May fail for reading", nn - R, T()], ["Sure to overlap", Math.max(0, over), over > 0 ? A() : C()]], (v) => n(v), { max: 9 }), says: `W + R = ${W + R}, copies = ${nn}. ${over > 0 ? `At least ${over} ${over === 1 ? "copy is" : "copies are"} in both groups, so a read meets the newest confirmed value.` : "The groups may miss each other, so a read can return an old value."} Writing survives ${nn - W} ${nn - W === 1 ? "failure" : "failures"}, reading ${nn - R}.${capped}` }; },
  },
};
