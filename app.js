const $ = id => document.getElementById(id);
const SLIDERS = ["people", "salary", "k", "review", "adopt", "realize", "errLoss", "errCut", "rev", "ramp", "build", "maint", "calls", "tokens", "server"];
const HOURS_MONTH = 174, WEEKS = 52, WORKDAYS = 22, MONTHS = 36;

let ind = 0, role = 0, tasks = [], tier = 25, lastStamp = "", prevVals = {};

const yuan = n => (n < 0 ? "−" : "") + "¥" + Math.round(Math.abs(n)).toLocaleString("zh-CN");
const wan = n => Math.abs(n) >= 10000 ? (n < 0 ? "−" : "") + "¥" + (Math.abs(n) / 10000).toFixed(Math.abs(n) >= 1e6 ? 0 : 1) + " 万" : yuan(n);
const num = n => Math.round(n).toLocaleString("zh-CN");
// 岗位 AI 可接手比例 = Σ(每周小时 × 自动化比例) ÷ 40 小时标准工作周
const exposureOf = list => Math.min(100, list.reduce((s, t) => s + t.h * t.a / 100, 0) / 40 * 100);
const fromRaw = ([name, h, type, risk, data]) => ({ name, h, type, risk, data, a: autoRate(type, risk, data), manual: false, on: true });
const opts = (arr, sel) => arr.map((o, i) => `<option value="${i}" ${i === sel ? "selected" : ""}>${o.name}</option>`).join("");

/* ---------------- 渲染选择区 ---------------- */
function renderHero() {
  const roles = DATA.reduce((s, d) => s + d.roles.length, 0);
  const flows = DATA.reduce((s, d) => s + d.roles.reduce((x, r) => x + r.t.length, 0), 0);
  $("heroStats").innerHTML = [[DATA.length, "个行业"], [roles, "个岗位"], [flows, "个流程"], [Object.keys(ARCHETYPES).length, "类任务原型"]]
    .map(([n, l]) => `<div><b>${n}</b><span>${l}</span></div>`).join("");
  // 滚动字幕：所有岗位按可接手比例排序，点击直接打开
  const all = [];
  DATA.forEach((d, i) => d.roles.forEach((r, j) => all.push({ i, j, d, r, e: exposureOf(r.t.map(fromRaw)) })));
  all.sort((a, b) => b.e - a.e);
  const items = all.map(x => `<a href="#i=${x.i}&r=${x.j}" data-i="${x.i}" data-r="${x.j}">${x.d.emoji} ${x.r.r} <b>${x.e.toFixed(0)}%</b></a>`).join("<i>✦</i>");
  $("ticker").innerHTML = `<div class="ticker-track">${items}<i>✦</i>${items}<i>✦</i></div>`;
  $("ticker").querySelectorAll("a").forEach(a => a.onclick = e => {
    e.preventDefault(); ind = +a.dataset.i; role = +a.dataset.r; loadRole();
    document.querySelector(".layout").scrollIntoView({ behavior: "smooth" });
  });
}

function renderIndustries() {
  $("industries").innerHTML = DATA.map((d, i) =>
    `<button class="chip ${i === ind ? "on" : ""}" data-i="${i}">${d.emoji} ${d.name}</button>`).join("");
  $("industries").querySelectorAll(".chip").forEach(b => b.onclick = () => { ind = +b.dataset.i; role = 0; loadRole(); });
}

function renderRoles() {
  $("roles").innerHTML = DATA[ind].roles.map((r, i) => {
    const e = exposureOf(r.t.map(fromRaw)), band = roleBand(e);
    return `<button class="role ${i === role ? "on" : ""}" data-i="${i}">
      <div class="role-top"><b>${r.r}</b><span class="band">${band.name}</span></div>
      <div class="meter"><i style="width:${e}%"></i></div>
      <div class="role-bot">约 <b>${e.toFixed(0)}%</b> 的工作时间可交给 agent</div>
    </button>`;
  }).join("");
  $("roles").querySelectorAll(".role").forEach(b => b.onclick = () => { role = +b.dataset.i; loadRole(); });
}

