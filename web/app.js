"use strict";
const A = CourtPatch,
  $ = (id) => document.getElementById(id);
let plan,
  state,
  solution,
  choice = 0,
  current,
  showOld = false,
  timer;
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const seq = (n) => Array.from({ length: n }, (_, i) => i),
  num = (i) => String(i + 1).padStart(2, "0");
const chosen = () => solution.frontier[choice],
  name = (k) => esc(plan.names[k]);
const courts = () => seq(plan.rounds[0].length / 4);
function notify(s) {
  $("toast").textContent = s;
  $("toast").hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => ($("toast").hidden = true), 3500);
}
function sample() {
  const names = "阿川 小满 飞扬 一鸣 林溪 阿霖 千夏 木木 大海 阿哲 清禾 知远 夏至 北辰 小柚".split(" ");
  install(A.create(names, 3, 9, 18), { from: 3, absent: [0], closed: [2] });
}
function install(p, s, index = 0) {
  const next = A.solve(p, s);
  plan = p;
  state = { from: s.from, absent: s.absent, closed: s.closed };
  solution = next;
  choice = Number.isInteger(index) && next.frontier[index] ? index : 0;
  current = s.from;
  showOld = false;
  $("original").checked = false;
  $("summary").textContent =
    p.names.length + " 位球员　/　" + courts().length + " 片场地　/　" + p.rounds.length + " 轮";
  $("from").innerHTML = p.rounds
    .map((_, i) => '<option value="' + i + '">第 ' + (i + 1) + " 轮</option>")
    .join("");
  $("from").value = s.from;
  const chip = (key, k, label) =>
    "<button data-" +
    key +
    '="' +
    k +
    '" title="' +
    label +
    '" aria-pressed="' +
    !s[key].includes(k) +
    '" class="' +
    (s[key].includes(k) ? "out" : "") +
    '">' +
    label +
    "</button>";
  $("courts").innerHTML = courts()
    .map((k) => chip("closed", k, k + 1 + " 号" + (next.auto.includes(k) ? " 停" : "")))
    .join("");
  $("roster").innerHTML = p.names.map((_, k) => chip("absent", k, name(k))).join("");
  $("people").textContent = next.active.length + " / " + p.names.length;
  $("courtCount").textContent = next.open.length + " / " + courts().length;
  $("note").textContent = next.auto.length
    ? "人数不足，自动停用 " + next.auto.map((k) => k + 1).join("、") + " 号场。"
    : "点昵称设为离场，点场地设为停用。再次点击可恢复。";
  $("lock").textContent = s.from ? "已锁定前 " + s.from + " 轮" : "从首轮开始调整";
  render();
}
function render() {
  const f = chosen(),
    { from, forced, frontier, open } = solution;
  $("choices").innerHTML = frontier
    .map(
      (q, i) =>
        '<button data-choice="' +
        i +
        '" aria-pressed="' +
        (i === choice) +
        '" class="' +
        (i === choice ? "on" : "") +
        '"><strong>' +
        q.changes +
        "</strong> 个换位<span>场次差 " +
        q.gap +
        " 轮</span></button>",
    )
    .join("");
  const loss = 4 * (courts().length - open.length) * (plan.rounds.length - from);
  $("trade").innerHTML =
    "留场球员每人打 <b>" +
    (f.min === f.max ? f.min : f.min + "–" + f.max) +
    " 轮</b>。" +
    (f.changes === forced ? "已达到最少换位。" : "比最少换位方案多改 " + (f.changes - forced) + " 处。") +
    (loss ? "另取消 " + loss + " 个场上位置。" : "");
  stage();
  matrix();
}
function stage() {
  const { active, from, open } = solution,
    f = chosen(),
    past = current < from;
  const old = plan.rounds[current],
    row = showOld ? old : f.rows[current],
    available = past || showOld ? courts() : open;
  $("timeline").innerHTML = plan.rounds
    .map(
      (_, i) =>
        '<button aria-label="第 ' +
        (i + 1) +
        ' 轮" data-t="' +
        i +
        '" class="' +
        (i === current ? "on " : "") +
        (i < from ? "locked" : f.edits.some((e) => e.r === i) ? "changed" : "") +
        '">' +
        num(i) +
        "</button>",
    )
    .join("");
  const lane = $("timeline"),
    key = lane.children[current];
  if (
    key.offsetLeft < lane.scrollLeft ||
    key.offsetLeft + key.offsetWidth > lane.scrollLeft + lane.offsetWidth
  )
    lane.scrollLeft = key.offsetLeft - lane.offsetWidth / 2;
  $("stage").innerHTML = available
    .map((c) => {
      const edits = [];
      const seats = row
        .slice(c * 4, c * 4 + 4)
        .map((k, j) => {
          const prev = old[c * 4 + j],
            inbound = k !== prev;
          if (inbound) edits.push(name(prev) + " → " + name(k));
          return (
            '<div class="seat ' +
            (j >= 2 ? "right " : "") +
            (j % 2 ? "low " : "") +
            (inbound ? "in" : "") +
            '" title="' +
            name(k) +
            '"><b>' +
            num(k) +
            "</b><span>" +
            name(k) +
            "</span></div>"
          );
        })
        .join("");
      return (
        '<div class="court"><div class="pitch"><svg viewBox="0 0 416 200" aria-hidden="true"><path d="M12 12H404V188H12Z M12 28H404 M12 172H404 M36 12V188 M380 12V188 M150 12V188 M266 12V188 M12 100H150 M266 100H404" stroke="#b4d4ff" stroke-width="1.6" opacity=".73" fill="none"/><path d="M208 3V197" stroke="white" stroke-width="2" stroke-dasharray="4 4"/></svg>' +
        seats +
        "<strong>VS</strong></div><p><b>" +
        (c + 1) +
        ' 号场</b><span class="' +
        (edits.length ? "chg" : "") +
        '">' +
        (past ? "已锁定" : showOld ? "原始排表" : edits.join("　") || "阵容不变") +
        "</span></p></div>"
      );
    })
    .join("");
  const bench = (past || showOld ? seq(plan.names.length) : active).filter((k) => !row.includes(k));
  $("bench").innerHTML =
    "<b>第 " +
    (current + 1) +
    " 轮 · 休息</b><span>" +
    (bench.map(name).join("　") || "本轮全员上场") +
    "</span>";
}
function matrix() {
  const f = chosen();
  $("matrix").innerHTML =
    "<table><thead><tr><th>球员</th>" +
    f.rows.map((_, i) => "<th>" + num(i) + "</th>").join("") +
    "<th>合计</th></tr></thead><tbody>" +
    plan.names
      .map(
        (_, k) =>
          '<tr><th><button data-person="' +
          k +
          '" title="' +
          name(k) +
          '">' +
          num(k) +
          "　" +
          name(k) +
          "</button></th>" +
          f.rows
            .map((row, t) => {
              const seat = row.indexOf(k),
                out = t >= state.from && state.absent.includes(k);
              return (
                '<td class="' +
                (seat < 0 ? "rest" : t < state.from ? "past" : plan.rounds[t][seat] !== k ? "in" : "") +
                '">' +
                (out ? "离" : seat < 0 ? "–" : 1 + (seat >> 2)) +
                "</td>"
              );
            })
            .join("") +
          "<th>" +
          f.counts[k] +
          "</th></tr>",
      )
      .join("") +
    "</tbody></table>";
}
function update(s) {
  try {
    install(plan, { ...state, ...s });
  } catch (e) {
    notify(e.message);
    $("from").value = state.from;
  }
}
for (const [id, key] of [
  ["roster", "absent"],
  ["courts", "closed"],
])
  $(id).onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const k = +b.dataset[key],
      list = state[key];
    update({ [key]: list.includes(k) ? list.filter((i) => i !== k) : list.concat(k) });
  };
