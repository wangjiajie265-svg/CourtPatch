"use strict";
const CourtPatch = (() => {
  const ids = (n) => Array.from({ length: n }, (_, i) => i);
  function validate(plan) {
    const { names, rounds } = plan;
    if (
      !Array.isArray(names) ||
      names.length < 4 ||
      names.length > 24 ||
      names.some(
        (x) =>
          typeof x !== "string" ||
          !x.trim() ||
          x !== x.trim() ||
          x.length > 18 ||
          /[,，;；\x00-\x1f]/.test(x),
      ) ||
      new Set(names).size !== names.length
    )
      throw Error("请用 4 至 24 个不同的昵称，每个最多 18 个字符。");
    if (!Array.isArray(rounds) || !rounds.length || rounds.length > 16) throw Error("请设定 1 至 16 轮。");
    for (const [i, row] of rounds.entries()) {
      if (
        !Array.isArray(row) ||
        !row.length ||
        row.length > 20 ||
        row.length % 4 ||
        row.length !== rounds[0].length ||
        new Set(row).size !== row.length ||
        row.some((k) => !Number.isInteger(k) || k < 0 || k >= names.length)
      )
        throw Error(
          "第 " + (i + 1) + " 轮有重复球员、未知昵称或场上人数不正确。每场 4 人，每轮场地数相同。",
        );
    }
  }
  // Improve only the new seats. No move of a surviving original seat.
  function arrange(row, holes, replacements, history) {
    const used = ids(24).map(() => new Int16Array(24)),
      met = ids(24).map(() => new Int16Array(24));
    function update(hist) {
      hist.forEach((a, i) => {
        if (a < 0) return;
        for (let j = i - (i % 4); j < i - (i % 4) + 4; j++)
          if (j !== i) {
            (j === (i ^ 1) ? used : met)[a][hist[j]]++;
          }
      });
    }
    for (const h of history) update(h);
    const score = () => {
      let d = 0;
      for (let i = 0; i < row.length; i += 4)
        if (row[i] >= 0) {
          for (let j = i; j < i + 4; j++)
            for (let k = j + 1; k < i + 4; k++) {
              const a = row[j],
                b = row[k];
              d += k === (j ^ 1) ? 5 * used[a][b] : met[a][b];
            }
        }
      return d;
    };
    holes.forEach((i, k) => {
      row[i] = replacements[k];
    });
    if (holes.length < 2) return;
    const swap = (a, b) => {
      const t = row[a];
      row[a] = row[b];
      row[b] = t;
    };
    let best = score();
    for (let sweep = 0; sweep < 4 && best; sweep++) {
      let improved = false;
      for (const a of holes)
        for (const b of holes)
          if (a < b) {
            swap(a, b);
            const s = score();
            if (s < best) {
              best = s;
              improved = true;
            } else swap(a, b);
          }
      if (!improved) break;
    }
  }
  function create(names, courts, roundCount, seed = 42) {
    if (!Number.isInteger(courts) || courts < 1 || courts > 5 || courts * 4 > names.length)
      throw Error("每片场地需要 4 人，最多 5 片。");
    if (!Number.isInteger(roundCount) || roundCount < 1 || roundCount > 16)
      throw Error("轮数应为 1 至 16 的整数。");
    const rounds = [],
      size = 4 * courts;
    for (let r = 0; r < roundCount; r++) {
      const row = ids(size).map((k) => (size * r + k) % names.length);
      for (let k = size - 1; k > 0; k--) {
        seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
        const j = seed % (k + 1);
        [row[k], row[j]] = [row[j], row[k]];
      }
      arrange(row, ids(size), row.slice(), rounds);
      rounds.push(row);
    }
    const plan = { names: names.slice(), rounds };
    validate(plan);
    return plan;
  }
  function parse(names, source) {
    const rows = source
      .trim()
      .split(/\r?\n/)
      .map((s) =>
        s
          .trim()
          .split(/[\t,，;；]/)
          .map((n) => names.indexOf(n.trim())),
      );
    const plan = { names: names.slice(), rounds: rows };
    validate(plan);
    return plan;
  }
  function graph(n) {
    const g = ids(n).map(() => []);
    function edge(u, v, cap, cost) {
      const a = { v, cap, cost },
        b = { v: u, cap: 0, cost: -cost };
      a.rev = b;
      b.rev = a;
      g[u].push(a);
      g[v].push(b);
      return a;
    }
    function push(from, to) {
      let flow = 0;
      for (;;) {
        const dist = Array(n).fill(Infinity),
          prev = Array(n),
          queue = [from],
          queued = new Uint8Array(n);
        dist[from] = 0;
        // Shortest residual augmenting path, including negative reverse costs.
        for (let h = 0; h < queue.length; h++) {
          const u = queue[h];
          queued[u] = 0;
          for (const e of g[u])
            if (e.cap && dist[e.v] > dist[u] + e.cost) {
              dist[e.v] = dist[u] + e.cost;
              prev[e.v] = e;
              if (!queued[e.v]) {
                queued[e.v] = 1;
                queue.push(e.v);
              }
            }
        }
        if (!prev[to]) return flow;
        for (let v = to; v !== from; v = prev[v].rev.v) {
          prev[v].cap--;
          prev[v].rev.cap++;
        }
        flow++;
      }
    }
    return { edge, push };
  }
  function solve(plan, { from, absent = [], closed = [] }) {
    validate(plan);
    const { names, rounds } = plan,
      players = ids(names.length),
      courts = ids(rounds[0].length / 4);
    const known = (set, domain) =>
      Array.isArray(set) && new Set(set).size === set.length && set.every((k) => domain.includes(k));
    if (
      !Number.isInteger(from) ||
      from < 0 ||
      from >= rounds.length ||
      !known(absent, players) ||
      !known(closed, courts)
    )
      throw Error("轮次、离场名单或场地编号有误。");
    const active = players.filter((k) => !absent.includes(k)),
      n = active.length;
    const available = courts.filter((k) => !closed.includes(k)),
      open = available.slice(0, Math.floor(n / 4));
    if (!open.length) throw Error("至少保留一片场地和 4 名球员。");
    const auto = available.slice(open.length),
      m = rounds.length - from,
      size = 4 * open.length;
    const prior = players.map((k) => rounds.slice(0, from).filter((row) => row.includes(k)).length);
    const total = active.reduce((sum, k) => sum + prior[k], 0) + m * size;
    const original = rounds
      .slice(from)
      .map((row) => row.filter((k, i) => open.includes(i >> 2) && active.includes(k)));
    const forced = original.reduce((sum, kept) => sum + size - kept.length, 0);
    const inverse = size > n - size,
      units = inverse ? n - size : size;
    function window(lo, hi) {
      const bottom = active.map((k) => Math.max(0, lo - prior[k]));
      const top = active.map((k) => Math.min(m, hi - prior[k]));
      const sum = (a) => a.reduce((x, y) => x + y, 0);
      if (bottom.some((x, i) => x > top[i]) || sum(bottom) > size * m || sum(top) < size * m) return null;
      const src = n + m,
        dst = src + 1,
        net = graph(dst + 1),
        required = [];
      const links = active.map((k, i) => {
        const min = inverse ? m - top[i] : bottom[i],
          max = inverse ? m - bottom[i] : top[i];
        required.push(net.edge(src, i, min, 0));
        net.edge(src, i, max - min, units * m + 1);
        return original.map((row, r) => net.edge(i, n + r, 1, row.includes(k) === inverse ? 1 : 0));
      });
      for (let r = 0; r < m; r++) net.edge(n + r, dst, units, 0);
      if (net.push(src, dst) !== units * m || required.some((e) => e.cap)) return null;
      const play = original.map((row, t) => active.filter((k, i) => (links[i][t].cap === 0) !== inverse));
      const changes = play.reduce(
        (sum, row, t) => sum + row.filter((k) => !original[t].includes(k)).length,
        0,
      );
      return { play, changes };
    }
    function materialize(solution) {
      const rows = rounds.slice(0, from).map((row) => row.slice()),
        counts = prior.slice(),
        edits = [];
      for (const [t, play] of solution.play.entries()) {
        const old = rounds[t + from],
          row = old.map((k, i) => (open.includes(i >> 2) && play.includes(k) ? k : -1));
        const holes = ids(row.length).filter((i) => open.includes(i >> 2) && row[i] === -1);
        arrange(
          row,
          holes,
          play.filter((k) => !row.includes(k)),
          rows,
        );
        holes.forEach((i) => edits.push({ r: t + from, i, was: old[i], now: row[i] }));
        for (const k of play) counts[k]++;
        rows.push(row);
      }
      const values = active.map((k) => counts[k]);
      return {
        rows,
        counts,
        changes: edits.length,
        edits,
        min: Math.min(...values),
        max: Math.max(...values),
        gap: Math.max(...values) - Math.min(...values),
      };
    }
    const frontier = [];
    // Every schedule of spread d has an interval [low,low+d] containing the mean.
    for (let d = 0; d <= rounds.length; d++) {
      let best = null;
      for (let low = Math.max(0, Math.ceil(total / n) - d); low <= Math.floor(total / n); low++) {
        const option = window(low, low + d);
        if (option && (!best || option.changes < best.changes)) best = option;
        if (best?.changes === forced) break;
      }
      if (best && (!frontier.length || best.changes < frontier.at(-1).changes))
        frontier.push(materialize(best));
      if (best?.changes === forced) break;
    }
    return { from, absent, closed, active, open, auto, forced, prior, frontier };
  }
  return { validate, create, parse, solve };
})();
if (typeof module !== "undefined") module.exports = CourtPatch;