function renderTasks() {
  const typeOpts = sel => Object.entries(ARCHETYPES).map(([k, a]) => `<option value="${k}" ${k === sel ? "selected" : ""}>${a.name}</option>`).join("");
  $("tasks").innerHTML = tasks.map((t, i) => {
    const A = ARCHETYPES[t.type];
    const formula = t.manual
      ? `<span class="manual">手动设定为 ${t.a}%（公式值 ${autoRate(t.type, t.risk, t.data)}%）· <a href="#" data-reset="${i}">恢复公式</a></span>`
      : `可行度 ${A.T}% × 数据 ${DATA_LEVEL[t.data].f} × 风险 ${RISK_LEVEL[t.risk].f} = <b>${t.a}%</b>`;
    return `
    <div class="task ${t.on ? "on" : ""}" data-i="${i}">
      <div class="task-head">
        <label class="check"><input type="checkbox" ${t.on ? "checked" : ""} data-f="on" /><span>${t.name}</span></label>
        <span class="type-tag" style="--c:${A.color}">${A.name}</span>
      </div>
      <div class="task-ctrl">
        <label>每周 <input type="number" min="0" max="40" value="${t.h}" data-f="h" /> 小时</label>
        <label>原型 <select data-f="type">${typeOpts(t.type)}</select></label>
        <label>数据 <select data-f="data">${opts(DATA_LEVEL, t.data)}</select></label>
        <label>风险 <select data-f="risk">${opts(RISK_LEVEL, t.risk)}</select></label>
        <label class="auto">自动化 <input type="number" min="0" max="100" step="5" value="${t.a}" data-f="a" /> %</label>
      </div>
      <div class="formula">${formula}</div>
    </div>`;
  }).join("");
  $("tasks").querySelectorAll(".task").forEach(el => {
    const i = +el.dataset.i, t = tasks[i];
    el.querySelectorAll("input, select").forEach(inp => inp.addEventListener("change", () => {
      const f = inp.dataset.f;
      if (f === "on") t.on = inp.checked;
      else if (f === "h") t.h = Math.max(0, Math.min(40, +inp.value || 0));
      else if (f === "a") { t.a = Math.max(0, Math.min(100, +inp.value || 0)); t.manual = true; }
      else { t[f] = f === "type" ? inp.value : +inp.value; if (!t.manual) t.a = autoRate(t.type, t.risk, t.data); }
      renderTasks(); update(false);
    }));
  });
  $("tasks").querySelectorAll("[data-reset]").forEach(a => a.onclick = e => {
    e.preventDefault(); const t = tasks[+a.dataset.reset]; t.manual = false; t.a = autoRate(t.type, t.risk, t.data); renderTasks(); update(false);
  });
}

function loadRole(preset) {
  const d = DATA[ind], r = d.roles[role];
  tasks = preset?.t ? preset.t.map(([name, h, type, risk, data, a, manual, on]) => ({ name, h, type, risk, data, a, manual: !!manual, on: !!on })) : r.t.map(fromRaw);
  const set = { people: r.n, salary: r.s, k: 1.4, review: 25, adopt: 70, realize: 60, errLoss: d.err, errCut: 30, rev: d.rev, ramp: 3,
                build: Math.round(d.build * (0.7 + r.n / 25) / 5000) * 5000, maint: 15, calls: Math.max(10, r.n * 30), tokens: 8, server: 800,
                ...(preset?.v || {}) };
  if (preset?.tier) tier = preset.tier;
  Object.entries(set).forEach(([k, v]) => $(k).value = v);
  renderIndustries(); renderRoles(); renderTasks(); update(true);
}

/* ---------------- 分享链接：把全部状态写进网址 ---------------- */
function stateToHash(c) {
  const s = { i: ind, r: role, tier, v: c.v, t: tasks.map(t => [t.name, t.h, t.type, t.risk, t.data, t.a, +t.manual, +t.on]) };
  return "#s=" + btoa(unescape(encodeURIComponent(JSON.stringify(s))));
}
function readHash() {
  const h = new URLSearchParams(location.hash.slice(1));
  try {
    if (h.get("s")) {
      const s = JSON.parse(decodeURIComponent(escape(atob(h.get("s")))));
      if (DATA[s.i]?.roles[s.r]) { ind = s.i; role = s.r; return s; }
    } else if (h.get("i") !== null) {
      const i = +h.get("i"), r = +h.get("r") || 0;
      if (DATA[i]?.roles[r]) { ind = i; role = r; }
    }
  } catch (e) { /* 网址损坏时回到默认 */ }
  return null;
}

