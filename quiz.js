/* 华夏史脉 · 自测演武场（8 种题型 + 计分 + 连击 + 错题本，localStorage 持久化） */
(function () {
  "use strict";

  var A = window.HistoryApp;
  if (!A) { console.error("HistoryApp 未加载"); return; }
  var events = A.events, people = A.people;
  var byId = A.byId, esc = A.esc, yl = A.yearLabel, shuffle = A.shuffle;

  var TYPES = [
    { key: "sequence", name: "时序排序" },
    { key: "cause", name: "因果推理" },
    { key: "personEvent", name: "人物归属" },
    { key: "year", name: "年份判断" },
    { key: "regime", name: "政权归属" },
    { key: "idiom", name: "成语溯源" },
    { key: "eventPeople", name: "事件人物" },
    { key: "detail", name: "细节记忆" },
    { key: "domain", name: "领域归类" },
    { key: "personRole", name: "字与身份" },
    { key: "achievement", name: "成就匹配" },
    { key: "personRegime", name: "人物势力" },
    { key: "journeyNext", name: "行迹推断" },
    { key: "journeyWho", name: "行迹归属" }
  ];
  var domains = A.domains || [];
  var activeTypes = TYPES.map(function (t) { return t.key; });
  var wrongMode = false;

  var STORE = "history-quiz-state";
  var state = load();
  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(STORE));
      if (s && typeof s.correct === "number") return s;
    } catch (e) {}
    return { correct: 0, total: 0, streak: 0, best: 0, wrong: [] };
  }
  function save() { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) {} }

  var currentQuestions = [];

  /* ---------- 辅助 ---------- */
  function pick(arr, n) { return shuffle(arr).slice(0, n); }
  function sampleOptions(correctVal, pool, n, keyFn) {
    keyFn = keyFn || function (x) { return x; };
    var opts = [correctVal];
    var others = shuffle(pool.filter(function (x) { return keyFn(x) !== keyFn(correctVal); }));
    for (var i = 0; i < others.length && opts.length < n; i++) opts.push(others[i]);
    return shuffle(opts);
  }
  function evById(id) { return events.filter(function (e) { return e.id === id; })[0]; }

  /* ---------- 题目生成器 ---------- */
  function genSequence() {
    var candidates = events.filter(function (e) { return e.year >= 184; });
    var group = pick(candidates, 5).sort(function (a, b) { return a.year - b.year; });
    var correctSeq = group.map(function (e) { return e.title; });
    var shuffled = shuffle(correctSeq.slice());
    return {
      type: "sequence", badge: "排列 5 项",
      stem: '请将以下事件按<b class="highlight">发生先后</b>排序：',
      seq: shuffled, answerSeq: correctSeq,
      explain: "正确顺序：" + group.map(function (e) { return yl(e.year) + " " + e.title; }).join(" → "),
      detail: group[2]
    };
  }

  function genCause() {
    var pool = events.filter(function (e) { return e.cause && e.cause.length; });
    if (!pool.length) return null;
    var ev = pick(pool, 1)[0];
    var correct = ev.cause[0];
    var titlePool = events.map(function (e) { return e.title; });
    var opts = sampleOptions(correct, titlePool, 4);
    return {
      type: "cause", badge: esc(ev.regime),
      stem: '事件「<b class="highlight">' + esc(ev.title) + '</b>」的直接前置事件是？',
      options: opts.map(function (o) { return String(o); }), answer: correct,
      explain: esc(ev.title) + "（" + yl(ev.year) + "）由「" + esc(correct) + "」直接引发。" + ev.hook,
      detail: ev
    };
  }

  function genPersonEvent() {
    var pool = people.filter(function (p) {
      return events.filter(function (e) { return (e.people || []).indexOf(p.name) >= 0; }).length >= 2;
    });
    if (!pool.length) return null;
    var p = pick(pool, 1)[0];
    var joined = events.filter(function (e) { return (e.people || []).indexOf(p.name) >= 0; });
    var correct = pick(joined, 1)[0];
    var opts = sampleOptions(correct.title, events.map(function (e) { return e.title; }), 4);
    return {
      type: "personEvent", badge: "字 " + esc(p.zi),
      stem: '下列哪一事件<b class="highlight">' + esc(p.name) + '</b>亲身参与？',
      options: opts.map(function (o) { return String(o); }), answer: correct.title,
      explain: esc(p.name) + "参与了「" + esc(correct.title) + "」等 " + joined.length + " 个事件。" + esc(p.achievement),
      detail: correct, person: p.name
    };
  }

  function genYear() {
    var ev = pick(events, 1)[0];
    var years = events.map(function (e) { return e.year; });
    var opts = sampleOptions(ev.year, years, 4);
    return {
      type: "year", badge: esc(ev.regime),
      stem: '「<b class="highlight">' + esc(ev.title) + '</b>」发生在哪一年？',
      options: opts.map(function (y) { return yl(y) + " 年"; }).map(String),
      optionValues: opts, answer: ev.year, answerIndex: opts.indexOf(ev.year),
      explain: esc(ev.title) + "发生于 " + yl(ev.year) + " 年。" + ev.hook,
      detail: ev
    };
  }

  function genRegime() {
    var ev = pick(events, 1)[0];
    var regimes = A.REGIMES.map(function (r) { return r.key; });
    var opts = sampleOptions(ev.regime, regimes, 4);
    return {
      type: "regime", badge: yl(ev.year) + " 年",
      stem: '「<b class="highlight">' + esc(ev.title) + '</b>」在史脉中归入哪条政权泳道？',
      options: opts.map(String), answer: ev.regime,
      explain: esc(ev.title) + "属于「" + esc(ev.regime) + "」泳道。" + ev.significance,
      detail: ev
    };
  }

  function genIdiom() {
    var pool = events.filter(function (e) { return e.idioms && e.idioms.length; });
    if (!pool.length) return null;
    var ev = pick(pool, 1)[0];
    var idiom = pick(ev.idioms, 1)[0];
    var opts = sampleOptions(ev.title, events.map(function (e) { return e.title; }), 4);
    return {
      type: "idiom", badge: "成语",
      stem: '成语「<b class="highlight">' + esc(idiom) + '</b>」源自下列哪一事件？',
      options: opts.map(String), answer: ev.title,
      explain: "「" + esc(idiom) + "」与「" + esc(ev.title) + "」相关。" + ev.hook,
      detail: ev
    };
  }

  function genEventPeople() {
    var pool = events.filter(function (e) { return e.people && e.people.length >= 3; });
    if (!pool.length) return null;
    var ev = pick(pool, 1)[0];
    var correct = ev.people[0];
    var namePool = people.map(function (p) { return p.name; });
    var opts = sampleOptions(correct, namePool, 4);
    return {
      type: "eventPeople", badge: yl(ev.year) + " · " + esc(ev.category),
      stem: '「<b class="highlight">' + esc(ev.title) + '</b>」的关键人物不包括下列哪位之外的？<br><span style="font-size:12px;color:var(--text-dim)">（选出实际参与的一位）</span>',
      options: opts.map(String), answer: correct,
      explain: esc(ev.title) + "的关键人物：" + ev.people.join("、") + "。",
      detail: ev
    };
  }

  function genDetail() {
    var pool = events.filter(function (e) { return e.location && e.category; });
    if (!pool.length) return null;
    var ev = pick(pool, 1)[0];
    var modes = ["location", "category"];
    var mode = pick(modes, 1)[0];
    if (mode === "location") {
      var opts = sampleOptions(ev.location, events.map(function (e) { return e.location; }), 4);
      return {
        type: "detail", badge: "地点",
        stem: '「<b class="highlight">' + esc(ev.title) + '</b>」发生在哪里？',
        options: opts.map(String), answer: ev.location,
        explain: esc(ev.title) + "发生于" + esc(ev.location) + "。" + ev.hook,
        detail: ev
      };
    } else {
      var cats = events.map(function (e) { return e.category; }).filter(function (v, i, a) { return a.indexOf(v) === i; });
      var opts2 = sampleOptions(ev.category, cats, Math.min(4, cats.length));
      return {
        type: "detail", badge: "事件类型",
        stem: '「<b class="highlight">' + esc(ev.title) + '</b>」属于哪类事件？',
        options: opts2.map(String), answer: ev.category,
        explain: esc(ev.title) + "属于「" + esc(ev.category) + "」类事件。" + ev.significance,
        detail: ev
      };
    }
  }

  /* ---------- 扩充题型 ---------- */
  function genDomain() {
    // 领域归类：某事件属于政治/军事/经济/科技/文化哪条经纬
    var pool = events.filter(function (e) { return e.domain; });
    if (!pool.length) return null;
    var ev = pick(pool, 1)[0];
    var allDomains = domains.length ? domains.map(function (d) { return d.key; }) : ["政治", "军事", "经济", "科技", "文化"];
    var opts = sampleOptions(ev.domain, allDomains, Math.min(5, allDomains.length));
    return {
      type: "domain", badge: yl(ev.year) + " 年 · " + esc(ev.regime),
      stem: '「<b class="highlight">' + esc(ev.title) + '</b>」属于文明经纬中的哪条领域？',
      options: opts.map(String), answer: ev.domain,
      explain: "「" + esc(ev.title) + "」归入「" + esc(ev.domain) + "」领域。" + ev.significance,
      detail: ev
    };
  }

  function genPersonRole() {
    // 字与身份：给出字或角色，问是哪位人物（考人物辨识）
    var pool = people.filter(function (p) { return p.zi && p.role; });
    if (!pool.length) return null;
    var p = pick(pool, 1)[0];
    var opts = sampleOptions(p.name, people.map(function (x) { return x.name; }), 4);
    return {
      type: "personRole", badge: "字 · " + esc(p.zi),
      stem: '字<b class="highlight">' + esc(p.zi) + '</b>，人称「' + esc(p.role.split(" · ")[0]) + '」的是哪位人物？',
      options: opts.map(String), answer: p.name,
      explain: esc(p.name) + "，字" + esc(p.zi) + "，" + esc(p.role) + "。" + esc(p.achievement),
      person: p.name
    };
  }

  function genAchievement() {
    // 成就匹配：给出成就描述，问属于谁
    var pool = people.filter(function (p) { return p.achievement && p.achievement.length > 6; });
    if (!pool.length) return null;
    var p = pick(pool, 1)[0];
    var ach = p.achievement.split("、")[0];
    var opts = sampleOptions(p.name, people.map(function (x) { return x.name; }), 4);
    return {
      type: "achievement", badge: esc(p.domain || p.regime),
      stem: '「<b class="highlight">' + esc(ach) + '</b>」主要归功于下列哪位人物？',
      options: opts.map(String), answer: p.name,
      explain: esc(p.name) + "的主要成就：" + esc(p.achievement) + "。",
      person: p.name
    };
  }

  function genPersonRegime() {
    // 人物势力：某人物属于魏蜀吴哪一方
    var pool = people.filter(function (p) { return ["魏", "蜀", "吴", "西晋", "东汉末"].indexOf(p.regime) >= 0; });
    if (!pool.length) return null;
    var p = pick(pool, 1)[0];
    var allRegimes = A.REGIMES.map(function (r) { return r.key; });
    var opts = sampleOptions(p.regime, allRegimes, Math.min(5, allRegimes.length));
    return {
      type: "personRegime", badge: "字 " + esc(p.zi || "—"),
      stem: '人物「<b class="highlight">' + esc(p.name) + '</b>」主要属于哪一方势力？',
      options: opts.map(String), answer: p.regime,
      explain: esc(p.name) + "（字" + esc(p.zi || "—") + "）属于「" + esc(p.regime) + "」，" + esc(p.role) + "。" + esc(p.achievement),
      person: p.name
    };
  }

  /* ---------- 行迹联动题（基于 1116 个可考站点，零新增史料） ---------- */
  var QJ = window.QUIZ_JOURNEY || { figures: [] };
  var QJ_POOL = QJ.figures.filter(function (f) { return f.deep || f.steps.length >= 8; });
  var ALL_MODERN = [];
  QJ.figures.forEach(function (f) {
    f.steps.forEach(function (s) { if (s[2] && ALL_MODERN.indexOf(s[2]) < 0) ALL_MODERN.push(s[2]); });
  });

  function genJourneyNext() {
    if (!QJ_POOL.length) return null;
    var f = pick(QJ_POOL, 1)[0];
    var i = Math.floor(Math.random() * (f.steps.length - 1));
    var s = f.steps[i], nx = f.steps[i + 1];
    var pool = ALL_MODERN.filter(function (c) { return c !== nx[2] && c !== s[2]; });
    var opts = shuffle([nx[2]].concat(pick(pool, 3)));
    var place = f.modern || s[1] === s[2] ? esc(s[2]) : esc(s[1]) + "（今 " + esc(s[2]) + "）";
    return {
      type: "journeyNext", badge: "下一站",
      stem: esc(f.name) + "在 " + yl(s[0]) + " 年于<b class=\"highlight\">" + place + "</b>「" + esc(s[3]) + "」。按史料记载，他随后去了哪座城？",
      options: opts, answer: nx[2], person: f.name, journeyName: f.name,
      year: s[0], city: s[2],
      explain: "下一站为 " + yl(nx[0]) + " 年「" + esc(nx[3]) + "」· 今 " + esc(nx[2]) +
        (nx[4] ? "；出处：" + esc(nx[4]) : "；据本传编年")
    };
  }

  function genJourneyWho() {
    if (!QJ_POOL.length) return null;
    var f = pick(QJ_POOL, 1)[0];
    var s = pick(f.steps, 1)[0];
    var others = QJ.figures.filter(function (x) { return x.name !== f.name && x.era === f.era; });
    if (others.length < 3) others = QJ.figures.filter(function (x) { return x.name !== f.name; });
    var opts = shuffle([f.name].concat(pick(others, 3).map(function (x) { return x.name; })));
    return {
      type: "journeyWho", badge: "行迹归属",
      stem: yl(s[0]) + " 年，有人在<b class=\"highlight\">今 " + esc(s[2]) + "</b>「" + esc(s[3]) + "」。这是谁的一生行迹？",
      options: opts, answer: f.name, person: f.name, journeyName: f.name,
      year: s[0], city: s[2],
      explain: esc(f.name) + "，" + yl(s[0]) + " 年于 " + esc(s[1]) + "（今 " + esc(s[2]) + "）· " + esc(s[3]) +
        (s[4] ? "；出处：" + esc(s[4]) : "")
    };
  }

  var GENERATORS = {
    sequence: genSequence, cause: genCause, personEvent: genPersonEvent, year: genYear,
    regime: genRegime, idiom: genIdiom, eventPeople: genEventPeople, detail: genDetail,
    domain: genDomain, personRole: genPersonRole, achievement: genAchievement, personRegime: genPersonRegime,
    journeyNext: genJourneyNext, journeyWho: genJourneyWho
  };

  function generateQuestions(n) {
    var qs = [];
    var keys = TYPES.filter(function (t) { return activeTypes.indexOf(t.key) >= 0; }).map(function (t) { return t.key; });
    if (!keys.length) keys = ["year"];
    var guard = 0;
    while (qs.length < n && guard < 200) {
      guard++;
      var type = keys[qs.length % keys.length];
      var q = GENERATORS[type]();
      if (q) { q.uid = type + "-" + qs.length + "-" + Math.random().toString(36).slice(2, 6); qs.push(q); }
    }
    return qs;
  }

  /* ---------- 渲染 ---------- */
  function render() {
    renderTypeChips();
    if (wrongMode) {
      currentQuestions = state.wrong.map(wrapWrong).filter(Boolean);
      wrongMode = false;
    } else if (!currentQuestions.length) {
      currentQuestions = generateQuestions(16);
    }
    renderQuestions();
    updateScore();
  }

  function wrapWrong(w) {
    // 错题存的是题面快照，简单重建为只读题干卡
    return {
      type: w.type, badge: "错题回顾",
      stem: esc(w.stem), options: w.options || [], answer: w.answer,
      explain: w.explain, detail: w.detail, person: w.person,
      journeyName: w.journeyName, year: w.year,
      uid: "wrong-" + Math.random().toString(36).slice(2, 6),
      isWrong: true
    };
  }

  function renderTypeChips() {
    var box = byId("quiz-type-filters");
    if (!box) return;
    box.innerHTML = "";
    TYPES.forEach(function (t) {
      var chip = document.createElement("div");
      chip.className = "type-chip" + (activeTypes.indexOf(t.key) >= 0 ? " active" : "");
      chip.textContent = t.name;
      chip.addEventListener("click", function () {
        var i = activeTypes.indexOf(t.key);
        if (i >= 0) {
          if (activeTypes.length === 1) return;
          activeTypes.splice(i, 1); chip.classList.remove("active");
        } else { activeTypes.push(t.key); chip.classList.add("active"); }
        newBatch();
      });
      box.appendChild(chip);
    });
  }

  function typeName(key) {
    var t = TYPES.filter(function (x) { return x.key === key; })[0];
    return t ? t.name : key;
  }

  function renderQuestions() {
    var list = byId("quiz-list");
    if (!list) return;
    if (!currentQuestions.length) {
      list.innerHTML = '<div class="wrongbook-empty">当前没有题目</div>';
      return;
    }
    var html = "";
    currentQuestions.forEach(function (q, idx) {
      html += '<div class="qcard" data-uid="' + esc(q.uid) + '" style="animation-delay:' + (idx * 40) + 'ms">' +
        '<div class="qcard-head"><span class="qtype">' + esc(typeName(q.type)) + '</span>' +
        '<span class="qbadge">' + esc(q.badge) + '</span></div>' +
        '<p class="qstem">' + q.stem + '</p>';
      if (q.type === "sequence") {
        html += '<div class="qsorted">';
        q.seq.forEach(function (s, i) {
          html += '<div class="sort-item" data-sort="' + esc(s) + '">' +
            '<span class="sort-num">' + (i + 1) + '</span><span>' + esc(s) + '</span>' +
            '<span class="sort-up" data-dir="up">▲</span><span class="sort-down" data-dir="down">▼</span></div>';
        });
        html += '</div><button class="qbtn-confirm">确认排序</button>';
      } else {
        html += '<div class="qoptions">';
        var letters = "ABCD";
        q.options.forEach(function (o, i) {
          html += '<div class="qopt" data-opt="' + esc(o) + '">' +
            '<span class="opt-key">' + letters[i] + '</span><span>' + esc(o) + '</span></div>';
        });
        html += '</div>';
      }
      html += '</div>';
    });
    list.innerHTML = html;
    bindQuestionCards();
  }

  function bindQuestionCards() {
    currentQuestions.forEach(function (q) {
      var card = document.querySelector('.qcard[data-uid="' + cssEscape(q.uid) + '"]');
      if (!card) return;
      if (q.type === "sequence") {
        var items = Array.prototype.slice.call(card.querySelectorAll(".sort-item"));
        items.forEach(function (it) {
          var up = it.querySelector(".sort-up"), down = it.querySelector(".sort-down");
          up.addEventListener("click", function () { moveSort(card, it, -1); });
          down.addEventListener("click", function () { moveSort(card, it, 1); });
        });
        card.querySelector(".qbtn-confirm").addEventListener("click", function () {
          var order = Array.prototype.slice.call(card.querySelectorAll(".sort-item")).map(function (x) { return x.getAttribute("data-sort"); });
          var correct = JSON.stringify(order) === JSON.stringify(q.answerSeq);
          answerCard(q, card, correct, order.join(" → "));
        });
      } else {
        card.querySelectorAll(".qopt").forEach(function (opt) {
          opt.addEventListener("click", function () {
            if (card.classList.contains("correct") || card.classList.contains("wrong")) return;
            var chosen = opt.getAttribute("data-opt");
            var correct = chosen === q.answer;
            answerCard(q, card, correct, chosen);
          });
        });
      }
    });
  }

  function moveSort(card, item, dir) {
    var parent = item.parentNode;
    var idx = Array.prototype.slice.call(parent.children).indexOf(item);
    var target = idx + dir;
    if (target < 0 || target >= parent.children.length) return;
    if (dir < 0) parent.insertBefore(item, parent.children[idx - 1]);
    else parent.insertBefore(parent.children[idx + 1], item);
    Array.prototype.slice.call(parent.children).forEach(function (el, i) {
      el.querySelector(".sort-num").textContent = i + 1;
    });
  }

  function answerCard(q, card, correct, chosen) {
    // 标记选项
    if (q.type === "sequence") {
      card.querySelectorAll(".sort-item").forEach(function (it, i) {
        it.style.borderColor = q.answerSeq[i] === it.getAttribute("data-sort") ? "var(--shu)" : "var(--accent)";
      });
    } else {
      card.querySelectorAll(".qopt").forEach(function (opt) {
        var v = opt.getAttribute("data-opt");
        opt.classList.add("answered");
        if (v === q.answer) { opt.classList.add("right"); opt.classList.add("chosen"); opt.insertAdjacentHTML("beforeend", '<span class="opt-mark">✓</span>'); }
        else if (v === chosen) { opt.classList.add("wrongopt"); opt.classList.add("chosen"); opt.insertAdjacentHTML("beforeend", '<span class="opt-mark">✕</span>'); }
      });
    }
    // 解析
    var explain = document.createElement("div");
    explain.className = "qexplain";
    var evPeople = (q.detail && q.detail.people) || [];
    var linked = q.journeyName || q.person || evPeople[0] || "";
    var jUrl = window.NavHub && linked ? window.NavHub.personUrl(linked) : "";
    var qYear = q.year != null ? q.year : (q.detail && q.detail.year);
    var linkHtml = "";
    if (jUrl) {
      linkHtml = '<div class="q-journey-link"><a class="jr-xlink" href="' + esc(jUrl) + '">◈ 去地图看 ' +
        esc(linked) + ' 的一生行迹 ↗</a>' +
        (qYear != null ? '<a class="jr-xlink" href="journey.html?go=slice:' + qYear + '">◈ 看 ' + yl(qYear) + ' 年横切面 ↗</a>' : "") +
        "</div>";
    } else if (qYear != null) {
      linkHtml = '<div class="q-journey-link"><a class="jr-xlink" href="journey.html?go=slice:' + qYear +
        '">◈ 去地图看 ' + yl(qYear) + ' 年天下 ↗</a></div>';
    }
    explain.innerHTML = (correct ? '<b>✓ 答对了</b>' : '<b>✕ 答错了</b> · 你选：' + esc(chosen)) +
      '<br>' + q.explain +
      (q.detail ? ' · <a href="#" class="q-open" style="color:var(--gold)">查看事件 ↗</a>' :
       (q.person ? ' · <a href="#" class="q-open" style="color:var(--gold)">查看人物 ↗</a>' : '')) +
      linkHtml;
    card.appendChild(explain);
    card.classList.add(correct ? "correct" : "wrong");
    var open = explain.querySelector(".q-open");
    if (open) open.addEventListener("click", function (e) {
      e.preventDefault();
      if (q.detail) A.openEvent(q.detail.title);
      else if (q.person) { A.switchView("network"); A.showPerson(q.person); }
    });
    // 计分
    state.total++;
    if (correct) {
      state.correct++; state.streak++;
      state.best = Math.max(state.best, state.streak);
    } else {
      state.streak = 0;
      state.wrong.push({
        type: q.type, stem: q.stem.replace(/<[^>]+>/g, ""), options: q.options || [],
        answer: q.answer, explain: q.explain, detail: q.detail ? q.detail.title : null,
        person: q.person || null, journeyName: linked || null,
        year: qYear != null ? qYear : null
      });
      if (state.wrong.length > 30) state.wrong = state.wrong.slice(-30);
    }
    save();
    updateScore();
  }

  function updateScore() {
    var acc = byId("accuracy"), ok = byId("score-correct"), tot = byId("score-total"),
      streak = byId("score-streak"), ring = byId("ring-fg"), wc = byId("wrong-count");
    if (!acc) return;
    ok.textContent = state.correct;
    tot.textContent = state.total;
    streak.textContent = state.streak + (state.best ? "" : "");
    if (wc) wc.textContent = state.wrong.length;
    var rate = state.total ? Math.round(state.correct / state.total * 100) : 0;
    acc.textContent = state.total ? rate + "%" : "—";
    if (ring) ring.style.strokeDashoffset = String(327 - 327 * rate / 100);
  }

  function newBatch() {
    currentQuestions = generateQuestions(16);
    renderQuestions();
  }

  function cssEscape(s) { return String(s).replace(/[^\w\u4e00-\u9fa5-]/g, "\\$&"); }

  /* ---------- 事件绑定 ---------- */
  function bindControls() {
    var nb = byId("btn-newquiz");
    if (nb) nb.addEventListener("click", newBatch);
    var wb = byId("btn-wrongbook");
    if (wb) wb.addEventListener("click", function () {
      if (!state.wrong.length) {
        var list = byId("quiz-list");
        list.innerHTML = '<div class="wrongbook-empty">错题本是空的，先去做题吧</div>';
        return;
      }
      wrongMode = true; render();
    });
    var rs = byId("btn-reset-score");
    if (rs) rs.addEventListener("click", function () {
      if (!confirm("确定重置全部战绩和错题本？")) return;
      state = { correct: 0, total: 0, streak: 0, best: 0, wrong: [] };
      save(); currentQuestions = []; render();
    });
  }

  bindControls();

  window.QuizApp = {
    render: function () {
      renderTypeChips();
      if (!currentQuestions.length) currentQuestions = generateQuestions(16);
      renderQuestions();
      updateScore();
    },
    // 朝代切换后重新绑定数据源并重置本批题目
    refreshData: function () {
      events = A.events || [];
      people = A.people || [];
      domains = A.domains || [];
      currentQuestions = [];
    }
  };
})();
