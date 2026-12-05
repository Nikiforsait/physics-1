(function () {
  const C = window.APP_CONTENT;
  const KEY = "physolymp10_done_v2";
  const THEME_KEY = "physolymp10_theme";
  let done = new Set(JSON.parse(localStorage.getItem(KEY) || "[]"));
  let tab = "lessons", activeLesson = null, stageIdx = 0;
  let picked = null, solvedCurrent = false;

  const app = document.getElementById("app"), nav = document.getElementById("navTabs");
  const themeBtn = document.getElementById("themeToggle");
  const save = () => localStorage.setItem(KEY, JSON.stringify([...done]));
  const esc = s => String(s).replace(/[&<>"']/g, m => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[m]));

  // Format physics formulas cleanly into proper typographic HTML (subscripts, superscripts, roots, fractions)
  function fmtMath(raw) {
    let s = esc(raw);
    // Powers with caret: ^(expr) or ^n
    s = s.replace(/\^\(([^()]+)\)/g, "<sup>$1</sup>");
    s = s.replace(/\^([A-Za-zА-Яа-я0-9γn−-]+)/g, "<sup>$1</sup>");
    // Explicit underscore subscripts: U_C, I_C, etc.
    s = s.replace(/([A-Za-zА-Яа-яα-ωΑ-Ωℰ])_([A-Za-zА-Яа-я0-9]+)/g, "$1<sub>$2</sub>");
    // Common physics variable + numeric subscript (v0, R1, T2, ε0, q1, m2, t0, x1, etc.)
    s = s.replace(/\b([vVxXtTaApPfFqQmMrRlLhHuUiInNdDECSkKεωφσαβγλρμ])([0-9]{1,2})\b/g, "$1<sub>$2</sub>");
    // Common physics Cyrillic/Latin subscripts (Fтр, aцс, aцм, vкв, Eк, Qвнутр, Pmax, Pmin, Lmin, Tmax, Tmin, gэфф, Rэкв, Uxx, Iкз, RA, RV)
    s = s.replace(/\b([a-zA-Zα-ωΑ-Ωℰ])(тр|упр|ин|цб|цс|цм|арх|кв|эфф|экв|внутр|внеш|нагр|хол|нас|отн|сум|замк|погр|пер|max|min|xx|кз|ш|д|л|ср|п|в|ж|т|к|A|B|C|V)\b/g, "$1<sub>$2</sub>");
    // Square roots √(expr) -> real vinculum radical
    s = s.replace(/√\(([^()]+)\)/g, '<span class="sqrt">√<span class="rad">$1</span></span>');
    // Simple fractions like a/b where both sides are compact tokens (not URLs or dates)
    s = s.replace(/(?<![:\/\w])([A-Za-zА-Яа-я0-9α-ωΑ-ΩℰΔ²³⁴]+(?:<su[bp]>[^<]+<\/su[bp]>)*)\s*\/\s*([A-Za-zА-Яа-я0-9α-ωΑ-ΩℰΔ²³⁴]+(?:<su[bp]>[^<]+<\/su[bp]>)*)(?![\w\/])/g,
      '<span class="frac"><span class="num">$1</span><span class="den">$2</span></span>');
    return '<span class="math">' + s + '</span>';
  }

  function applyTheme(t) {
    document.documentElement.setAttribute("data-theme", t);
    themeBtn.textContent = t === "dark" ? "☀️" : "🌙";
    localStorage.setItem(THEME_KEY, t);
  }
  const savedTheme = localStorage.getItem(THEME_KEY) || (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  applyTheme(savedTheme);
  themeBtn.addEventListener("click", () => {
    const cur = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
    applyTheme(cur === "dark" ? "light" : "dark");
  });

  function getStages(l) {
    const st = [{ type: "theory", data: l.theory }];
    l.tasks.forEach((tk, ti) => {
      tk.steps.forEach((sp, si) => {
        st.push({ type: "step", task: tk, taskNum: ti + 1, totalTasks: l.tasks.length, step: sp, stepNum: si + 1, totalSteps: tk.steps.length, isLastOfTask: si === tk.steps.length - 1 });
      });
    });
    return st;
  }

  const doneCount = l => {
    const n = getStages(l).length;
    let c = 0;
    for (let i = 0; i < n; i++) if (done.has(l.id + "#" + i)) c++;
    return c;
  };
  const topicPercent = id => {
    const ls = C.lessons.filter(l => l.topic === id);
    const tot = ls.reduce((s, l) => s + getStages(l).length, 0);
    return tot ? Math.round((ls.reduce((s, l) => s + doneCount(l), 0) * 100) / tot) : 0;
  };

  nav.addEventListener("click", e => {
    const btn = e.target.closest(".tab"); if (!btn) return;
    activeLesson = null; tab = btn.dataset.tab;
    nav.querySelectorAll(".tab").forEach(b => b.classList.toggle("active", b === btn));
    render();
  });

  function render() {
    if (activeLesson) return renderLesson();
    if (tab === "lessons") renderLessons();
    else if (tab === "theory") renderTheory();
    else renderProgress();
  }

  function renderLessons() {
    let html = "";
    C.topics.forEach(t => {
      const ls = C.lessons.filter(l => l.topic === t.id); if (!ls.length) return;
      html += `<h2 class="topic-title">${esc(t.title)} · ${topicPercent(t.id)}%</h2>`;
      ls.forEach(l => {
        const tot = getStages(l).length;
        const pct = Math.round((doneCount(l) * 100) / tot);
        html += `<div class="card clickable" data-open="${esc(l.id)}">
          <div class="card-title">${esc(l.title)}</div>
          <div class="meta">Теория + ${l.tasks.length} задачи · ~${l.minutes} мин · ${pct}%</div>
          <div class="bar-bg"><div class="bar-fill" style="width:${pct}%"></div></div>
        </div>`;
      });
    });
    app.innerHTML = html;
    app.querySelectorAll("[data-open]").forEach(el => el.addEventListener("click", () => {
      activeLesson = C.lessons.find(x => x.id === el.dataset.open);
      const tot = getStages(activeLesson).length;
      stageIdx = 0;
      for (let i = 0; i < tot; i++) if (!done.has(activeLesson.id + "#" + i)) { stageIdx = i; break; }
      picked = null; solvedCurrent = false;
      render();
    }));
  }

  function renderLesson() {
    const l = activeLesson, stages = getStages(l), st = stages[stageIdx], tot = stages.length;
    const pct = Math.round(((stageIdx + 1) * 100) / tot), isLast = stageIdx === tot - 1;
    let body = "", canNext = true;

    if (st.type === "theory") {
      const th = st.data;
      body = `
        <div class="card-title">Часть 1 · Теория урока</div>
        <ul class="theory-list">${th.blocks.map(b => `<li>${fmtMath(b)}</li>`).join("")}</ul>
        <div class="meta">Источник: ${esc(th.source)}</div>
        <a class="btn btn-link" href="${esc(th.url)}" target="_blank" rel="noopener">Открыть источник теории ↗</a>`;
    } else {
      canNext = solvedCurrent;
      const tk = st.task, sp = st.step;
      const optsHtml = sp.options.map((o, idx) => {
        let cls = "opt-btn";
        if (picked === idx) cls += o.correct ? " correct" : " wrong";
        return `<button class="${cls}" data-opt="${idx}" ${solvedCurrent ? "disabled" : ""}>${fmtMath(o.text)}</button>`;
      }).join("");
      let fbHtml = "";
      if (picked !== null) {
        const chosen = sp.options[picked];
        fbHtml = `<div class="feedback ${chosen.correct ? "ok" : "err"}">${fmtMath(chosen.explain)}</div>`;
      }
      body = `
        <div class="meta">Задача ${st.taskNum} из ${st.totalTasks} · ${esc(tk.origin)}</div>
        <div class="task-banner"><strong>${esc(tk.title)}</strong><br>${fmtMath(tk.task)}</div>
        <div class="card-title">Выберите верный шаг ${st.stepNum} из ${st.totalSteps}:</div>
        ${optsHtml}
        ${fbHtml}
        ${(solvedCurrent && st.isLastOfTask) ? `<div class="answer-box">Ответ: ${fmtMath(tk.answer)}</div>` : ""}
        <div style="margin-top:8px"><a class="btn btn-link" href="${esc(tk.url)}" target="_blank" rel="noopener">Открыть источник задачи (${esc(sp.source)}) ↗</a></div>`;
    }

    app.innerHTML = `<div class="card">
      <button class="btn btn-link" id="backList">← К урокам</button>
      <h2 style="margin:6px 0 4px">${esc(l.title)}</h2>
      <div class="meta">Этап ${stageIdx + 1} из ${tot}</div>
      <div class="bar-bg"><div class="bar-fill" style="width:${pct}%"></div></div>
      <div style="margin-top:16px">${body}</div>
      <div class="row">
        <button class="btn btn-outline" id="prevBtn" ${stageIdx === 0 ? "disabled" : ""}>Назад</button>
        <button class="btn btn-primary" id="nextBtn" ${canNext ? "" : "disabled"}>${isLast ? "Завершить урок" : "Далее"}</button>
      </div>
    </div>`;

    document.getElementById("backList").onclick = () => { activeLesson = null; render(); };
    document.getElementById("prevBtn").onclick = () => {
      if (stageIdx > 0) { stageIdx--; picked = null; solvedCurrent = false; render(); }
    };
    app.querySelectorAll("[data-opt]").forEach(btn => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.opt);
        picked = idx;
        if (st.step.options[idx].correct) solvedCurrent = true;
        render();
      });
    });
    document.getElementById("nextBtn").onclick = () => {
      if (!canNext) return;
      done.add(l.id + "#" + stageIdx);
      save();
      if (!isLast) { stageIdx++; picked = null; solvedCurrent = false; render(); }
      else { activeLesson = null; render(); }
    };
  }

  function renderTheory() {
    let html = "";
    C.topics.forEach(t => {
      const items = C.theory.filter(x => x.topic === t.id); if (!items.length) return;
      html += `<h2 class="topic-title">${esc(t.title)}</h2>`;
      items.forEach(th => {
        html += `<div class="card"><div class="card-title">${esc(th.title)}</div><ul class="theory-list">${th.blocks.map(b => `<li>${fmtMath(b)}</li>`).join("")}</ul><div class="meta">Источник: ${esc(th.source)}</div><a class="btn btn-link" href="${esc(th.url)}" target="_blank" rel="noopener">Открыть источник ↗</a></div>`;
      });
    });
    app.innerHTML = html;
  }

  function renderProgress() {
    let html = `<h2 class="topic-title">Изучение тем</h2>`;
    C.topics.forEach(t => {
      const p = topicPercent(t.id);
      html += `<div class="card"><div class="pct-row"><span>${esc(t.title)}</span><span>${p}%</span></div><div class="bar-bg"><div class="bar-fill" style="width:${p}%"></div></div></div>`;
    });
    app.innerHTML = html;
  }

  render();
})();