/* ---------------- 一周 40 小时重排 ---------------- */
function weekBars(c) {
  const v = c.v, on = c.on;
  const task = on.reduce((s, t) => s + t.h, 0);
  const auto = on.reduce((s, t) => s + t.h * t.a / 100, 0);
  const other = Math.max(0, 40 - task), scale = Math.max(40, task);
  const review = auto * v.review / 100, freed = auto - review, human = task - auto;
  const seg = (h, cls, label) => h > 0.05 ? `<i class="${cls}" style="flex:${h}" title="${label}：${h.toFixed(1)} 小时">${h / scale > 0.09 ? `<em>${h.toFixed(1)}h</em>` : ""}</i>` : "";
  return `
    <div class="week">
      <div class="week-row"><span>现在</span><div class="wbar">${seg(task, "w-task", "所选流程")}${seg(other, "w-other", "其他工作")}</div></div>
      <div class="week-row"><span>有了 agent</span><div class="wbar">${seg(human, "w-task", "人自己做")}${seg(review, "w-review", "复核 AI 的产出")}${seg(freed, "w-free", "腾出来的时间")}${seg(other, "w-other", "其他工作")}</div></div>
      <div class="week-legend">
        <span><i class="w-task"></i>人做所选流程</span><span><i class="w-review"></i>复核 AI 产出</span>
        <span><i class="w-free"></i>腾出来 ${freed.toFixed(1)}h</span><span><i class="w-other"></i>开会、沟通等其他工作</span>
      </div>
      <p class="week-note">每人每周腾出 <b>${freed.toFixed(1)} 小时</b>，约等于每周多出 ${(freed / 8).toFixed(1)} 个工作日。这部分时间拿去做什么，决定了它能不能变成钱。</p>
    </div>`;
}