$("from").onchange = (e) => update({ from: +e.target.value });
$("undo").onclick = () => update({ absent: [], closed: [] });
$("choices").onclick = (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  choice = +b.dataset.choice;
  showOld = false;
  $("original").checked = false;
  render();
};
$("timeline").onclick = (e) => {
  if (e.target.matches("button")) {
    current = +e.target.dataset.t;
    stage();
  }
};
$("original").onchange = (e) => {
  showOld = e.target.checked;
  stage();
};
$("sample").onclick = sample;
$("help").onclick = () => $("rules").showModal();
document.querySelectorAll("[data-close]").forEach((b) => (b.onclick = () => b.closest("dialog").close()));
$("manual").onchange = () => {
  $("existing").hidden = !$("manual").checked;
  $("nc").disabled = $("nr").disabled = $("manual").checked;
};
$("setup").onclick = () => {
  $("names").value = plan.names.join("，");
  $("nc").value = courts().length;
  $("nr").value = plan.rounds.length;
  $("rows").value = plan.rounds.map((row) => row.map((k) => plan.names[k]).join(",")).join("\n");
  $("manual").checked = false;
  $("manual").onchange();
  $("invalid").textContent = "";
  $("setupDialog").showModal();
};
$("form").onsubmit = (e) => {
  e.preventDefault();
  try {
    const names = $("names")
      .value.split(/[,，;；\n\t]/)
      .map((x) => x.trim())
      .filter(Boolean);
    const p = $("manual").checked
      ? A.parse(names, $("rows").value)
      : A.create(names, +$("nc").value, +$("nr").value);
    install(p, { from: 0, absent: [], closed: [] });
    $("setupDialog").close();
  } catch (error) {
    $("invalid").textContent = error.message;
  }
};
function download(file, type, body) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([body], { type }));
  a.download = file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
