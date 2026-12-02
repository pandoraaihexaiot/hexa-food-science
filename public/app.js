/* HEXA Food Science — single-page reader for study.json */
(function () {
  "use strict";

  const LETTERS = "ABCDEFGHIJ".split("");
  const STUDIES = [
    {
      id: "ingredients",
      name: "Seasoning ingredients",
      file: "/study.json",
      example: "TBHQ",
      tagline: "Ingredient study for the R&D team",
      heading: "Ingredient science for HEXA seasonings, noodles and sauces",
      intro: "Thirteen modules for the R&amp;D team. Each one explains what an ingredient group is, how it is made, how to specify, store, use and troubleshoot it, and what Malaysian law and halal rules require. Every module ends with a 10-question quiz.",
      blurbs: {
      "foundations": "Taste and aroma basics, powder behaviour, water activity, rancidity, mixing, sensory and shelf-life testing, and sachet packaging.",
      "flavours": "Natural and synthetic flavourings in liquid, emulsion and powder forms, how to dose them, and the Malaysian rules.",
      "oleoresins": "Solvent extracts of spices: specifying by colour, heat and actives, and converting from ground spice.",
      "extracts": "Essential oils, CO₂ extracts, savoury extract powders and liquid bases such as soy, fish and oyster sauce.",
      "yeast-umami": "Yeast extracts, MSG, nucleotides, HVP and reaction flavours for building savoury taste.",
      "smoke": "Liquid and powdered smoke flavourings: how they are made, used and controlled.",
      "food-powders-acids": "Cheese, dairy, tomato and coconut powders, vinegar powder and food acids.",
      "dehydrated-veg": "Dried vegetables and garnish for noodles and snacks: drying, rehydration, sulphites and safety.",
      "base-carriers": "Salt, sugars, sweeteners, maltodextrin and anticaking agents: the bulk of every seasoning.",
      "colours": "Natural and synthetic colours, lakes and caramel: choosing, dosing and the permitted list.",
      "texture-stability": "Starches, gums, emulsifiers, preservatives and humectants for sauces and seasonings.",
      "oils-fats": "Palm olein, seasoning oils, fat powders and antioxidants for preventing rancidity.",
      "comparison": "Every form compared with ground spice: choosing, converting doses and cost-in-use."
      }
    },
    {
      id: "marinades",
      name: "Marinades for meat",
      file: "/marinade.json",
      example: "phosphate",
      tagline: "Marinade study for meat, poultry and seafood processors",
      heading: "Marinades for meat, poultry and seafood processors",
      intro: "Modules for HEXA R&amp;D on developing marinades, brines and premixes for meat processors: the meat science behind them, every functional ingredient, processing, food safety, Malaysian rules and halal, testing, and customer development. Every module ends with a 10-question quiz.",
      blurbs: {
        "meat-science": "Muscle structure, water-holding and pH, the pH fall after slaughter, PSE and woody breast, and how marinades get into meat.",
        "methods": "Soaking, tumbling, vacuum massaging, injection and dry rubs: equipment, settings, pick-up and retention.",
        "salt-phosphates": "Salt and phosphates: yield, juiciness and purge, phosphate types and limits, and sodium reduction.",
        "binders": "Starches, carrageenan, soy, whey and plasma proteins, fibres and transglutaminase for yield and binding.",
        "tenderising": "Enzymes, acids, calcium and mechanical tenderising, and how to avoid mushy texture.",
        "flavour": "Spices, oleoresins, sauces, umami, reaction and smoke flavours, and local profiles such as satay, rendang and ayam goreng.",
        "colour-browning": "Browning, caramel and paprika, pinking defects in cooked chicken, and which colours meat standards allow.",
        "preservation": "Nitrite, lactate, acetate, vinegar and antioxidants: shelf life and spoilage control.",
        "processing": "Cooking, frying, roasting and grilling, freezing, packaging, and the marinade and coating interface.",
        "food-safety": "Salmonella, Listeria, Campylobacter, cook validation, injection hygiene and allergen control.",
        "regulation-halal": "Product categories under the Food Regulations, an additive permission matrix, label particulars, JAKIM halal law, imported meat and export checks.",
        "testing-qc": "Methods for salt, phosphorus and nitrogen, meat content, halal PCR, shear force, sensory tests, control charts and accredited laboratories.",
        "customer-development": "The Malaysian market, customer briefs, plant trials, the documentation pack, cost-in-use per kg of finished product, trends and complaints."
      }
    }
  ];
  let sid = "ingredients";
  let study = STUDIES[0];
  const loaded = {};
  const sk = (k) => (sid === "ingredients" ? k : k.replace(/^hfs:/, "hfs:" + sid + ":"));

  const main = document.getElementById("main");
  const nav = document.getElementById("moduleNav");
  const sidebar = document.getElementById("sidebar");
  const menuBtn = document.getElementById("menuBtn");
  let modules = [];
  let byId = {};
  let searchIndex = null;
  const quizState = {};

  /* ---------- storage (optional; may be unavailable) ---------- */
  const store = {
    get(key, fallback) {
      try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* ignore */ }
    }
  };

  /* ---------- helpers ---------- */
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const shortTitle = (m) => m.title.replace(/^Module\s+\d+:\s*/, "");
  const el = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild; };

  function md(text) {
    const html = window.marked.parse(text || "", { gfm: true, breaks: false });
    return window.DOMPurify.sanitize(html, { ADD_ATTR: ["target", "rel"] });
  }
  function mdInline(text) {
    return window.DOMPurify.sanitize(window.marked.parseInline(text || "", { gfm: true }));
  }

  function hasEmbeddedTables(m) {
    return m.sections.some((s) => /####\s+Decision table/.test(s.markdown));
  }

  function spineItems(m) {
    const items = LETTERS.map((k) => ({ key: k, label: k }));
    if (!hasEmbeddedTables(m) && (m.decision_table.length || m.troubleshooting.length)) {
      items.push({ key: "tables", label: "Tables", small: true });
    }
    if (m.references.length) items.push({ key: "refs", label: "Refs", small: true });
    return items;
  }

  /* Render markdown into a container and apply study conventions. */
  function renderProse(markdown, m) {
    const box = document.createElement("div");
    box.className = "prose";
    box.innerHTML = md(markdown);
    decorate(box, m);
    return box;
  }

  function decorate(box, m) {
    box.querySelectorAll("table").forEach((t) => {
      const wrap = document.createElement("div");
      wrap.className = "table-wrap";
      t.parentNode.insertBefore(wrap, t);
      wrap.appendChild(t);
    });
    box.querySelectorAll("a[href^='http']").forEach((a) => { a.target = "_blank"; a.rel = "noopener noreferrer"; });
    box.querySelectorAll("strong").forEach((s) => {
      if (/^Verify\b/.test(s.textContent.trim())) {
        s.classList.add("verify");
        s.dataset.kind = /in trial/i.test(s.textContent) ? "trial" : "confirm";
        const host = s.closest("li, p, td, th, blockquote");
        if (host) (host.tagName === "TD" || host.tagName === "TH" ? host.parentElement : host).classList.add("has-verify");
      }
    });
    if (m) linkCitations(box, m);
  }

  function linkCitations(box, m) {
    const max = m.references.length;
    const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.parentElement.closest("a, code, pre") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT)
    });
    const nodes = [];
    while (walker.nextNode()) if (/\[\d/.test(walker.currentNode.nodeValue)) nodes.push(walker.currentNode);
    const re = /\[(\d+(?:\s*[,–-]\s*\d+)*)\]/g;
    nodes.forEach((node) => {
      const text = node.nodeValue;
      if (!re.test(text)) return;
      re.lastIndex = 0;
      const frag = document.createDocumentFragment();
      let last = 0, mt;
      while ((mt = re.exec(text))) {
        const nums = expand(mt[1]).filter((n) => n >= 1 && n <= max);
        if (!nums.length) continue;
        frag.appendChild(document.createTextNode(text.slice(last, mt.index)));
        const sup = document.createElement("sup");
        sup.className = "cite";
        const a = document.createElement("a");
        a.href = "#/m/" + m.id + "/refs";
        a.dataset.refs = nums.join(",");
        a.dataset.module = m.id;
        a.textContent = "[" + mt[1] + "]";
        a.setAttribute("aria-label", "Reference " + mt[1]);
        sup.appendChild(a);
        frag.appendChild(sup);
        last = mt.index + mt[0].length;
      }
      frag.appendChild(document.createTextNode(text.slice(last)));
      node.parentNode.replaceChild(frag, node);
    });
  }

  function expand(spec) {
    const out = [];
    spec.split(/\s*,\s*/).forEach((part) => {
      const r = part.split(/\s*[–-]\s*/).map(Number);
      if (r.length === 2 && r[1] >= r[0] && r[1] - r[0] < 30) { for (let i = r[0]; i <= r[1]; i++) out.push(i); }
      else out.push(r[0]);
    });
    return out;
  }

  /* ---------- citation popover ---------- */
  let pop = null;
  function closePopover() { if (pop) { pop.remove(); pop = null; } }
  document.addEventListener("click", (e) => {
    const a = e.target.closest("sup.cite a");
    if (a) {
      e.preventDefault();
      closePopover();
      const m = byId[a.dataset.module];
      const nums = a.dataset.refs.split(",").map(Number);
      pop = document.createElement("div");
      pop.className = "popover";
      pop.setAttribute("role", "dialog");
      pop.setAttribute("aria-label", "References");
      pop.innerHTML = nums.map((n) => {
        const r = m.references.find((x) => x.n === n);
        return "<p><b>" + n + ".</b> " + (r ? mdInline(r.text) : "") + "</p>";
      }).join("") + '<p><a href="#/m/' + m.id + '/refs">All references for this module</a></p>';
      document.body.appendChild(pop);
      prefixLinks(pop);
      pop.querySelectorAll("a[href^='http']").forEach((x) => { x.target = "_blank"; x.rel = "noopener noreferrer"; });
      const rect = a.getBoundingClientRect();
      const w = pop.offsetWidth;
      const left = Math.max(8, Math.min(window.scrollX + rect.left - 20, window.scrollX + document.documentElement.clientWidth - w - 8));
      pop.style.left = left + "px";
      pop.style.top = (window.scrollY + rect.bottom + 6) + "px";
      return;
    }
    if (pop && !e.target.closest(".popover")) closePopover();
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { closePopover(); closeMenu(); } });

  /* ---------- navigation chrome ---------- */
  function buildNav() {
    document.getElementById("studySwitch").innerHTML = STUDIES.map((x) =>
      '<a href="#/' + x.id + '/"' + (x.id === sid ? ' aria-current="true"' : "") + ">" + esc(x.name) + "</a>"
    ).join("");
    document.getElementById("tagline").textContent = study.tagline;
    document.getElementById("q").placeholder = "Search, e.g. " + study.example;
    nav.innerHTML = modules.map((m) =>
      '<li><a href="#/m/' + m.id + '/A" data-id="' + m.id + '"><span class="num">' + m.number + '</span><span>' + esc(shortTitle(m)) + "</span></a></li>"
    ).join("");
    const v = modules[0] && modules[0].version;
    document.getElementById("sideFoot").textContent =
      "Content version " + (v || "") + ". Internal training material for HEXA Food R&D. Confirm regulatory points against the current official text before acting on them.";
    prefixLinks(nav);
    document.querySelectorAll(".side-links a[data-path]").forEach((a) => { a.setAttribute("href", "#/" + sid + a.dataset.path); });
  }

  /* Links inside rendered content are written as "#/m/..."; add the current study. */
  function prefixLinks(root) {
    root.querySelectorAll('a[href^="#/"]').forEach((a) => {
      const rest = a.getAttribute("href").slice(2);
      const first = rest.split(/[/?]/)[0];
      if (!STUDIES.some((x) => x.id === first)) a.setAttribute("href", "#/" + sid + "/" + rest);
    });
  }

  function setNavCurrent(id) {
    nav.querySelectorAll("a").forEach((a) => {
      if (a.dataset.id === id) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
  }

  let scrim = null;
  function openMenu() {
    sidebar.classList.add("open");
    menuBtn.setAttribute("aria-expanded", "true");
    scrim = document.createElement("div");
    scrim.className = "scrim";
    scrim.addEventListener("click", closeMenu);
    document.body.appendChild(scrim);
  }
  function closeMenu() {
    sidebar.classList.remove("open");
    menuBtn.setAttribute("aria-expanded", "false");
    if (scrim) { scrim.remove(); scrim = null; }
  }
  menuBtn.addEventListener("click", () => (sidebar.classList.contains("open") ? closeMenu() : openMenu()));

  document.getElementById("searchForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const q = document.getElementById("q").value.trim();
    if (q) location.hash = "#/" + sid + "/search?q=" + encodeURIComponent(q);
  });

  /* ---------- views ---------- */
  function viewHome() {
    setNavCurrent(null);
    const rows = modules.map((m) => {
      const visited = store.get(sk("hfs:visited:" + m.id), []).length;
      const quiz = store.get(sk("hfs:quiz:" + m.id), null);
      const meta = (quiz ? "Quiz best <b>" + quiz.best + "/" + m.quiz.length + "</b>" : "Quiz not taken") +
        "<br>" + visited + " of 10 sections read";
      return '<a href="#/m/' + m.id + '/A"><span class="n">' + m.number + '</span><span class="t">' + esc(shortTitle(m)) +
        '<span class="d">' + esc(study.blurbs[m.id] || "") + '</span></span><span class="meta">' + meta + "</span></a>";
    }).join("");
    main.innerHTML =
      '<section class="hero"><h1>' + study.heading + "</h1>" +
      "<p>" + study.intro + "</p>" +
      (modules.length < 13 ? '<p class="status">Being written: ' + modules.length + " of 13 modules published so far.</p>" : "") +
      '<div class="legend"><span><strong class="verify">Verify</strong> confirm with your regulatory team</span>' +
      '<span><strong class="verify">Verify in trial</strong> confirm by testing or with the supplier</span>' +
      '<span><sup class="cite"><a href="#/about">[1]</a></sup> tap to see the source</span></div></section>' +
      '<nav class="index" aria-label="Modules">' + rows + "</nav>";
  }

  function viewModule(id, key, q) {
    const m = byId[id];
    if (!m) return viewNotFound();
    setNavCurrent(id);
    const items = spineItems(m);
    if (!items.some((i) => i.key === key)) key = "A";

    const visited = new Set(store.get(sk("hfs:visited:" + id), []));
    if (LETTERS.includes(key)) { visited.add(key); store.set(sk("hfs:visited:" + id), [...visited]); }

    const verifyKeys = new Set(m.sections.filter((s) => /\*\*Verify/.test(s.markdown)).map((s) => s.key));
    const spine = items.map((i) => {
      const cls = [i.small ? "small" : "", visited.has(i.key) ? "visited" : ""].join(" ").trim();
      const sec = m.sections.find((s) => s.key === i.key);
      const title = sec ? i.key + ". " + sec.heading : i.label;
      return '<a href="#/m/' + id + "/" + i.key + '" class="' + cls + '" title="' + esc(title) + '"' +
        (i.key === key ? ' aria-current="true"' : "") + ">" + i.label +
        (verifyKeys.has(i.key) ? '<span class="dot" aria-label="has points to verify"></span>' : "") + "</a>";
    }).join("");

    const wrap = el('<div class="module"></div>');
    wrap.appendChild(el('<header class="module-head"><p class="kicker">Module ' + m.number + '</p><h1>' + esc(shortTitle(m)) + "</h1></header>"));
    wrap.appendChild(el('<nav class="spine" aria-label="Sections of this module">' + spine + "</nav>"));

    const body = document.createElement("article");
    body.className = "section";

    if (LETTERS.includes(key)) {
      const s = m.sections.find((x) => x.key === key);
      if (key === "A" && m.intro_markdown) {
        const det = el('<details class="intro" open><summary>About this module</summary></details>');
        det.appendChild(renderProse(m.intro_markdown, m));
        body.appendChild(det);
      }
      body.appendChild(el('<div class="section-title"><span class="letter" aria-hidden="true">' + key + "</span><h2>" + esc(s.heading) + "</h2></div>"));
      const prose = renderProse(s.markdown, m);
      if (prose.querySelector("table")) body.classList.add("wide");
      body.appendChild(prose);
      if (key === "J" && m.quiz.length) body.appendChild(renderQuiz(m));
      if (q) highlight(prose, q);
    } else if (key === "tables") {
      body.classList.add("wide");
      body.appendChild(el('<div class="section-title"><span class="letter" aria-hidden="true">T</span><h2>Decision and troubleshooting tables</h2></div>'));
      body.appendChild(renderProse(tablesMarkdown(m), m));
    } else if (key === "refs") {
      body.appendChild(el('<div class="section-title"><span class="letter" aria-hidden="true">R</span><h2>References</h2></div>'));
      const ol = document.createElement("ol");
      m.references.forEach((r) => {
        const li = document.createElement("li");
        li.id = "ref-" + m.id + "-" + r.n;
        li.value = r.n;
        li.innerHTML = mdInline(r.text);
        ol.appendChild(li);
      });
      const refs = document.createElement("div");
      refs.className = "prose refs";
      refs.appendChild(ol);
      decorate(refs, null);
      body.appendChild(refs);
    }

    body.appendChild(pager(m, items, key));
    wrap.appendChild(body);
    main.innerHTML = "";
    main.appendChild(wrap);
    document.title = shortTitle(m) + " · " + study.name + " · HEXA Food Science";
  }

  function tablesMarkdown(m) {
    let out = "";
    if (m.decision_table.length) {
      out += "#### Decision table\n\n| Situation | Choose | Why | Watch out |\n|---|---|---|---|\n";
      m.decision_table.forEach((r) => { out += "| " + [r.situation, r.choose, r.why, r.watch_out].map(cell).join(" | ") + " |\n"; });
    }
    if (m.troubleshooting.length) {
      out += "\n#### Troubleshooting\n\n| Symptom | Likely cause | Fix |\n|---|---|---|\n";
      m.troubleshooting.forEach((r) => { out += "| " + [r.symptom, r.likely_cause, r.fix].map(cell).join(" | ") + " |\n"; });
    }
    return out;
  }
  const cell = (s) => String(s || "").replace(/\|/g, "\\|").replace(/\n/g, " ");

  function pager(m, items, key) {
    const i = items.findIndex((x) => x.key === key);
    const label = (it) => {
      const s = m.sections.find((x) => x.key === it.key);
      return s ? it.key + ". " + s.heading : it.label === "Refs" ? "References" : "Decision and troubleshooting tables";
    };
    let html = '<nav class="pager" aria-label="Section pages">';
    if (i > 0) html += '<a class="prev" href="#/m/' + m.id + "/" + items[i - 1].key + '">Previous<b>' + esc(label(items[i - 1])) + "</b></a>";
    if (i < items.length - 1) html += '<a class="next" href="#/m/' + m.id + "/" + items[i + 1].key + '">Next<b>' + esc(label(items[i + 1])) + "</b></a>";
    else {
      const idx = modules.indexOf(m);
      if (idx < modules.length - 1) {
        const nm = modules[idx + 1];
        html += '<a class="next" href="#/m/' + nm.id + '/A">Next module<b>' + esc(shortTitle(nm)) + "</b></a>";
      }
    }
    return el(html + "</nav>");
  }

  /* ---------- quiz ---------- */
  function renderQuiz(m) {
    const st = quizState[sid + ":" + m.id] || (quizState[sid + ":" + m.id] = { answers: {} });
    const box = el('<section class="quiz" aria-labelledby="quiz-h"></section>');
    const head = el('<div class="quiz-head"><h3 id="quiz-h">Quiz</h3><p class="score" aria-live="polite"></p></div>');
    box.appendChild(head);
    const scoreEl = head.querySelector(".score");
    const best = store.get(sk("hfs:quiz:" + m.id), null);

    function updateScore() {
      const answered = Object.keys(st.answers).length;
      const right = Object.keys(st.answers).filter((k) => st.answers[k] === m.quiz[k].answer_index).length;
      scoreEl.innerHTML = "<b>" + right + "</b> right of " + answered + " answered" +
        (best ? " &nbsp; Best so far " + best.best + "/" + m.quiz.length : "");
      if (answered === m.quiz.length && !box.querySelector(".quiz-end")) {
        const prev = store.get(sk("hfs:quiz:" + m.id), null);
        const bestNow = Math.max(right, prev ? prev.best : 0);
        store.set(sk("hfs:quiz:" + m.id), { best: bestNow, last: right, date: new Date().toISOString().slice(0, 10) });
        const end = el('<div class="quiz-end" role="status"><p><strong>You scored ' + right + " out of " + m.quiz.length + ".</strong> " +
          (right === m.quiz.length ? "Every answer right." : "Read the explanations above, then try again.") +
          '</p><button class="btn" type="button">Start the quiz again</button></div>');
        end.querySelector("button").addEventListener("click", () => {
          quizState[sid + ":" + m.id] = { answers: {} };
          route();
          setTimeout(() => { const q = document.getElementById("quiz-h"); if (q) q.scrollIntoView(); }, 0);
        });
        box.appendChild(end);
      }
    }

    m.quiz.forEach((q, qi) => {
      const fs = el('<fieldset class="q"><legend><span class="qn">Q' + (qi + 1) + ".</span>" + mdInline(q.q) + '</legend><div class="opts"></div></fieldset>');
      const opts = fs.querySelector(".opts");
      const buttons = q.options.map((o, oi) => {
        const b = el('<button type="button" class="opt"><span class="l">' + "ABCDEFGH"[oi] + "</span><span>" + mdInline(o) + "</span></button>");
        b.addEventListener("click", () => answer(oi));
        opts.appendChild(b);
        return b;
      });
      function answer(oi) {
        st.answers[qi] = oi;
        show(oi);
        updateScore();
      }
      function show(oi) {
        buttons.forEach((b, bi) => {
          b.disabled = true;
          if (bi === q.answer_index) b.classList.add("correct");
          if (bi === oi && oi !== q.answer_index) b.classList.add("wrong");
        });
        const ok = oi === q.answer_index;
        const fb = el('<div class="feedback' + (ok ? "" : " bad") + '"><strong>' + (ok ? "Correct." : "Not quite. The answer is " + "ABCDEFGH"[q.answer_index] + ".") + "</strong>" + mdInline(q.explanation) + "</div>");
        fs.appendChild(fb);
      }
      if (st.answers[qi] !== undefined) show(st.answers[qi]);
      box.appendChild(fs);
    });
    updateScore();
    return box;
  }

  /* ---------- search ---------- */
  function buildSearchIndex() {
    if (searchIndex) return searchIndex;
    searchIndex = [];
    modules.forEach((m) => {
      m.sections.forEach((s) => {
        const box = document.createElement("div");
        box.innerHTML = md(s.markdown);
        let text = box.textContent.replace(/\s+/g, " ");
        if (s.key === "J") text += " " + m.quiz.map((q) => q.q + " " + q.options.join(" ") + " " + q.explanation).join(" ");
        searchIndex.push({ m, s, text, lower: text.toLowerCase() });
      });
    });
    return searchIndex;
  }

  function viewSearch(q) {
    setNavCurrent(null);
    document.getElementById("q").value = q;
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    const hits = [];
    buildSearchIndex().forEach((entry) => {
      if (!terms.every((t) => entry.lower.includes(t))) return;
      const phrase = terms.join(" ");
      const phraseHits = terms.length > 1 ? entry.lower.split(phrase).length - 1 : 0;
      let score = phraseHits * 5;
      terms.forEach((t) => { score += entry.lower.split(t).length - 1; });
      const pos = phraseHits ? entry.lower.indexOf(phrase) : entry.lower.indexOf(terms[0]);
      const start = Math.max(0, pos - 90);
      let snip = (start > 0 ? "…" : "") + entry.text.slice(start, pos + 160) + "…";
      snip = esc(snip);
      terms.forEach((t) => {
        const re = new RegExp("(" + t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "gi");
        snip = snip.replace(re, '<mark class="hit">$1</mark>');
      });
      hits.push({ entry, score, snip, count: phraseHits || entry.lower.split(terms[0]).length - 1 });
    });
    hits.sort((a, b) => b.score - a.score);
    const list = hits.slice(0, 60).map((h) =>
      '<li><a class="title" href="#/m/' + h.entry.m.id + "/" + h.entry.s.key + "?q=" + encodeURIComponent(q) + '">' +
      h.entry.s.key + ". " + esc(h.entry.s.heading) + '</a><div class="where">Module ' + h.entry.m.number + ": " + esc(shortTitle(h.entry.m)) +
      ", " + h.count + (h.count === 1 ? " mention" : " mentions") + "</div><p>" + h.snip + "</p></li>"
    ).join("");
    main.innerHTML = "<h1>Search</h1><p class=\"note\">" + hits.length + (hits.length === 1 ? " section mentions " : " sections mention ") +
      "<b>" + esc(q) + "</b>." + (hits.length ? "" : " Try a shorter word or a different spelling, for example “sulphite” or “sulfite”.") + "</p>" +
      '<ol class="results">' + list + "</ol>";
    document.title = "Search · HEXA Food Science";
  }

  function highlight(root, q) {
    const terms = q.toLowerCase().split(/\s+/).filter((t) => t.length > 1);
    if (!terms.length) return;
    const re = new RegExp("(" + terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")", "gi");
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) if (re.test(walker.currentNode.nodeValue)) nodes.push(walker.currentNode);
    nodes.forEach((n) => {
      const span = document.createElement("span");
      span.innerHTML = esc(n.nodeValue).replace(re, '<mark class="hit">$1</mark>');
      n.parentNode.replaceChild(span, n);
    });
    const first = root.querySelector("mark.hit");
    if (first) setTimeout(() => first.scrollIntoView({ block: "center" }), 50);
  }

  /* ---------- points to verify ---------- */
  function viewVerify(filter) {
    setNavCurrent(null);
    filter = filter || "all";
    let total = 0;
    const groups = modules.map((m) => {
      const items = [];
      m.sections.forEach((s) => {
        const box = document.createElement("div");
        box.innerHTML = md(s.markdown);
        decorate(box, null);
        box.querySelectorAll(".has-verify").forEach((host) => {
          const clone = host.cloneNode(true);
          clone.querySelectorAll("ul, ol").forEach((x) => x.remove());
          let text = host.tagName === "TR"
            ? [...clone.children].map((c) => c.textContent.trim()).join(" | ")
            : clone.textContent.trim();
          text = text.replace(/\s+/g, " ");
          if (!text) return;
          const kinds = [...host.querySelectorAll("strong.verify")].map((x) => x.dataset.kind);
          const kind = kinds.includes("trial") && !kinds.includes("confirm") ? "trial" : kinds.includes("trial") ? "both" : "confirm";
          if (filter === "trial" && kind === "confirm") return;
          if (filter === "confirm" && kind === "trial") return;
          items.push({ s, text: text.length > 320 ? text.slice(0, 317) + "…" : text, kind });
        });
      });
      total += items.length;
      if (!items.length) return "";
      return '<section class="verify-group"><h2>' + esc(shortTitle(m)) + '<span class="count">Module ' + m.number + ", " + items.length + (items.length === 1 ? " point" : " points") + "</span></h2><ul class=\"verify-list\">" +
        items.map((it) => '<li><a class="sec" href="#/m/' + m.id + "/" + it.s.key + '" title="' + esc(it.s.heading) + '">' + it.s.key +
          '</a><div><div class="txt">' + esc(it.text) + '</div><div class="kind">' +
          (it.kind === "trial" ? "Confirm by testing or with the supplier" : it.kind === "both" ? "Confirm with regulatory team and in trial" : "Confirm with your regulatory team or the current official text") +
          "</div></div></li>").join("") + "</ul></section>";
    }).join("");
    const chip = (k, label) => '<button type="button" class="chip" data-f="' + k + '" aria-pressed="' + (filter === k) + '">' + label + "</button>";
    main.innerHTML = "<h1>Points to verify</h1><p class=\"note\">Every statement marked <strong class=\"verify\">Verify</strong> or <strong class=\"verify\">Verify in trial</strong> across the study, " +
      "grouped by module. Use this list to plan regulatory checks and plant trials. The letter links to the section where the point appears.</p>" +
      '<div class="filters" role="group" aria-label="Filter">' + chip("all", "All") + chip("confirm", "Regulatory checks") + chip("trial", "Trials and supplier checks") + "</div>" +
      '<p class="note">' + total + " points shown.</p>" + groups;
    main.querySelectorAll(".chip").forEach((b) => b.addEventListener("click", () => { location.hash = "#/" + sid + "/verify?f=" + b.dataset.f; }));
    document.title = "Points to verify · HEXA Food Science";
  }

  function viewAbout() {
    setNavCurrent(null);
    main.innerHTML = '<article class="section prose"><h1>How to use this study</h1>' +
      "<p>The app holds two studies: <b>Seasoning ingredients</b> and <b>Marinades for meat</b>. Switch between them with the buttons at the top of the menu. In each study, start with Module 0: the later modules build on it. After that, read the modules in any order.</p>" +
      "<h2>Inside each module</h2><p>Each module uses the same ten sections, shown as the letters down the side of the page (across the top on a phone):</p>" +
      "<ol type=\"A\"><li>What it is</li><li>How it is made</li><li>Specifications and quality control</li><li>Storage and handling</li><li>Application in dry seasonings and premixes</li>" +
      "<li>Choosing, with a decision table</li><li>Troubleshooting table</li><li>Regulatory: Malaysian Food Regulations 1985, JAKIM halal, Codex and JECFA</li><li>Worked examples</li><li>Key takeaways and a 10-question quiz</li></ol>" +
      "<p>Some modules use their own headings under the same letters. A yellow dot on a letter means that section contains points to verify.</p>" +
      "<h2>Marks in the text</h2><ul><li><strong class=\"verify\">Verify</strong> means confirm the point with your regulatory team or against the current official text.</li>" +
      "<li><strong class=\"verify\">Verify in trial</strong> means confirm the figure by testing, or with the supplier, before using it.</li>" +
      "<li>Numbers in brackets, such as [3], are sources. Tap one to see it.</li></ul>" +
      "<h2>Quizzes and progress</h2><p>Quiz scores and the sections you have read are saved in this browser only. They are not shared, and clearing the browser data removes them.</p>" +
      "<h2>Limits</h2><p>This is internal training material. The regulatory content was checked against the Food Regulations 1985 as consolidated to 2014 and 2017, the schedules as consolidated to 2020, and P.U.(A) 209/2020, as listed in each module's references. " +
      "Later amendments may have changed some points. Confirm any regulatory decision against the current official text from the Ministry of Health (FSQD), and halal decisions with JAKIM or your certifier.</p></article>";
    document.title = "How to use · HEXA Food Science";
  }

  function viewNotFound() {
    main.innerHTML = '<h1>Page not found</h1><p class="note">That page is not in the study. <a href="#/">Go to the module list</a>.</p>';
  }

  /* ---------- router ---------- */
  function parseHash() {
    const h = location.hash.replace(/^#/, "") || "/";
    const [path, query] = h.split("?");
    const params = new URLSearchParams(query || "");
    return { parts: path.split("/").filter(Boolean), params };
  }

  function render(parts, params) {
    if (!parts.length) viewHome();
    else if (parts[0] === "m") viewModule(parts[1], parts[2] || "A", params.get("q"));
    else if (parts[0] === "search") viewSearch(params.get("q") || "");
    else if (parts[0] === "verify") viewVerify(params.get("f"));
    else if (parts[0] === "about") viewAbout();
    else viewNotFound();
    prefixLinks(main);
    if (!params.get("q")) window.scrollTo(0, 0);
    main.focus({ preventScroll: true });
  }

  function loadStudy(id) {
    if (loaded[id]) return Promise.resolve(loaded[id]);
    const s0 = STUDIES.find((x) => x.id === id);
    return fetch(s0.file, { cache: "no-cache" })
      .then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then((data) => {
        const mods = data.modules.slice().sort((a, b) => a.number - b.number);
        const map = {};
        mods.forEach((m) => { map[m.id] = m; });
        loaded[id] = { modules: mods, byId: map, searchIndex: null };
        return loaded[id];
      });
  }

  function route() {
    closePopover();
    closeMenu();
    const { parts, params } = parseHash();
    let target;
    if (parts.length && STUDIES.some((x) => x.id === parts[0])) target = parts.shift();
    else if (parts.length) target = "ingredients"; // links made before the marinade study existed
    else target = store.get("hfs:study", "ingredients");
    if (!STUDIES.some((x) => x.id === target)) target = "ingredients";
    if (!loaded[target]) main.innerHTML = '<p class="loading">Loading the study…</p>';
    loadStudy(target)
      .then((data) => {
        if (sid !== target || modules !== data.modules) {
          if (loaded[sid]) loaded[sid].searchIndex = searchIndex;
          sid = target;
          study = STUDIES.find((x) => x.id === sid);
          modules = data.modules;
          byId = data.byId;
          searchIndex = data.searchIndex;
          store.set("hfs:study", sid);
          buildNav();
        }
        render(parts, params);
      })
      .catch((err) => {
        main.innerHTML = '<h1>The study could not be loaded</h1><p class="note">The content file did not arrive (' + esc(err.message) +
          "). Reload the page. If it still fails, log out and enter the passcode again.</p>";
      });
  }

  window.addEventListener("hashchange", route);
  route();
})();