/* ---------------- 落地方案 ---------------- */
function renderPlaybook(c) {
  const d = DATA[ind], r = d.roles[role];
  const e = exposureOf(tasks.filter(t => t.on)), band = roleBand(e);
  const on = tasks.filter(t => t.on);
  const by = types => on.filter(t => types.includes(t.type)).map(t => `「${t.name}」`).join("、");
  const easy = [...on].sort((a, b) => b.a - a.a);
  const s1 = by(["write", "rag", "report", "people"]) || (easy[0] ? `「${easy[0].name}」` : "高频任务");
  const s2 = by(["extract", "monitor", "write", "report", "chat"]) || s1;
  const s3 = by(["ops", "review", "chat", "plan"]) || s2;
  const weekAuto = on.reduce((s, t) => s + t.h * t.a / 100, 0);
  const rm = typeof ROADMAP !== "undefined" ? ROADMAP[d.name + "/" + r.r] : null;
  const WHEN = ["第 1 周", "第 2–4 周", "第 2–3 个月"], MODE = ["Copilot", "Workflow", "Agent"];
  const stages = rm?.stages || [
    { title: "人用 AI（Copilot）", do: `零开发。用现成的对话助手 + 提示词模板 + 项目知识库，先覆盖 ${s1}。`,
      steps: ["把 5–10 个优秀样例和规范整理成模板", "记录每次使用前后的耗时", "收集 50–100 条真实样本，作为后面的测试集"], out: "交付物：提示词模板 + 基线数据" },
    { title: "流程自动化（Workflow）", do: `用 Dify / n8n / 飞书多维表格把 ${s2} 串成固定流程：触发 → 模型 → 结构化输出 → 人工复核队列。`,
      steps: ["用测试集跑评测，每次改提示词都回归一遍", "做误差分析，按错误类型逐个修", "先影子模式，再辅助模式"], out: "交付物：可用流程 + 评测报告（准确率、耗时对比）" },
    { title: "agent 上岗（Agent）", do: `通过 API / MCP 接入「${r.sys}」，让 agent 自主完成 ${s3} 的多步操作。`,
      steps: ["按置信度分流：高置信自动执行，低置信转人工", "关键写操作设审批，全程留日志", "每周看采纳率、人工修改率和单次成本"], out: "交付物：上线系统 + 前后对比数据 = 一个深度案例" },
  ];

  $("playbook").innerHTML = `
    <div class="pb-calc">
      <div class="pb-score">
        <div class="pb-big">${e.toFixed(0)}<small>%</small></div>
        <div><b>${r.r} · ${band.name}</b><span>${band.desc}</span></div>
      </div>
      <div class="pb-eq">
        <div class="eq-title">这个比例是怎么算的</div>
        ${on.map(t => `<div class="eq-row"><span>${t.name}</span><span>${t.h}h × ${t.a}%</span><b>${(t.h * t.a / 100).toFixed(1)}h</b></div>`).join("")}
        <div class="eq-row sum"><span>每人每周 agent 可接手</span><span></span><b>${weekAuto.toFixed(1)}h</b></div>
        <div class="eq-row sum"><span>÷ 标准工作周 40h</span><span></span><b>= ${e.toFixed(0)}%</b></div>
        <div class="eq-note">“可接手”不等于“被取代”：真正省下多少，还要扣掉人工复核（${c.v.review}%）、乘以员工采纳率（${c.v.adopt}%）。<a href="methods.html#calc">完整算法 →</a></div>
      </div>
    </div>

    <div class="pb-sub">一个人的一周，会变成什么样</div>
    ${weekBars(c)}

    <div class="pb-sub">三阶段迭代路线 <small>${rm ? `为「${r.r}」定制` : "通用模板"}</small></div>
    <div class="stages">${stages.map((st, k) => `
      <div class="stage"><div class="st-when">阶段 ${k + 1} · ${WHEN[k]} · ${MODE[k]}</div><h4>${st.title}</h4>
        <p>${st.do}</p>
        <ul>${st.steps.map(x => `<li>${x}</li>`).join("")}</ul>
        <div class="st-out">${st.out}</div></div>`).join("")}
    </div>

    ${rm?.market?.length ? `
    <div class="pb-sub">市面上已有的同类工具 <small>检索于 2026 年 12 月，以官网为准</small></div>
    <div class="market">${rm.market.map(m => `
      <a class="mk" href="${m.url}" target="_blank" rel="noopener">
        <div class="mk-top"><b>${m.name}</b><span class="rg ${m.region === "国内" ? "cn" : "gl"}">${m.region}</span></div>
        <div class="mk-by">${m.by}</div><p>${m.what}</p></a>`).join("")}
    </div>
    <div class="insight"><b>FDE 的机会</b>${rm.insight}</div>` : ""}

    <div class="pb-sub">岗位专属要点</div>
    <div class="facts">
      <div><span>🔌 要接入的系统</span><p>${r.sys}</p></div>
      <div><span>🚀 第一个试点</span><p>${r.pilot}</p></div>
      <div><span>📏 验收指标</span><p>${r.kpi}</p></div>
      <div><span>⛔ 红线</span><p>${r.risk}</p></div>
    </div>

    <div class="pb-sub">每个流程的技术方案</div>
    <div class="flows">
      ${on.map(t => { const A = ARCHETYPES[t.type]; return `
        <details class="flow" style="--c:${A.color}">
          <summary><span class="dot"></span><b>${t.name}</b><span class="type-tag" style="--c:${A.color}">${A.name}</span><span class="fa">${t.a}%</span></summary>
          <div class="flow-body">
            <div><span>为什么是 ${t.a}%</span><p>${A.why} 这个流程的数据是「${DATA_LEVEL[t.data].name}」，属于「${RISK_LEVEL[t.risk].name}」。</p></div>
            <div><span>怎么实现</span><p>${A.tech}</p></div>
            <div><span>可用工具与技术</span><p class="tools">${A.tools.map(x => `<i>${x}</i>`).join("")}</p></div>
            <div><span>人在哪里把关</span><p>${A.hitl}</p></div>
            <div><span>怎么评测</span><p>${A.metric}</p></div>
          </div>
        </details>`; }).join("") || `<p class="hint">先勾选流程。</p>`}
    </div>`;
}

