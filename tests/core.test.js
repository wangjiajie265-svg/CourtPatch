const { test } = require("node:test");
const assert = require("node:assert/strict");
const A = require("../web/core");
const names = (n) => Array.from({ length: n }, (_, k) => "P" + k);
function audit(plan, caseInfo) {
  const r = A.solve(plan, caseInfo);
  const { rounds, names } = plan;
  assert.ok(r.frontier.length >= 1);
  for (const [q, f] of r.frontier.entries()) {
    const counts = names.map(() => 0);
    let changed = 0;
    f.rows.forEach((row, t) => {
      const present = row.filter((k) => k !== -1);
      assert.equal(new Set(present).size, present.length);
      present.forEach((k) => counts[k]++);
      if (t < r.from) assert.deepEqual(row, rounds[t]);
      else {
        assert.equal(present.length, r.open.length * 4);
        row.forEach((k, i) => {
          if (r.open.includes(i >> 2)) {
            assert.ok(r.active.includes(k));
            if (k !== rounds[t][i]) changed++;
          } else assert.equal(k, -1);
        });
      }
    });
    assert.equal(changed, f.changes);
    assert.deepEqual(counts, f.counts);
    const values = r.active.map((k) => counts[k]);
    assert.equal(Math.max(...values) - Math.min(...values), f.gap);
    if (q > 0) {
      assert.ok(f.changes < r.frontier[q - 1].changes);
      assert.ok(f.gap > r.frontier[q - 1].gap);
    }
  }
  assert.equal(r.frontier.at(-1).changes, r.forced);
  return r;
}
// Independent enumeration of all choices of four players for each future
// round with one open court. A retained player can keep their precise seat.
function brute(plan, r) {
  const subsets = [];
  function choose(start, team) {
    if (team.length === 4) {
      subsets.push(team);
      return;
    }
    for (let i = start; i < r.active.length; i++) choose(i + 1, team.concat(r.active[i]));
  }
  choose(0, []);
  const cost = new Map(),
    cnt = plan.names.map((k) => 0);
  for (const row of plan.rounds.slice(0, r.from)) for (const k of row) cnt[k]++;
  function visit(t, edits) {
    if (t === plan.rounds.length) {
      const totals = r.active.map((k) => cnt[k]),
        d = Math.max(...totals) - Math.min(...totals);
      cost.set(d, Math.min(edits, cost.get(d) ?? Infinity));
      return;
    }
    const start = r.open[0] * 4,
      old = plan.rounds[t].slice(start, start + 4);
    for (const four of subsets) {
      for (const k of four) cnt[k]++;
      visit(t + 1, edits + four.filter((k) => !old.includes(k)).length);
      for (const k of four) cnt[k]--;
    }
  }
  visit(r.from, 0);
  let record = Infinity;
  return [...cost].sort((a, b) => a[0] - b[0]).filter(([d, n]) => n < record && (record = n) >= 0);
}
test("exhaustive single-court cross-checks including forced closures", () => {
  for (let seed = 0; seed < 15; seed++) {
    const p = A.create(names(8), 2, 5, seed);
    const r = audit(p, {
      from: 2,
      absent: [seed % 8, (seed + 1) % 8],
      closed: seed % 3 === 0 ? [] : [seed % 2],
    });
    assert.deepEqual(
      r.frontier.map((f) => [f.gap, f.changes]),
      brute(p, r),
    );
    const p2 = A.create(names(8), 1, 5, seed);
    const r2 = audit(p2, { from: 3, absent: [] });
    assert.deepEqual(
      r2.frontier.map((f) => [f.gap, f.changes]),
      brute(p2, r2),
    );
  }
});
test("sparse play with high bench count uses direct flow", () => {
  const p = A.create(names(10), 2, 7);
  const r = audit(p, { from: 5, closed: [1] });
  assert.deepEqual(
    r.frontier.map((f) => [f.gap, f.changes]),
    brute(p, r),
  );
});
test("sample has four non-dominated choices", () => {
  const r = audit(A.create(names(15), 3, 9, 18), { from: 3, absent: [0], closed: [2] });
  assert.deepEqual(
    r.frontier.map((f) => [f.gap, f.changes]),
    [
      [1, 8],
      [2, 5],
      [3, 4],
      [4, 3],
    ],
  );
});
test("no changes needed for a balanced plan", () => {
  for (let n = 4; n <= 24; n++) {
    const p = A.create(names(n), Math.min(5, Math.floor(n / 4)), 16);
    const r = audit(p, { from: 0 });
    assert.equal(r.frontier.length, 1);
    assert.deepEqual(r.frontier[0].rows, p.rounds);
  }
});
test("unbalanced imported schedule can be corrected, with a choice to keep it intact", () => {
  const p = A.parse(names(6), "P0,P1,P2,P3\nP1\tP0\tP3\tP2\nP0,P1,P2,P3");
  const r = audit(p, { from: 1 });
  assert.deepEqual(
    r.frontier.map((f) => [f.gap, f.changes]),
    brute(p, r),
  );
});
test("input boundaries and validation", () => {
  assert.throws(() => A.create(names(7), 2, 3));
  assert.throws(() => A.create(names(10), 1, 0));
  assert.throws(() => A.parse(names(5), "P0,P0,P1,P2"));
  assert.throws(() => A.parse(names(5), "P0,P1,P2,P8"));
  assert.throws(() => A.solve(A.create(names(4), 1, 8), { from: 4, absent: [0] }));
});
