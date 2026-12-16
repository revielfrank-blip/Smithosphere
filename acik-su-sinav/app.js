(() => {
  "use strict";

  // ---------- helpers ----------
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const app = $("#app");
  const LETTERS = ["A", "B", "C", "D", "E"];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const lower = (s) => String(s).toLocaleLowerCase("tr");
  const strip = (h) => String(h).replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  const fmtTime = (s) => { s = Math.max(0, Math.round(s)); const m = Math.floor(s / 60); return `${String(m).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; };
  const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return "q" + (h >>> 0).toString(36); };

  const CH = Object.fromEntries(CHAPTERS.map((c) => [c.id, c]));
  QUESTIONS.forEach((q) => { q.id = hash(q.q); });
  const QBYID = Object.fromEntries(QUESTIONS.map((q) => [q.id, q]));

  // ---------- storage ----------
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } },
  };
  let stats = store.get("asy_stats", {});      // id -> {n, c, last}
  let history = store.get("asy_history", []);  // [{t, total, correct, wrong, blank, mode, secs}]
  let quiz = store.get("asy_current", null);   // active quiz
  let lastResult = store.get("asy_last", null);
  let setup = store.get("asy_setup", { chapters: CHAPTERS.map((c) => c.id), count: 20, mode: "practice", smart: true });

  function record(id, ok) {
    const s = stats[id] || { n: 0, c: 0, last: 0 };
    s.n++; if (ok) s.c++; s.last = ok ? 1 : 0;
    stats[id] = s;
    store.set("asy_stats", stats);
  }
  const wrongIds = () => QUESTIONS.filter((q) => stats[q.id] && stats[q.id].last === 0).map((q) => q.id);
  function updateBadge() { const n = wrongIds().length; $("#wrongBadge").textContent = n ? n : ""; }
  const saveQuiz = () => store.set("asy_current", quiz);

  // ---------- router ----------
  let timerHandle = null;
  function route() {
    clearInterval(timerHandle);
    const r = (location.hash || "#home").slice(1).split("/");
    $$("#tabs a").forEach((a) => a.classList.toggle("active", a.dataset.route === r[0]));
    updateBadge();
    window.scrollTo(0, 0);
    if (r[0] === "notes") return renderNotes(r[1]);
    if (r[0] === "quiz") return renderQuiz();
    if (r[0] === "result") return renderResult();
    if (r[0] === "wrong") return renderWrong();
    return renderHome();
  }
  window.addEventListener("hashchange", route);

  // ---------- HOME ----------
  function chapterStats(cid) {
    const qs = QUESTIONS.filter((q) => q.c === cid);
    let seen = 0, n = 0, c = 0;
    qs.forEach((q) => { const s = stats[q.id]; if (s) { seen++; n += s.n; c += s.c; } });
    return { total: qs.length, seen, acc: pct(c, n), attempts: n };
  }

  function renderHome() {
    const seen = QUESTIONS.filter((q) => stats[q.id]).length;
    let n = 0, c = 0; Object.values(stats).forEach((s) => { n += s.n; c += s.c; });
    const wr = wrongIds().length;
    app.innerHTML = `
      <section class="hero">
        <div class="card">
          <span class="tag">OWS · Şubat 2026</span>
          <h1 class="mt">Açık Su Yüzme Kuralları<br>Notlar ve Sınav Hazırlığı</h1>
          <p class="lead">Kural kitabının tamamı ${CHAPTERS.length} bölümde kısa notlara indirildi. ${QUESTIONS.length} soruluk bankadan test çöz, yanlışlarını tekrar et, deneme sınavına gir.</p>
          <div class="row">
            <a class="btn primary lg" href="#notes">Notları oku</a>
            <button class="btn lg" data-quick="practice20">Hızlı test başlat</button>
          </div>
        </div>
        <div class="card quick">
          <h3>Hızlı başla</h3>
          <button class="btn" data-quick="practice20">Çalışma testi <small>20 soru · anında cevap</small></button>
          <button class="btn" data-quick="exam50">Deneme sınavı <small>50 soru · 50 dk</small></button>
          <button class="btn" data-quick="examAll">Tüm banka <small>${QUESTIONS.length} soru · sınav modu</small></button>
          <button class="btn" data-quick="wrong" ${wr ? "" : "disabled"}>Yanlışlarımı çöz <small>${wr} soru</small></button>
          <a class="btn ghost" href="#quiz">Özel test oluştur →</a>
        </div>
      </section>

      <section class="grid g3">
        <div class="card stat"><div class="num">${seen}<span class="muted" style="font-size:18px"> / ${QUESTIONS.length}</span></div><div class="lbl">En az bir kez çözülen soru</div><div class="bar mt"><i style="width:${pct(seen, QUESTIONS.length)}%"></i></div></div>
        <div class="card stat"><div class="num">%${pct(c, n)}</div><div class="lbl">Genel doğruluk (${n} cevap)</div><div class="bar ok mt"><i style="width:${pct(c, n)}%"></i></div></div>
        <div class="card stat"><div class="num">${wr}</div><div class="lbl">Son denemede yanlış yaptığın soru</div></div>
      </section>

      <section class="grid g2 mt2">
        <div class="card">
          <h2>Bölüm bazında ilerleme</h2>
          <p class="muted small">Çubuk: çözülen soru oranı · Yüzde: doğruluk</p>
          ${CHAPTERS.map((ch) => { const s = chapterStats(ch.id); return `
            <div class="chap-row">
              <a class="t" href="#notes/${ch.id}" style="color:inherit;text-decoration:none">${esc(ch.title)}<small>${esc(ch.no)} · ${s.total} soru</small></a>
              <div class="bar"><i style="width:${pct(s.seen, s.total)}%"></i></div>
              <div class="pct">${s.attempts ? "%" + s.acc : "–"}</div>
            </div>`; }).join("")}
        </div>
        <div class="card">
          <h2>Son sınavlar</h2>
          ${history.length ? `
            <table class="hist">
              <tr><th>Tarih</th><th>Mod</th><th>Doğru</th><th>Puan</th></tr>
              ${history.slice(-10).reverse().map((h) => `
                <tr><td>${new Date(h.t).toLocaleString("tr-TR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</td>
                <td>${h.mode === "exam" ? "Sınav" : "Çalışma"}</td>
                <td>${h.correct}/${h.total}</td>
                <td><b>${pct(h.correct, h.total)}</b></td></tr>`).join("")}
            </table>
            <div class="row mt"><button class="btn ghost danger small" id="resetAll">İlerlemeyi sıfırla</button></div>
          ` : `<div class="empty">Henüz test çözmedin.<br><br><button class="btn primary" data-quick="practice20">İlk testi başlat</button></div>`}
        </div>
      </section>`;
    bindQuick();
    const r = $("#resetAll");
    if (r) r.onclick = () => {
      if (!confirm("Tüm ilerleme, istatistik ve sınav geçmişi silinsin mi?")) return;
      stats = {}; history = []; quiz = null; lastResult = null;
      ["asy_stats", "asy_history", "asy_current", "asy_last"].forEach((k) => localStorage.removeItem(k));
      route();
    };
  }

  function bindQuick() {
    $$("[data-quick]").forEach((b) => b.onclick = () => {
      const k = b.dataset.quick;
      const all = CHAPTERS.map((c) => c.id);
      if (k === "practice20") startQuiz({ chapters: all, count: 20, mode: "practice", smart: true });
      if (k === "exam50") startQuiz({ chapters: all, count: 50, mode: "exam", smart: false });
      if (k === "examAll") startQuiz({ chapters: all, count: 0, mode: "exam", smart: false });
      if (k === "wrong") startQuiz({ ids: wrongIds(), mode: "practice" });
    });
  }

  // ---------- NOTES ----------
  function renderNotes(focus) {
    const allKeys = CHAPTERS.flatMap((c) => c.keys.map((k) => [k[0], k[1], c.no]));
    app.innerHTML = `
      <div class="row no-print" style="margin-bottom:6px">
        <div><h1>Kısa Notlar</h1><p class="lead" style="margin:0">Kural kitabının sınava yönelik özeti. Kalın yazılanlar sık sorulan sayı ve kurallardır.</p></div>
        <span class="spacer"></span>
        <button class="btn" onclick="window.print()">Yazdır / PDF</button>
      </div>
      <div class="notes-layout mt">
        <aside class="card toc no-print">
          <input class="search" id="noteSearch" placeholder="Notlarda ara… (ör. 1.40, wetsuit)" autocomplete="off">
          <div class="mt">
            <a href="#notes/cheat"><b>Hızlı sayılar tablosu</b></a>
            ${CHAPTERS.map((c) => `<a href="#notes/${c.id}"><span>${esc(c.no)}</span>${esc(c.title)}</a>`).join("")}
          </div>
        </aside>
        <div id="noteList">
          <section class="card note-card" id="n-cheat">
            <header><span class="tag">ÖZET</span><h2 style="margin:0">Hızlı Sayılar Tablosu</h2></header>
            <table class="cheat">${allKeys.map((k) => `<tr><td>${esc(k[0])} <span class="muted small">(${esc(k[2])})</span></td><td>${esc(k[1])}</td></tr>`).join("")}</table>
          </section>
          ${CHAPTERS.map((c) => `
            <section class="card note-card" id="n-${c.id}" data-cid="${c.id}">
              <header><span class="tag">${esc(c.no)}</span><h2 style="margin:0">${esc(c.title)}</h2><span class="spacer"></span>
                <button class="btn ghost small no-print" data-test="${c.id}">Bu bölümden test →</button></header>
              <ul>${c.notes.map((n) => `<li>${n}</li>`).join("")}</ul>
              <div class="keys">${c.keys.map((k) => `<span class="key">${esc(k[0])}: <b>${esc(k[1])}</b></span>`).join("")}</div>
            </section>`).join("")}
          <div class="empty" id="noHit" hidden>Eşleşen not bulunamadı.</div>
        </div>
      </div>`;
    $$("[data-test]").forEach((b) => b.onclick = () => startQuiz({ chapters: [b.dataset.test], count: 0, mode: "practice", smart: true }));
    $$(".toc a").forEach((a) => a.onclick = (e) => {
      e.preventDefault();
      const id = a.getAttribute("href").split("/")[1];
      const el = $("#n-" + id); if (el) el.scrollIntoView({ behavior: "smooth" });
      window.history.replaceState(null, "", a.getAttribute("href"));
    });
    $("#noteSearch").oninput = (e) => {
      const q = lower(e.target.value.trim());
      let any = false;
      $$(".note-card[data-cid]").forEach((card) => {
        const lis = $$("li", card);
        let hit = 0;
        lis.forEach((li) => { const m = !q || lower(strip(li.innerHTML)).includes(q); li.hidden = !m; if (m) hit++; });
        const titleHit = q && lower(card.querySelector("h2").textContent).includes(q);
        if (titleHit) lis.forEach((li) => (li.hidden = false));
        card.hidden = !(hit || titleHit);
        if (!card.hidden) any = true;
      });
      $("#n-cheat").hidden = !!q;
      $("#noHit").hidden = any || !q;
    };
    if (focus) setTimeout(() => { const el = $("#n-" + focus); if (el) el.scrollIntoView(); }, 0);
  }

  // ---------- QUIZ ----------
  function pickQuestions(opts) {
    if (opts.ids) return shuffle(opts.ids);
    let pool = QUESTIONS.filter((q) => opts.chapters.includes(q.c));
    if (opts.smart) {
      // önce hiç görülmemiş, sonra son cevabı yanlış olan, sonra diğerleri
      const score = (q) => { const s = stats[q.id]; if (!s) return 0; if (s.last === 0) return 1; return 2 + s.c / Math.max(1, s.n); };
      pool = shuffle(pool).sort((a, b) => score(a) - score(b));
      const n = opts.count && opts.count < pool.length ? opts.count : pool.length;
      return shuffle(pool.slice(0, n).map((q) => q.id));
    }
    pool = shuffle(pool);
    const n = opts.count && opts.count < pool.length ? opts.count : pool.length;
    return pool.slice(0, n).map((q) => q.id);
  }

  function startQuiz(opts) {
    const ids = pickQuestions(opts);
    if (!ids.length) { alert("Seçilen ölçütlere uyan soru yok."); return; }
    quiz = {
      mode: opts.mode,
      items: ids.map((id) => ({ id, order: shuffle(QBYID[id].o.map((_, i) => i)), ans: null, flag: false, checked: false })),
      idx: 0,
      startedAt: Date.now(),
      endAt: opts.mode === "exam" ? Date.now() + ids.length * 60 * 1000 : null,
    };
    saveQuiz();
    if (location.hash === "#quiz") route(); else location.hash = "#quiz";
  }

  function renderQuiz() {
    if (!quiz) return renderSetup();
    if (quiz.endAt && Date.now() >= quiz.endAt) return finishQuiz();
    const it = quiz.items[quiz.idx];
    const q = QBYID[it.id];
    if (!q) { quiz = null; saveQuiz(); return renderSetup(); }
    const total = quiz.items.length;
    const answered = quiz.items.filter((x) => x.ans !== null).length;
    const practice = quiz.mode === "practice";
    const showFb = practice && it.checked;

    app.innerHTML = `
      <div class="card">
        <div class="qhead">
          <span class="tag">${esc(CH[q.c].no)}</span>
          <b>Soru ${quiz.idx + 1} / ${total}</b>
          <span class="muted small">${practice ? "Çalışma modu" : "Sınav modu"} · ${answered} cevaplandı</span>
          <span class="spacer"></span>
          ${quiz.endAt ? `<span class="timer" id="timer">--:--</span>` : ""}
          <button class="btn ghost small" id="quitBtn">Bitir</button>
        </div>
        <div class="progress"><i style="width:${pct(quiz.idx + 1, total)}%"></i></div>
        <div class="qtext">${esc(q.q)}</div>
        <div class="opts">
          ${it.order.map((oi, di) => {
            let cls = "";
            if (showFb) { if (oi === 0) cls = "right"; else if (it.ans === di) cls = "wrong"; }
            else if (it.ans === di) cls = "sel";
            return `<button class="opt ${cls}" data-di="${di}" ${showFb ? "disabled" : ""}><span class="L">${LETTERS[di]}</span><span>${esc(q.o[oi])}</span></button>`;
          }).join("")}
        </div>
        ${showFb ? (() => { const ok = it.order[it.ans] === 0; return `
          <div class="explain ${ok ? "ok" : "bad"}">
            <b>${ok ? "Doğru!" : "Yanlış."}</b> ${ok ? "" : `Doğru cevap: <b>${LETTERS[it.order.indexOf(0)]}</b>. `}${esc(q.e)}
            <div class="ref">Kaynak: ${esc(q.r)} · <a href="#notes/${q.c}">Notu aç</a></div>
          </div>`; })() : ""}
        <div class="qnav">
          <button class="btn" id="prevBtn" ${quiz.idx === 0 ? "disabled" : ""}>← Önceki</button>
          ${!practice ? `<button class="btn ghost" id="flagBtn">${it.flag ? "★ İşaretli" : "☆ İşaretle"}</button>` : ""}
          <span class="spacer"></span>
          ${quiz.idx < total - 1
            ? `<button class="btn ${practice && !it.checked ? "" : "primary"}" id="nextBtn">${practice && !it.checked ? "Atla →" : "Sonraki →"}</button>`
            : `<button class="btn primary" id="finishBtn">${practice ? "Sonuçları gör" : "Sınavı bitir"}</button>`}
        </div>
        ${!practice ? `<div class="palette">${quiz.items.map((x, i) => `<button data-go="${i}" class="${x.ans !== null ? "ans" : ""} ${i === quiz.idx ? "cur" : ""} ${x.flag ? "flag" : ""}">${i + 1}</button>`).join("")}</div>` : ""}
        <p class="kbd mt">Klavye: <kbd>A</kbd>–<kbd>D</kbd> seç · <kbd>Enter</kbd> sonraki · <kbd>←</kbd> <kbd>→</kbd> gezin${practice ? "" : " · <kbd>F</kbd> işaretle"}</p>
      </div>`;

    $$(".opt").forEach((b) => b.onclick = () => choose(+b.dataset.di));
    const go = (i) => { quiz.idx = Math.max(0, Math.min(total - 1, i)); saveQuiz(); renderQuiz(); };
    $("#prevBtn").onclick = () => go(quiz.idx - 1);
    const nb = $("#nextBtn"); if (nb) nb.onclick = () => go(quiz.idx + 1);
        const fb = $("#finishBtn"); if (fb) fb.onclick = () => confirmFinish();
    const fl = $("#flagBtn"); if (fl) fl.onclick = () => { it.flag = !it.flag; saveQuiz(); renderQuiz(); };
    $("#quitBtn").onclick = () => confirmFinish();
    $$("[data-go]").forEach((b) => b.onclick = () => go(+b.dataset.go));

    if (quiz.endAt) {
      const tick = () => {
        const left = (quiz.endAt - Date.now()) / 1000;
        const t = $("#timer"); if (!t) return clearInterval(timerHandle);
        t.textContent = "⏱ " + fmtTime(left);
        t.classList.toggle("low", left < 120);
        if (left <= 0) { clearInterval(timerHandle); finishQuiz(); }
      };
      tick(); clearInterval(timerHandle); timerHandle = setInterval(tick, 1000);
    }

    function choose(di) {
      if (practice && it.checked) return;
      it.ans = di; saveQuiz();
      if (practice) check(); else renderQuiz();
    }
    function check() {
      if (it.ans === null || it.checked) return;
      it.checked = true;
      record(it.id, it.order[it.ans] === 0);
      saveQuiz(); updateBadge(); renderQuiz();
    }
  }

  function confirmFinish() {
    const blank = quiz.items.filter((x) => x.ans === null).length;
    const msg = quiz.mode === "exam"
      ? (blank ? `${blank} boş soru var. Sınavı bitirmek istiyor musun?` : "Sınavı bitirmek istiyor musun?")
      : "Testi bitirip sonuçları görmek istiyor musun?";
    if (confirm(msg)) finishQuiz();
  }

  function finishQuiz() {
    clearInterval(timerHandle);
    const items = quiz.items.map((it) => {
      const ok = it.ans !== null && it.order[it.ans] === 0;
      if (quiz.mode === "exam") record(it.id, ok);
      else if (!it.checked && it.ans !== null) record(it.id, ok);
      return { id: it.id, order: it.order, ans: it.ans, ok };
    });
    const correct = items.filter((x) => x.ok).length;
    const blank = items.filter((x) => x.ans === null).length;
    const wrong = items.length - correct - blank;
    const secs = Math.round((Date.now() - quiz.startedAt) / 1000);
    lastResult = { mode: quiz.mode, items, correct, wrong, blank, total: items.length, secs, t: Date.now() };
    history.push({ t: lastResult.t, total: items.length, correct, wrong, blank, mode: quiz.mode, secs });
    if (history.length > 100) history = history.slice(-100);
    store.set("asy_history", history);
    store.set("asy_last", lastResult);
    quiz = null; saveQuiz();
    if (location.hash === "#result") route(); else location.hash = "#result";
  }

  function renderResult() {
    const r = lastResult;
    if (!r) { location.hash = "#quiz"; return; }
    const p = pct(r.correct, r.total);
    const net = (r.correct - r.wrong / 4).toFixed(2);
    const color = p >= 85 ? "var(--ok)" : p >= 60 ? "var(--brand)" : "var(--bad)";
    const verdict = p >= 85 ? "Harika, sınava hazırsın." : p >= 70 ? "İyi gidiyorsun; yanlışlarını tekrar et." : p >= 50 ? "Orta seviye. Zayıf bölümlerin notlarını tekrar oku." : "Notları baştan okuyup bölüm bölüm test çözmeni öneririm.";
    const byCh = {};
    r.items.forEach((x) => { const c = QBYID[x.id]?.c; if (!c) return; byCh[c] = byCh[c] || { t: 0, c: 0 }; byCh[c].t++; if (x.ok) byCh[c].c++; });
    const wrongItems = r.items.filter((x) => !x.ok);

    app.innerHTML = `
      <div class="card">
        <div class="score">
          <div class="ring" style="--p:${p};--c:${color}"><div>%${p}</div></div>
          <div>
            <h1>${r.mode === "exam" ? "Sınav sonucu" : "Test sonucu"}</h1>
            <p class="lead" style="margin-bottom:10px">${verdict}</p>
            <div class="row">
              <span class="pill ok">${r.correct} doğru</span>
              <span class="pill bad">${r.wrong} yanlış</span>
              <span class="pill skip">${r.blank} boş</span>
              <span class="muted small">Net: <b>${net}</b> (4 yanlış 1 doğruyu götürür) · Süre: ${fmtTime(r.secs)}</span>
            </div>
          </div>
        </div>
        <div class="row mt2">
          ${wrongItems.length ? `<button class="btn primary" id="redoWrong">Bu testteki yanlış/boşları tekrar çöz (${wrongItems.length})</button>` : ""}
          <a class="btn" href="#quiz">Yeni test</a>
          <a class="btn ghost" href="#home">Ana sayfa</a>
        </div>
      </div>

      <div class="grid g2 mt">
        <div class="card">
          <h2>Bölüm dağılımı</h2>
          ${Object.entries(byCh).sort((a, b) => pct(a[1].c, a[1].t) - pct(b[1].c, b[1].t)).map(([c, v]) => `
            <div class="chap-row">
              <a class="t" href="#notes/${c}" style="color:inherit;text-decoration:none">${esc(CH[c].title)}<small>${esc(CH[c].no)} · ${v.c}/${v.t}</small></a>
              <div class="bar ${pct(v.c, v.t) >= 70 ? "ok" : ""}"><i style="width:${pct(v.c, v.t)}%"></i></div>
              <div class="pct">%${pct(v.c, v.t)}</div>
            </div>`).join("")}
        </div>
        <div class="card">
          <h2>Cevap anahtarı</h2>
          <div class="row" style="margin-bottom:8px">
            <button class="btn small" data-filter="bad">Sadece yanlış/boş</button>
            <button class="btn small ghost" data-filter="all">Tümü</button>
          </div>
          <div id="reviewList"></div>
        </div>
      </div>`;

    const drawReview = (filter) => {
      const list = filter === "bad" ? r.items.filter((x) => !x.ok) : r.items;
      $("#reviewList").innerHTML = list.length ? list.map((x) => {
        const q = QBYID[x.id]; if (!q) return "";
        const your = x.ans === null ? "Boş" : `${LETTERS[x.ans]}) ${esc(q.o[x.order[x.ans]])}`;
        const ci = x.order.indexOf(0);
        return `<div class="review">
          <div class="q">${x.ok ? '<span class="pill ok">✓</span>' : x.ans === null ? '<span class="pill skip">Boş</span>' : '<span class="pill bad">✗</span>'} ${esc(q.q)}</div>
          ${!x.ok ? `<div class="a bad">Senin cevabın: ${your}</div>` : ""}
          <div class="a ok">Doğru: ${LETTERS[ci]}) ${esc(q.o[0])}</div>
          <div class="a muted">${esc(q.e)} <i>(${esc(q.r)})</i></div>
        </div>`;
      }).join("") : `<div class="empty">Hiç yanlışın yok. 🎉</div>`;
      $$("[data-filter]").forEach((b) => b.classList.toggle("ghost", b.dataset.filter !== filter));
    };
    $$("[data-filter]").forEach((b) => b.onclick = () => drawReview(b.dataset.filter));
    drawReview(wrongItems.length ? "bad" : "all");
    const rw = $("#redoWrong"); if (rw) rw.onclick = () => startQuiz({ ids: wrongItems.map((x) => x.id), mode: "practice" });
    updateBadge();
  }

  function renderSetup() {
    const counts = [10, 20, 30, 50, 0];
    app.innerHTML = `
      <h1>Test oluştur</h1>
      <p class="lead">Bölüm, soru sayısı ve modu seç. Çalışma modunda her sorudan sonra cevabı ve kural referansını görürsün; sınav modunda süre işler, sonuçlar sonda gelir.</p>
      <div class="card">
        <div class="field">
          <label>Bölümler</label>
          <div class="row" style="margin-bottom:10px">
            <button class="btn small ghost" id="selAll">Tümünü seç</button>
            <button class="btn small ghost" id="selNone">Temizle</button>
          </div>
          <div class="chips" id="chips">
            ${CHAPTERS.map((c) => `<label class="chip ${setup.chapters.includes(c.id) ? "on" : ""}" data-cid="${c.id}"><input type="checkbox" ${setup.chapters.includes(c.id) ? "checked" : ""}>${esc(c.no)} · ${esc(c.title)} <span class="muted">(${QUESTIONS.filter((q) => q.c === c.id).length})</span></label>`).join("")}
          </div>
        </div>
        <div class="field">
          <label>Soru sayısı</label>
          <div class="seg" id="countSeg">${counts.map((n) => `<button data-n="${n}" class="${setup.count === n ? "on" : ""}">${n || "Tümü"}</button>`).join("")}</div>
          <div class="hint" id="poolInfo"></div>
        </div>
        <div class="field">
          <label>Mod</label>
          <div class="seg" id="modeSeg">
            <button data-m="practice" class="${setup.mode === "practice" ? "on" : ""}">Çalışma (anında cevap)</button>
            <button data-m="exam" class="${setup.mode === "exam" ? "on" : ""}">Sınav (süreli, soru başı 1 dk)</button>
          </div>
        </div>
        <div class="field">
          <label class="chip ${setup.smart ? "on" : ""}" id="smartChip" style="display:inline-flex"><input type="checkbox" ${setup.smart ? "checked" : ""}>Akıllı seçim: önce çözülmemiş ve yanlış yapılan sorular</label>
        </div>
        <button class="btn primary lg" id="startBtn">Testi başlat</button>
      </div>`;

    const save = () => store.set("asy_setup", setup);
    const info = () => {
      const pool = QUESTIONS.filter((q) => setup.chapters.includes(q.c)).length;
      const n = setup.count && setup.count < pool ? setup.count : pool;
      $("#poolInfo").textContent = `Seçili bölümlerde ${pool} soru var · testte ${n} soru olacak${setup.mode === "exam" ? ` · süre ${n} dk` : ""}.`;
      $("#startBtn").disabled = !pool;
    };
    $$("#chips .chip").forEach((ch) => ch.onclick = (e) => {
      e.preventDefault();
      const id = ch.dataset.cid;
      setup.chapters = setup.chapters.includes(id) ? setup.chapters.filter((x) => x !== id) : [...setup.chapters, id];
      ch.classList.toggle("on"); save(); info();
    });
    $("#selAll").onclick = () => { setup.chapters = CHAPTERS.map((c) => c.id); save(); renderSetup(); };
    $("#selNone").onclick = () => { setup.chapters = []; save(); renderSetup(); };
    $$("#countSeg button").forEach((b) => b.onclick = () => { setup.count = +b.dataset.n; $$("#countSeg button").forEach((x) => x.classList.toggle("on", x === b)); save(); info(); });
    $$("#modeSeg button").forEach((b) => b.onclick = () => { setup.mode = b.dataset.m; $$("#modeSeg button").forEach((x) => x.classList.toggle("on", x === b)); save(); info(); });
    $("#smartChip").onclick = (e) => { e.preventDefault(); setup.smart = !setup.smart; e.currentTarget.classList.toggle("on", setup.smart); save(); };
    $("#startBtn").onclick = () => startQuiz({ ...setup });
    info();
  }

  // ---------- WRONG ----------
  function renderWrong() {
    const ids = wrongIds();
    const byCh = {};
    ids.forEach((id) => { const c = QBYID[id].c; (byCh[c] = byCh[c] || []).push(id); });
    app.innerHTML = `
      <div class="row"><div><h1>Yanlışlarım</h1><p class="lead" style="margin:0">Son cevabı yanlış olan sorular. Doğru cevapladığında listeden düşer.</p></div>
      <span class="spacer"></span>${ids.length ? `<button class="btn primary lg" id="doWrong">Hepsini çöz (${ids.length})</button>` : ""}</div>
      ${ids.length ? CHAPTERS.filter((c) => byCh[c.id]).map((c) => `
        <div class="card mt">
          <div class="row"><span class="tag">${esc(c.no)}</span><h3 style="margin:0">${esc(c.title)}</h3><span class="spacer"></span>
            <button class="btn small" data-wc="${c.id}">Bu bölümü çöz (${byCh[c.id].length})</button></div>
          ${byCh[c.id].map((id) => { const q = QBYID[id]; return `
            <div class="review"><div class="q">${esc(q.q)}</div>
            <div class="a ok">Doğru: ${esc(q.o[0])}</div>
            <div class="a muted">${esc(q.e)} <i>(${esc(q.r)})</i></div></div>`; }).join("")}
        </div>`).join("")
      : `<div class="card mt empty">Yanlış listen boş. Test çözdükçe yanlış yaptığın sorular burada birikir.<br><br><a class="btn primary" href="#quiz">Test çöz</a></div>`}`;
    const d = $("#doWrong"); if (d) d.onclick = () => startQuiz({ ids, mode: "practice" });
    $$("[data-wc]").forEach((b) => b.onclick = () => startQuiz({ ids: byCh[b.dataset.wc], mode: "practice" }));
  }

  // ---------- keyboard ----------
  document.addEventListener("keydown", (e) => {
    if (!quiz || !location.hash.startsWith("#quiz")) return;
    if (e.target.matches("input, textarea") || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    const map = { a: 0, b: 1, c: 2, d: 3, 1: 0, 2: 1, 3: 2, 4: 3 };
    if (k in map) { const b = $$(".opt")[map[k]]; if (b && !b.disabled) { e.preventDefault(); b.click(); } return; }
    if (k === "enter") { const b = $("#nextBtn") || $("#finishBtn"); if (b) { e.preventDefault(); b.click(); } return; }
    if (k === "arrowright") { const b = $("#nextBtn"); if (b) b.click(); return; }
    if (k === "arrowleft") { const b = $("#prevBtn"); if (b && !b.disabled) b.click(); return; }
    if (k === "f") { const b = $("#flagBtn"); if (b) b.click(); }
  });

  route();
})();