/* ---------------- 核心计算 ---------------- */
function compute() {
  const v = Object.fromEntries(SLIDERS.map(f => [f, +$(f).value]));
  const on = tasks.filter(t => t.on);
  const hourly = v.salary * v.k / HOURS_MONTH;
  const weekTask = on.reduce((s, t) => s + t.h, 0);                 // 每人每周花在所选流程上的小时
  const weekAuto = on.reduce((s, t) => s + t.h * t.a / 100, 0);     // 其中 agent 接手的小时
  const weekSaved = weekAuto * (1 - v.review / 100);                 // 扣掉人工复核后真正省下的
  const hoursYear = v.people * weekTask * WEEKS;
  const savedYear = v.people * weekSaved * WEEKS * v.adopt / 100;
  const laborMonth = savedYear / 12 * hourly * v.realize / 100;
  const errMonth = v.errLoss * v.errCut / 100;
  const benefitMonth = laborMonth + errMonth + v.rev;

  const apiMonth = v.calls * WORKDAYS * v.tokens * 1000 / 1e6 * tier;
  const maintMonth = v.build * v.maint / 100 / 12;
  const runMonth = apiMonth + v.server + maintMonth;

  // 36 个月累计现金流，爬坡期按线性计算
  const cum = [-v.build];
  let payback = null, totalCost = v.build;
  for (let m = 1; m <= MONTHS; m++) {
    const f = v.ramp ? Math.min(1, m / v.ramp) : 1;
    const cost = apiMonth * f + v.server + maintMonth;
    totalCost += cost;
    cum[m] = cum[m - 1] + benefitMonth * f - cost;
    if (payback === null && cum[m] >= 0) payback = m - 1 + (-cum[m - 1]) / (cum[m] - cum[m - 1]);
  }
  const fte = savedYear / (HOURS_MONTH * 12);
  const perPersonWeek = weekSaved * v.adopt / 100;
  const costPerCall = v.calls ? (runMonth) / (v.calls * WORKDAYS) : 0;
  const humanPerHour = hourly;
  const top = [...on].sort((a, b) => b.h * b.a - a.h * a.a)[0];

  return { v, on, hourly, weekTask, hoursYear, savedYear, laborMonth, errMonth, benefitMonth,
           apiMonth, maintMonth, runMonth, cum, payback, totalCost, fte, perPersonWeek,
           costPerCall, humanPerHour, top,
           net1: cum[12], net3: cum[36], roi3: (cum[36]) / totalCost };
}

function verdictOf(c) {
  const p = c.payback;
  if (!c.on.length) return { cls: "", stamp: "没勾流程", text: "先在左边勾选至少一个流程。" };
  if (p !== null && p <= 6 && c.net1 > 0) return { cls: "good", stamp: "值得深做",
    text: `${p.toFixed(1)} 个月就能回本，第一年净赚 ${wan(c.net1)}。拿着这张小票去敲门，做成深度案例，把上线前后的数据都记下来。` };
  if (p !== null && p <= 12) return { cls: "good", stamp: "可以做",
    text: `${p.toFixed(1)} 个月回本，一年内能赚回来。先挑「${c.top.name}」做一个两周的试点，用数据说服老板追加预算。` };
  if (p !== null && p <= 24) return { cls: "", stamp: "再算算",
    text: `要 ${p.toFixed(1)} 个月才能回本。可以做，但要先找到更痛的点，或者复用自己的脚手架，把交付成本压下来。` };
  return { cls: "bad", stamp: "当练手",
    text: `三年内回不了本或者很勉强。适合当一天内做完的练手 demo，写一篇 build log，别再投入更多时间。` };
}

/* ---------------- 输出 ---------------- */
function update(animate) {
  const c = compute(), v = c.v;
  $("o-people").textContent = v.people + " 人";
  $("o-salary").textContent = yuan(v.salary);
  $("o-k").textContent = "× " + v.k.toFixed(2);
  $("o-review").textContent = v.review + "%";
  $("o-adopt").textContent = v.adopt + "%";
  $("o-realize").textContent = v.realize + "%";
  $("o-errLoss").textContent = wan(v.errLoss) + "/月";
  $("o-errCut").textContent = v.errCut + "%";
  $("o-rev").textContent = wan(v.rev) + "/月";
  $("o-ramp").textContent = v.ramp ? v.ramp + " 个月" : "立刻满效";
  $("o-build").textContent = wan(v.build);
  $("o-maint").textContent = v.maint + "%/年";
  $("o-calls").textContent = num(v.calls) + " 次";
  $("o-tokens").textContent = v.tokens + "K";
  $("o-tier").textContent = TIER_NAME[tier];
  $("o-server").textContent = yuan(v.server) + "/月";
  document.querySelectorAll("#tier button").forEach(b => b.classList.toggle("on", +b.dataset.v === tier));

  renderBreakdown(c);
  renderPlaybook(c);
  renderPitch(c);
  renderReceipt(c, animate);
  history.replaceState(null, "", stateToHash(c));
}

