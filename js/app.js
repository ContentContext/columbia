/* Right to be Forgotten — Principle Journey (rebuild)
 * Vanilla JS, no build step. Data comes from window.RTBF (data/cases.js).
 *
 * The Principle Status chart is scroll-driven, like the original:
 * the section is tall, its inner panel is sticky, and the scroll position
 * inside it is mapped to a "time cursor" that walks through the cases in
 * date order. Dots, year labels, ticks and the timeline axis appear as the
 * cursor reaches them; the active case is shown In Focus.
 */
(() => {
  "use strict";
  const { meta, regions, instruments } = window.RTBF;
  const cases = [...window.RTBF.cases].sort((a, b) => a.date.localeCompare(b.date));
  const N = cases.length;

  const STATUS = ["adopted", "partial", "rejected"];
  const STATUS_LABEL = { adopted: "Adopted", partial: "Partially adopted", rejected: "Rejected" };
  const REMEDY_LABEL = { deindex: "De-index", anonymize: "Anonymize", delete: "Delete", other: "Other remedy" };
  const LIAB_LABEL = { search: "Search engine", publisher: "Publisher" };
  const SUPRANATIONAL = /\((CJEU|ECtHR)\)/;
  const YEAR_START = 2014, YEAR_END = 2021; // axis covers 2014–2020

  // The original plugin's dot graphic (columbia-case-viz). Pattern classes
  // toggle which parts show: solid = ring, dashed = stripes, full = filled.
  const DOT_SVG = '<svg viewBox="0 0 45 45" fill="none" xmlns="http://www.w3.org/2000/svg"><circle class="border" cx="22.5" cy="22.5" r="22.5" fill="white"></circle><circle class="circle-fill" cx="22.5001" cy="22.4999" r="19.2857" fill="#000D74"></circle><circle class="highlight-circle" cx="22.5001" cy="22.4999" r="16" style="fill: #fff;fill-opacity: 0.7;"></circle><circle class="solid-circle" cx="22.5001" cy="22.4999" r="13" fill="#fff" style="fill: #fff;"></circle><g class="stripes"><rect x="38.4102" y="11.1356" width="6.42857" height="38.5714" transform="rotate(45 38.4102 11.1356)" fill="white"></rect><rect x="29.3186" y="2.04419" width="6.42857" height="38.5714" transform="rotate(45 29.3186 2.04419)" fill="white"></rect></g></svg>';
  const COLOR = { deindex: "green", anonymize: "dark-blue", delete: "orange", other: "blue" };
  const dotColor = c => COLOR[c.remedy] ?? "gray";
  const dotPattern = c => !c.remedy ? "full" : c.liability === "publisher" ? "dashed" : "solid";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const el = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === "class") n.className = v;
      else if (k === "text") n.textContent = v;
      else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? "" : v);
    }
    kids.flat().forEach(k => k != null && n.append(k));
    return n;
  };
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  const fmtDate = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "long", year: "numeric", timeZone: "UTC" });
  const dateOf = c => new Date(c.date + "T00:00:00Z");
  const regionName = id => regions.find(r => r.id === id)?.name ?? id;
  const dotGraphic = (c, ...mods) => {
    const n = el("span", { class: ["dg", `dg--${dotColor(c)}`, `dg--${dotPattern(c)}`, ...mods.map(m => `dg--${m}`)].join(" ") });
    n.innerHTML = DOT_SVG;
    return n;
  };
  const remedyText = c => c.remedy ? `${REMEDY_LABEL[c.remedy]} · ${LIAB_LABEL[c.liability]}` : "Decision";
  const ariaFor = c => `${c.title}, ${fmtDate.format(dateOf(c))}. ${STATUS_LABEL[c.status]}. ${remedyText(c)}.`;

  const mqStatic = matchMedia("(max-width: 1000px)");
  const mqReduce = matchMedia("(prefers-reduced-motion: reduce)");

  const state = {
    scrolly: true,   // false on narrow screens: plain, fully drawn chart
    yearH: 240,      // px per year on the stretched track
    stepPx: 160,     // scroll distance per case
    dotPx: 26,
    y: [],           // y position of each case on the track
    active: -1,
    collapsed: false
  };

  /* ---------- static content ---------- */
  function renderStatic() {
    $("#stat-cases").textContent = N;
    const countries = new Set(cases.map(c => c.country).filter(c => !SUPRANATIONAL.test(c)));
    $("#stat-countries").textContent = countries.size;
    $("#summary-text").textContent = meta.summary;
    $("#summary-short").textContent = meta.summary;
    $("#source-link").href = meta.sourceUrl;
    const ex = $("#extracted");
    ex.dateTime = meta.extracted;
    ex.textContent = fmtDate.format(new Date(meta.extracted + "T00:00:00Z"));

    $("#instruments").append(...instruments.map(i =>
      el("li", {}, el("a", { href: i.url, text: i.name }), el("span", { class: "instr-count", text: i.count, "aria-label": `${i.count} references` }))
    ));

    $$("[data-svg]").forEach(n => { n.innerHTML = DOT_SVG; });
  }

  /* ---------- timeline geometry ---------- */
  const colLeft = i => `calc(var(--tl-gutter) + (100% - var(--tl-gutter)) * ${(i + 0.5) / 3})`;

  function layout() {
    state.scrolly = !mqStatic.matches;
    state.yearH = state.scrolly ? 240 : 110;
    state.dotPx = state.scrolly ? 32 : 26;
    const span = Date.UTC(YEAR_END, 0, 1) - Date.UTC(YEAR_START, 0, 1);
    const top = state.dotPx;
    const yOfT = t => top + (YEAR_END - YEAR_START) * state.yearH * (t - Date.UTC(YEAR_START, 0, 1)) / span;
    state.yOfT = yOfT;

    // y from date; cases close together in the same column stack slightly,
    // the way the original overlaps them (the "8" shapes).
    const lastY = {};
    state.y = cases.map(c => {
      const col = STATUS.indexOf(c.status);
      let y = yOfT(dateOf(c).getTime());
      if (lastY[col] != null && y - lastY[col] < state.dotPx * 0.7) y = lastY[col] + state.dotPx * 0.7;
      lastY[col] = y;
      return y;
    });
    state.trackH = yOfT(Date.UTC(YEAR_END, 0, 1)) + state.dotPx;
  }

  function renderTimeline() {
    const chart = $("#chart"), tl = $("#timeline");
    tl.replaceChildren();
    tl.style.height = `${state.trackH}px`;

    // fixed frame: column lines + the overview timeline (spans the chart top to bottom)
    $$(".col-line, .overview-tl", chart).forEach(n => n.remove());
    STATUS.forEach((_, i) => chart.prepend(el("span", { class: "col-line", style: `left:${colLeft(i)}` })));
    const ov = el("div", { class: "overview-tl", id: "overview-tl" });
    for (let y = YEAR_START; y < YEAR_END; y++) {
      ov.append(el("div", { class: "seg", "data-year": y },
        el("span", { class: "seg-label", text: y }),
        el("span", { class: "seg-line" }, el("span", { class: "seg-fill" }))));
    }
    cases.forEach((c, idx) => ov.append(el("span", { class: "tick", "data-idx": idx, style: `top:${ovPct(dateOf(c).getTime())}%` })));
    chart.prepend(ov);

    // moving track: the dots
    cases.forEach((c, idx) => {
      const col = STATUS.indexOf(c.status);
      tl.append(el("button", {
        type: "button",
        class: `case-dot c--${dotColor(c)}`,
        "data-idx": idx,
        "aria-label": ariaFor(c),
        "aria-pressed": "false",
        tabindex: "-1",
        style: `left:${colLeft(col)}; top:${state.y[idx]}px`,
        onclick: () => goTo(idx),
        onkeydown: onDotKey
      }, dotGraphic(c, "viz")));
    });
  }

  // overview timeline: position of a date as % of the chart height
  const T0 = Date.UTC(YEAR_START, 0, 1), T1 = Date.UTC(YEAR_END, 0, 1);
  const ovPct = t => 100 * (t - T0) / (T1 - T0);

  /* ---------- scroll engine ---------- */
  function sizeSection() {
    const sec = $("#status");
    if (state.scrolly) {
      sec.style.height = `calc(100vh + ${(N - 1) * state.stepPx}px)`;
      $("#chart").style.height = "";
    } else {
      sec.style.height = "";
      $("#chart").style.height = `${state.trackH}px`;
    }
  }

  // continuous position through the cases: 0 … N-1
  function progress() {
    if (!state.scrolly) return state.active < 0 ? 0 : state.active;
    const r = $("#status").getBoundingClientRect();
    return clamp(-r.top / state.stepPx, 0, N - 1);
  }

  function render() {
    const f = progress();
    const i0 = Math.floor(f), i1 = Math.min(N - 1, i0 + 1);
    const cursorY = state.scrolly ? state.y[i0] + (state.y[i1] - state.y[i0]) * (f - i0) : state.trackH;
    const active = state.scrolly ? Math.round(f) : state.active < 0 ? 0 : state.active;
    const revealTo = state.scrolly ? active : N - 1;

    // move the track so the cursor sits halfway down the chart
    if (state.scrolly) {
      const chartH = $("#chart").clientHeight;
      const shift = clamp(chartH * 0.5 - cursorY, Math.min(0, chartH - state.trackH), 0);
      $("#timeline").style.transform = `translateY(${shift}px)`;
    } else {
      $("#timeline").style.transform = "";
    }

    // overview timeline fills top-to-bottom with the time cursor
    const ts = cases.map(c => dateOf(c).getTime());
    const cursorT = state.scrolly ? ts[i0] + (ts[i1] - ts[i0]) * (f - i0) : T1;
    $$("#overview-tl .seg").forEach(seg => {
      const y = +seg.dataset.year;
      const a = Date.UTC(y, 0, 1), b = Date.UTC(y + 1, 0, 1);
      const p = clamp((cursorT - a) / (b - a), 0, 1);
      seg.style.setProperty("--fill", p);
      seg.classList.toggle("is-in", cursorT >= a);
      seg.classList.toggle("is-active", String(y) === cases[active].date.slice(0, 4));
    });

    $$(".case-dot").forEach(n => {
      const i = +n.dataset.idx;
      n.classList.toggle("is-in", i <= revealTo);
    });
    $$("#overview-tl .tick").forEach(n => n.classList.toggle("is-in", +n.dataset.idx <= revealTo));

    if (active !== state.active) setActive(active);
  }

  function setActive(idx) {
    state.active = idx;
    $$("[data-idx]").forEach(n => {
      const on = +n.dataset.idx === idx;
      n.classList.toggle("is-selected", on);
      if (n.classList.contains("case-dot")) {
        n.setAttribute("aria-pressed", on);
        n.tabIndex = on ? 0 : -1;
      }
    });
    renderFocus(cases[idx]);
    try { history.replaceState(null, "", `?case=${encodeURIComponent(cases[idx].id)}`); } catch (_) { /* file:// */ }
  }

  // move to a case: in scroll mode by scrolling, so the scroll stays the single source of truth
  function goTo(idx, { focus = false, instant = false } = {}) {
    idx = clamp(idx, 0, N - 1);
    if (state.scrolly) {
      const sec = $("#status");
      const top = sec.getBoundingClientRect().top + scrollY + idx * state.stepPx + 1;
      scrollTo({ top, behavior: instant || mqReduce.matches ? "auto" : "smooth" });
      if (instant) render();
    } else {
      setActive(idx);
      render();
    }
    if (focus) requestAnimationFrame(() => $(`.case-dot[data-idx="${idx}"]`)?.focus({ preventScroll: true }));
  }

  function onDotKey(e) {
    const map = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1, Home: -N, End: N };
    if (!(e.key in map)) return;
    e.preventDefault();
    goTo(state.active + map[e.key], { focus: true });
  }

  /* ---------- focus card ---------- */
  function renderFocus(c) {
    const card = $("#focus");
    card.className = `focus-card rf-${c.remedy ?? "none"}${state.collapsed ? " is-collapsed" : ""}`;
    const row = (label, val) => [el("dt", { text: label }), el("dd", { text: val ?? "NA" })];
    card.replaceChildren(
      el("div", { class: "focus-top" },
        el("p", { class: "focus-date" }, el("time", { datetime: c.date, text: fmtDate.format(dateOf(c)) })),
        el("button", { type: "button", class: "focus-toggle", "aria-expanded": String(!state.collapsed), "aria-controls": "focus-body", "aria-label": state.collapsed ? "Show case details" : "Hide case details", onclick: toggleFocus })
      ),
      el("h3", { class: "focus-title" }, el("a", { href: c.url, text: c.title, target: "_blank", rel: "noopener" })),
      el("div", { id: "focus-body", class: "focus-body" },
        el("p", { class: "focus-meta", text: regionName(c.region) }),
        el("dl", {},
          row("Claim", c.claim),
          row("Justification", c.justification),
          row("Case significance", c.significance)
        )
      )
    );
  }
  function toggleFocus() {
    state.collapsed = !state.collapsed;
    renderFocus(cases[state.active]);
    $(".focus-toggle").focus();
  }

  /* ---------- regional ---------- */
  function renderRegions() {
    const ol = $("#regions");
    regions.forEach(r => {
      const rc = cases.filter(c => c.region === r.id);
      const total = r.outcomes.expands + r.outcomes.mixed + r.outcomes.contracts;
      const seg = (k, label) => r.outcomes[k]
        ? el("span", { class: `o-${k}`, style: `width:${(r.outcomes[k] / total) * 100}%`, title: `${label}: ${r.outcomes[k]} of ${total}` })
        : null;
      ol.append(el("li", { class: "region" },
        el("h3", { text: r.name }),
        el("div", { class: "bar", role: "img", "aria-label": `${r.name}: ${r.outcomes.expands} expands, ${r.outcomes.mixed} mixed, ${r.outcomes.contracts} contracts expression` },
          seg("contracts", "Contracts expression"), seg("mixed", "Mixed outcome"), seg("expands", "Expands expression")),
        el("div", { class: "region-dots", role: "img", "aria-label": `${rc.length} cases` },
          rc.map(c => el("span", { class: "region-dot", title: c.title }, dotGraphic(c))))
      ));
    });
  }

  /* ---------- intro background (port of the original's Background component) ---------- */
  const intro = { children: [] };
  const setHeaderH = () => document.documentElement.style.setProperty("--header-h", `${$(".site-header").offsetHeight}px`);
  function renderIntroBg() {
    setHeaderH();
    const parent = cases.find(c => c.id === "google-spain") ?? cases[0];
    $("#parent-dot").append(dotGraphic(parent, "intro"));

    const box = $("#child-dots");
    const w = box.clientWidth, h = innerHeight;
    let side = "left";
    intro.children = cases.filter(c => c !== parent).map(c => {
      const band = w / 5;
      const x = (side === "left" ? 0 : w - band - 50) + band * Math.random();
      const y = h * Math.random();
      const scale = Math.max(Math.random(), 0.5);
      const offset = Math.random() * h / 2;
      side = side === "left" ? "right" : "left";
      const n = el("div", { class: "child-dot" }, dotGraphic(c));
      box.append(n);
      return { n, x, y, scale, offset };
    });
  }
  function renderIntroScroll() {
    const h = $(".intro").offsetHeight || 600;
    const v = Math.max(1 - scrollY / h, 0);
    const b = innerWidth > 1024 ? innerWidth / 60 : innerWidth / 30;
    const scale = clamp(v * b, 1, 30);
    const p = $("#parent-dot");
    p.style.transform = `scale(${scale})`;
    p.style.opacity = scale > 1 ? 1 : 0;
    $("#child-dots").style.opacity = v;
    intro.children.forEach(d => {
      d.n.style.transform = `translate(${d.x}px, ${d.y + (1 - v) * -d.offset}px) scale(${d.scale})`;
    });
  }

  /* ---------- boot ---------- */
  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; render(); renderIntroScroll(); });
  };

  function rebuild() {
    const keep = Math.max(0, state.active);
    layout();
    renderTimeline();
    sizeSection();
    state.active = -1;
    if (state.scrolly) render(); else { setActive(keep); render(); }
  }

  // read the deep link before the first render rewrites the URL
  const initial = cases.findIndex(c => c.id === new URLSearchParams(location.search).get("case"));

  renderStatic();
  renderRegions();
  renderIntroBg();
  renderIntroScroll();
  rebuild();
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", () => { setHeaderH(); onScroll(); });
  mqStatic.addEventListener("change", rebuild);

  // deep link: ?case=<id> jumps straight to that point in the journey
  if (initial > 0) requestAnimationFrame(() => goTo(initial, { instant: true }));
})();
