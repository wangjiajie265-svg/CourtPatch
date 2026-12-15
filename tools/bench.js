// Compare to a round-by-round policy which also preserves incumbent seats on ties.
// The original balanced prefix implies greedy always achieves the minimum spread.
const A = require("../web/core");
const ids = (n) => Array.from({ length: n }, (_, i) => i);
function greedy(r, p) {
  const counts = r.prior.slice();
  let edits = 0;
  const k = r.open.length * 4;
  for (const row of p.rounds.slice(r.from)) {
    const old = row.filter((x, i) => r.open.includes(i >> 2));
    const lineup = r.active
      .slice()
      .sort((a, b) => counts[a] - counts[b] || Number(old.includes(b)) - Number(old.includes(a)) || a - b)
      .slice(0, k);
    for (const a of lineup) {
      counts[a]++;
      if (!old.includes(a)) edits++;
    }
  }
  const games = r.active.map((a) => counts[a]);
  return { gap: Math.max(...games) - Math.min(...games), edits };
}
console.log("players,courts,closed,scenarios,greedy_edits,optimal_edits,strict_improvements");
for (const [n, c] of [
  [10, 2],
  [15, 3],
  [19, 4],
  [24, 5],
])
  for (const close of [0, 1]) {
    let patches = 0,
      base = 0,
      wins = 0;
    for (let seed = 1; seed <= 100; seed++) {
      const p = A.create(
        ids(n).map((i) => "p" + i),
        c,
        10,
        seed,
      );
      const r = A.solve(p, {
        from: 1 + (seed % 7),
        absent: [(seed * 13) % n],
        closed: close ? [seed % c] : [],
      });
      const a = greedy(r, p),
        b = r.frontier[0];
      if (a.gap !== b.gap || b.changes > a.edits) throw Error("invalid comparison");
      base += a.edits;
      patches += b.changes;
      if (a.edits > b.changes) wins++;
    }
    console.log([n, c, close, 100, base, patches, wins].join(","));
  }