function renderBreakdown(c) {
  const items = [
    ["收益 · 人力节省", c.laborMonth, "pos"], ["收益 · 差错减少", c.errMonth, "pos"], ["收益 · 增收", c.v.rev, "pos"],
    ["成本 · 模型 API", c.apiMonth, "neg"], ["成本 · 服务器与 SaaS", c.v.server, "neg"], ["成本 · 维护（按月摊）", c.maintMonth, "neg"],
  ];
  const max = Math.max(...items.map(i => i[1]), 1);
  $("breakdown").innerHTML = `
    <div class="bd-head"><span>满效后每月</span><span>净收益 <b>${wan(c.benefitMonth - c.runMonth)}</b></span></div>
    ${items.map(([k, val, t]) => `
      <div class="bd-row" title="${k}：${yuan(val)}/月">
        <span class="bd-k">${k}</span>
        <span class="bd-bar"><i class="${t}" style="width:${Math.max(val > 0 ? 1.5 : 0, val / max * 100)}%"></i></span>
        <span class="bd-v">${t === "neg" ? "−" : "+"}${wan(val)}</span>
      </div>`).join("")}
    <div class="bd-foot">
      <div><b>${yuan(c.humanPerHour)}</b><span>人工每小时成本</span></div>
      <div><b>¥${c.costPerCall.toFixed(2)}</b><span>agent 每次调用的综合成本</span></div>
      <div><b>${c.perPersonWeek.toFixed(1)} h</b><span>每人每周多出的时间</span></div>
    </div>`;
}

function renderPitch(c) {
  const d = DATA[ind], r = d.roles[role];
  if (!c.on.length) { $("pitch").textContent = "先勾选流程。"; return; }
  const pb = c.payback !== null ? `${c.payback.toFixed(1)} 个月回本` : "三年内回不了本";
  $("pitch").textContent =
    `帮一家${d.name}公司的 ${c.v.people} 位${r.r}，把「${c.on.map(t => t.name).join("、")}」交给 agent：每年省下 ${num(c.savedYear)} 小时，相当于 ${c.fte.toFixed(1)} 个全职人力，三年净收益 ${wan(c.net3)}，${pb}。`;
}