$("download").onclick = () =>
  download(
    "CourtPatch.json",
    "application/json",
    JSON.stringify({ version: 1, plan, state, choice, output: chosen() }),
  );
$("load").onclick = () => $("file").click();
$("file").onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  try {
    if (file.size > 200000) throw Error();
    const d = JSON.parse(await file.text());
    if (d.version !== 1 || !Array.isArray(d.state.absent) || !Array.isArray(d.state.closed)) throw Error();
    install({ names: d.plan.names, rounds: d.plan.rounds }, d.state, d.choice);
    notify("已读取原表，重新计算方案。");
  } catch {
    notify("方案文件无效，请选择 CourtPatch 保存的 JSON。");
  }
};
function share(mode, k) {
  const f = chosen(),
    { names } = plan,
    { active, from, open } = solution;
  $("shareModes").hidden = mode === "person";
  $("shareModes")
    .querySelectorAll("button")
    .forEach((b) => b.classList.toggle("on", b.id === mode));
  $("shareTitle").textContent = mode === "person" ? names[k] + " 的排表" : "分享名单";
  $("copy").textContent = "复制到剪贴板";
  function describe(t) {
    const row = f.rows[t],
      list = ["第 " + (t + 1) + " 轮"];
    for (const c of t < from ? courts() : open) {
      const [a, b, u, v] = row.slice(c * 4, c * 4 + 4).map((i) => names[i]);
      list.push(c + 1 + " 号场　" + a + " / " + b + "  vs  " + u + " / " + v);
    }
    const rest = (t < from ? seq(names.length) : active).filter((i) => !row.includes(i));
    if (rest.length) list.push("休息　" + rest.map((i) => names[i]).join("、"));
    return list.join("\n");
  }
  let lines = [];
  if (mode === "person") {
    lines = [
      names[k] + " · 共 " + f.counts[k] + " 轮",
      ...f.rows.map((row, t) => {
        const i = row.indexOf(k);
        return (
          "第 " +
          (t + 1) +
          " 轮　" +
          (i >= 0
            ? 1 + (i >> 2) + " 号场　搭档 " + names[row[i ^ 1]]
            : t >= from && !active.includes(k)
              ? "离场"
              : "休息")
        );
      }),
    ];
  } else if (mode === "roundOnly") lines = [describe(current)];
  else if (mode === "remaining") lines = f.rows.slice(from).map((_, i) => describe(i + from) + "\n");
  else {
    lines = ["第 " + (from + 1) + " 轮起　保留 " + open.map((c) => c + 1).join("、") + " 号场"];
    if (state.absent.length) lines.push("离场　" + state.absent.map((i) => names[i]).join("、"));
    lines.push(
      ...f.edits.map(
        (e) =>
          "第 " + (e.r + 1) + " 轮　" + (1 + (e.i >> 2)) + " 号场　" + names[e.was] + " → " + names[e.now],
      ),
    );
    if (!f.changes) lines.push("保留场地的名单不变");
  }
  $("message").value = lines.join("\n");
  if (!$("shareDialog").open) $("shareDialog").showModal();
}
$("share").onclick = () => {
  showOld = false;
  $("original").checked = false;
  stage();
  share("roundOnly");
};
for (const id of ["roundOnly", "remaining", "diff"]) $(id).onclick = () => share(id);
$("matrix").onclick = (e) => {
  const b = e.target.closest("[data-person]");
  if (b) share("person", +b.dataset.person);
};
$("copy").onclick = async () => {
  const box = $("message");
  box.focus();
  box.select();
  try {
    await navigator.clipboard.writeText(box.value);
    $("copy").textContent = "已复制";
  } catch {
    $("copy").textContent = "已选中，请手动复制";
  }
};
$("textFile").onclick = () => download("CourtPatch.txt", "text/plain;charset=utf-8", $("message").value);
sample();