function renderReceipt(c, animate) {
  const d = DATA[ind], r = d.roles[role], vd = verdictOf(c), v = c.v;
  const now = new Date();
  const no = String(Math.abs(hash(d.name + r.r + JSON.stringify(v) + tasks.map(t => t.on + t.h + t.a).join())) % 1e6).padStart(6, "0");
  const movies = Math.round(c.perPersonWeek * WEEKS / 2);
  $("receipt").innerHTML = `
    <div class="r-head">
      <div class="logo">AI 省钱小票</div>
      <div class="meta">No.${no} · ${now.toLocaleDateString("zh-CN")} ${now.toTimeString().slice(0, 5)}<br/>${d.emoji} ${d.name} ｜ ${r.r} × ${v.people}</div>
    </div>
    <div class="dash"></div>
    ${c.on.map(t => `<div class="line"><span class="k">${t.name}</span><span class="v">${t.h}h × ${t.a}%</span></div>`).join("") || `<div class="line"><span class="k">（没有勾选流程）</span></div>`}
    <div class="dash"></div>
    <div class="line"><span class="k">全年相关工时</span><span class="v">${num(c.hoursYear)} h</span></div>
    <div class="line strike"><span class="k">这部分的人力成本</span><span class="v">${wan(c.hoursYear * c.hourly)}</span></div>
    <div class="line"><span class="k">扣除人工复核</span><span class="v">− ${v.review}%</span></div>
    <div class="line"><span class="k">员工采纳率</span><span class="v">× ${v.adopt}%</span></div>
    <div class="line"><span class="k">时间变现比例</span><span class="v">× ${v.realize}%</span></div>
    <div class="big-hours"><div class="n"><span data-tw="hours" data-to="${c.savedYear}">${num(c.savedYear)}</span> h</div><div class="u">每年还给员工的时间 ≈ ${c.fte.toFixed(1)} 个全职人力<br/>每人每年能多看 ${movies} 部电影 🎬</div></div>
    <div class="dash"></div>
    <div class="line"><span class="k">年 · 人力节省</span><span class="v">+ ${wan(c.laborMonth * 12)}</span></div>
    ${c.errMonth ? `<div class="line"><span class="k">年 · 差错减少</span><span class="v">+ ${wan(c.errMonth * 12)}</span></div>` : ""}
    ${v.rev ? `<div class="line"><span class="k">年 · 增收</span><span class="v">+ ${wan(v.rev * 12)}</span></div>` : ""}
    <div class="line"><span class="k">一次性交付</span><span class="v">− ${wan(v.build)}</span></div>
    <div class="line"><span class="k">年 · 运行与维护</span><span class="v">− ${wan(c.runMonth * 12)}</span></div>
    <div class="dash"></div>
    <div class="chart-title">36 个月累计现金流 <span>（爬坡 ${v.ramp} 个月）</span></div>
    <div class="chart" id="chart"></div>
    <div class="dash"></div>
    <div class="total"><span class="k">第一年净收益</span><span class="v ${c.net1 < 0 ? "neg" : ""}" data-tw="net1" data-to="${c.net1}">${wan(c.net1)}</span></div>
    <div class="total small"><span class="k">三年净收益</span><span class="v ${c.net3 < 0 ? "neg" : ""}" data-tw="net3" data-to="${c.net3}">${wan(c.net3)}</span></div>
    <div class="line"><span class="k">回本周期</span><span class="v">${c.payback !== null ? c.payback.toFixed(1) + " 个月" : "三年内回不了本"}</span></div>
    <div class="line"><span class="k">三年投资回报率</span><span class="v">${(c.roi3 * 100).toFixed(0)}%</span></div>
    <div class="verdict ${vd.cls}">
      <div class="stamp ${vd.stamp !== lastStamp ? "drop" : ""}">${vd.stamp}</div>
      <div class="q">“能拿着它去跟陌生老板说，我帮你省了多少钱吗？”</div>
      <p>${vd.text}</p>
    </div>
    <div class="barcode"></div>
    <div class="thanks">感谢惠顾 · 把模糊的业务问题，交付成能跑的 agent</div>`;
  drawChart(c);
  lastStamp = vd.stamp;
  $("receipt").querySelectorAll("[data-tw]").forEach(el => {
    const k = el.dataset.tw, to = +el.dataset.to, from = prevVals[k] ?? to, fmt = k === "hours" ? num : wan;
    prevVals[k] = to;
    if (from === to || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t0 = performance.now(), dur = 600;
    const step = t => { const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = fmt(from + (to - from) * e); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
  if (animate) {
    const el = $("receipt"), w = document.querySelector(".receipt-wrap");
    el.classList.remove("print"); w.classList.remove("printing"); void el.offsetWidth; el.classList.add("print"); w.classList.add("printing");
  }
  fitSticky();
}

/* ---------------- 现金流折线图（单序列，带悬停） ---------------- */
function drawChart(c) {
  const W = 348, H = 132, P = { l: 4, r: 4, t: 14, b: 18 };
  const ys = c.cum, min = Math.min(0, ...ys), max = Math.max(0, ...ys);
  const span = max - min || 1;
  const x = m => P.l + m / MONTHS * (W - P.l - P.r);
  const y = val => P.t + (max - val) / span * (H - P.t - P.b);
  const pts = ys.map((val, m) => `${x(m).toFixed(1)},${y(val).toFixed(1)}`).join(" ");
  const area = `M${x(0)},${y(0)} L${pts.split(" ").join(" L")} L${x(MONTHS)},${y(0)} Z`;
  let pb = "";
  if (c.payback !== null) {
    const px = x(c.payback), py = y(0);
    pb = `<circle cx="${px}" cy="${py}" r="4.5" fill="var(--accent)" stroke="var(--paper)" stroke-width="2"/>
          <text x="${P.l}" y="10" class="c-lab acc">● 第 ${c.payback.toFixed(1)} 个月回本</text>`;
  }
  const ticks = [0, 12, 24, 36].map(m => `<text x="${x(m)}" y="${H - 4}" class="c-tick" text-anchor="${m === 0 ? "start" : m === 36 ? "end" : "middle"}">${m === 0 ? "上线" : m + " 月"}</text>`).join("");
  $("chart").innerHTML = `
    <svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="36 个月累计现金流折线图">
      <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--ink)" stop-opacity=".10"/><stop offset="1" stop-color="var(--ink)" stop-opacity="0"/></linearGradient></defs>
      <path d="${area}" fill="url(#g)"/>
      <line x1="${P.l}" x2="${W - P.r}" y1="${y(0)}" y2="${y(0)}" stroke="#bdb5a4" stroke-dasharray="3 3"/>
      <text x="${W - P.r}" y="${y(0) - 4}" class="c-tick" text-anchor="end">盈亏线 ¥0</text>
      <polyline points="${pts}" fill="none" stroke="var(--ink)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
      ${pb}
      <text x="${x(MONTHS)}" y="${Math.max(10, y(ys[MONTHS]) - 6)}" class="c-lab" text-anchor="end">${wan(ys[MONTHS])}</text>
      ${ticks}
      <g id="hover" style="display:none"><line id="hl" y1="${P.t}" y2="${H - P.b}" stroke="var(--muted)" stroke-width="1"/><circle id="hc" r="4" fill="var(--ink)" stroke="var(--paper)" stroke-width="2"/></g>
      <rect x="0" y="0" width="${W}" height="${H}" fill="transparent" id="hit"/>
    </svg>
    <div class="tip" id="tip"></div>`;
  const svg = $("chart").querySelector("svg"), tip = $("tip");
  $("hit").addEventListener("mousemove", e => {
    const rect = svg.getBoundingClientRect();
    const sx = (e.clientX - rect.left) / rect.width * W;
    const m = Math.max(0, Math.min(MONTHS, Math.round((sx - P.l) / (W - P.l - P.r) * MONTHS)));
    $("hover").style.display = ""; $("hl").setAttribute("x1", x(m)); $("hl").setAttribute("x2", x(m));
    $("hc").setAttribute("cx", x(m)); $("hc").setAttribute("cy", y(ys[m]));
    tip.style.display = "block";
    tip.innerHTML = `<b>${m === 0 ? "上线当天" : "第 " + m + " 个月"}</b><br/>累计 ${wan(ys[m])}`;
    const left = x(m) / W * rect.width;
    tip.style.left = Math.min(rect.width - 120, Math.max(0, left - 55)) + "px";
  });
  $("hit").addEventListener("mouseleave", () => { $("hover").style.display = "none"; tip.style.display = "none"; });
}

// 小票比屏幕高时，让它贴着屏幕底部停住，结论区始终看得到
function fitSticky() {
  const w = document.querySelector(".receipt-wrap");
  w.style.top = Math.min(76, innerHeight - w.offsetHeight - 16) + "px";
}
window.addEventListener("resize", fitSticky);

function hash(s) { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) | 0; return h; }
function toast(msg) { const t = $("toast"); t.textContent = msg; t.classList.add("show"); setTimeout(() => t.classList.remove("show"), 1600); }

/* ---------------- 事件 ---------------- */
SLIDERS.forEach(f => $(f).addEventListener("input", () => update(false)));
document.querySelectorAll("#tier button").forEach(b => b.onclick = () => { tier = +b.dataset.v; update(false); });
$("random").onclick = () => { ind = Math.floor(Math.random() * DATA.length); role = Math.floor(Math.random() * DATA[ind].roles.length); loadRole(); };
$("addCustom").onclick = () => {
  const name = $("customName").value.trim(); if (!name) return;
  tasks.push({ name, h: 4, type: "write", risk: 0, data: 1, a: autoRate("write", 0, 1), manual: false, on: true }); $("customName").value = ""; renderTasks(); update(true);
};
$("customName").addEventListener("keydown", e => { if (e.key === "Enter") $("addCustom").click(); });
$("copyPitch").onclick = () => navigator.clipboard.writeText($("pitch").textContent).then(() => toast("已复制 ✓"), () => toast("复制失败，请手动选中"));

$("shareLink").onclick = () => navigator.clipboard.writeText(location.href).then(() => toast("链接已复制，打开就是这张小票 ✓"), () => toast("复制失败，请手动复制地址栏"));
window.addEventListener("hashchange", () => { if (!location.hash.startsWith("#s=")) { const p = readHash(); loadRole(p); } });

renderHero();
loadRole(readHash());
