/* Right to be Forgotten — Principle Journey (local rebuild)
 * Vanilla JS, no build step. Data comes from window.RTBF (data/cases.js).
 */
(() => {
  "use strict";
  const { meta, regions, instruments } = window.RTBF;
  const cases = [...window.RTBF.cases].sort((a, b) => a.date.localeCompare(b.date));

  const STATUS = ["adopted", "partial", "rejected"];
  const STATUS_LABEL = { adopted: "Adopted", partial: "Partially adopted", rejected: "Rejected" };
  const REMEDY_LABEL = { deindex: "De-index", anonymize: "Anonymize", delete: "Delete", other: "Other remedy" };
  const LIAB_LABEL = { search: "Search engine", publisher: "Publisher" };
  const SUPRANATIONAL = /\((CJEU|ECtHR)\)/;
  const YEAR_START = 2014, YEAR_END = 2021; // exclusive end: axis covers 2014–2020

  const $ = (sel, root = document) => root.querySelector(sel);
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

  const fmtDate = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "long", year: "numeric", timeZone: "UTC" });
  const dateOf = c => new Date(c.date + "T00:00:00Z");
  const regionName = id => regions.find(r => r.id === id)?.name ?? id;
  const dotClass = c => c.remedy ? `dot r-${c.remedy} l-${c.liability}` : "dot dot-decision";
  const remedyText = c => c.remedy ? `${REMEDY_LABEL[c.remedy]} · ${LIAB_LABEL[c.liability]}` : "No remedy ordered";
  const ariaFor = c => `${c.title}, ${fmtDate.format(dateOf(c))}, ${c.country}. ${STATUS_LABEL[c.status]}. ${remedyText(c)}.`;

  let selectedIdx = 0;

  /* ---------- static content ---------- */
  function renderStatic() {
    $("#stat-cases").textContent = cases.length;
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
  }

  /* ---------- timeline ---------- */
  const colLeft = i => `calc(var(--tl-gutter) + (100% - var(--tl-gutter)) * ${(i + 0.5) / 3})`;

  function renderTimeline() {
    const tl = $("#timeline");
    const years = YEAR_END - YEAR_START;
    tl.style.height = `calc(var(--year-h) * ${years} + var(--dot))`;
    const span = Date.UTC(YEAR_END, 0, 1) - Date.UTC(YEAR_START, 0, 1);
    const yOf = d => `calc(var(--dot) / 2 + var(--year-h) * ${years} * ${(d - Date.UTC(YEAR_START, 0, 1)) / span})`;

    STATUS.forEach((_, i) => tl.append(el("span", { class: "col-line", style: `left:${colLeft(i)}` })));
    tl.append(el("span", { class: "axis" }));
    for (let y = YEAR_START; y < YEAR_END; y++) {
      tl.append(el("span", { class: "year", "data-year": y, style: `top:${yOf(Date.UTC(y, 0, 1))}`, text: y }));
    }

    // Beeswarm-style placement: keep the date (y) exact, shift sideways (x)
    // into the first free lane so no two dots in a column overlap.
    const MIN_GAP = 110 * 864e5; // ~one dot height at --year-h: 96px
    const LANES = [0, 1, -1, 2, -2, 3, -3];
    const placed = { 0: [], 1: [], 2: [] };
    cases.forEach((c, idx) => {
      const t = dateOf(c).getTime();
      const col = STATUS.indexOf(c.status);
      const near = placed[col].filter(p => Math.abs(t - p.t) < MIN_GAP);
      c._nudge = LANES.find(l => !near.some(p => p.lane === l)) ?? 0;
      placed[col].push({ t, lane: c._nudge });

      tl.append(el("span", { class: "tick", "data-idx": idx, style: `top:${yOf(t)}` }));
      tl.append(el("button", {
        type: "button",
        class: `case-dot ${dotClass(c)}`,
        "data-idx": idx,
        "aria-label": ariaFor(c),
        "aria-pressed": "false",
        tabindex: "-1",
        style: `left:calc(${colLeft(col)} + ${c._nudge} * var(--dot) * 1.05); top:${yOf(t)}`,
        onclick: () => select(idx, { scrollTable: true }),
        onkeydown: onDotKey
      }));
    });
  }

  function onDotKey(e) {
    const map = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1, Home: -Infinity, End: Infinity };
    if (!(e.key in map)) return;
    e.preventDefault();
    const next = Math.max(0, Math.min(cases.length - 1, selectedIdx + map[e.key]));
    select(next, { focus: true });
  }

  /* ---------- focus card ---------- */
  function renderFocus(c) {
    const card = $("#focus");
    card.className = `focus-card st-${c.status}`;
    const row = (label, val) => [el("dt", { text: label }), el("dd", { text: val ?? "Not specified" })];
    card.replaceChildren(
      el("p", { class: "focus-date" }, el("time", { datetime: c.date, text: fmtDate.format(dateOf(c)) })),
      el("h3", { class: "focus-title" }, el("a", { href: c.url, text: c.title, target: "_blank", rel: "noopener" })),
      el("p", { class: "focus-meta", text: `${c.country} · ${regionName(c.region)}` }),
      el("p", { class: "focus-pill" }, el("span", { class: dotClass(c), "aria-hidden": "true" }), `${STATUS_LABEL[c.status]} · ${remedyText(c)}`),
      el("dl", {},
        row("Claim", c.claim),
        row("Justification", c.justification),
        row("Case significance", c.significance)
      ),
      el("div", { class: "focus-nav" },
        el("button", { type: "button", text: "← Previous", disabled: selectedIdx === 0, onclick: () => select(selectedIdx - 1) }),
        el("button", { type: "button", text: "Next →", disabled: selectedIdx === cases.length - 1, onclick: () => select(selectedIdx + 1) })
      )
    );
  }

  /* ---------- regional ---------- */
  function renderRegions() {
    const ol = $("#regions");
    regions.forEach(r => {
      const rc = cases.map((c, idx) => ({ c, idx })).filter(x => x.c.region === r.id);
      const total = r.outcomes.expands + r.outcomes.mixed + r.outcomes.contracts;
      const seg = (k, label) => r.outcomes[k]
        ? el("span", { class: `o-${k}`, style: `width:${(r.outcomes[k] / total) * 100}%`, title: `${label}: ${r.outcomes[k]} of ${total}` })
        : null;
      ol.append(el("li", { class: "region" },
        el("h3", {}, r.name, " ", el("span", { class: "count", text: `(${rc.length})` })),
        el("div", { class: "bar", role: "img", "aria-label": `${r.name}: ${r.outcomes.expands} expands, ${r.outcomes.mixed} mixed, ${r.outcomes.contracts} contracts expression` },
          seg("contracts", "Contracts expression"), seg("mixed", "Mixed outcome"), seg("expands", "Expands expression")),
        el("div", { class: "region-dots" }, rc.map(({ c, idx }) =>
          el("button", { type: "button", class: dotClass(c), "data-idx": idx, "aria-label": ariaFor(c), title: c.title, onclick: () => { select(idx); $("#focus-h").scrollIntoView({ block: "start" }); } })
        ))
      ));
    });
  }

  /* ---------- table ---------- */
  function renderTable() {
    $("#case-table-body").append(...cases.map((c, idx) => el("tr", { "data-idx": idx },
      el("td", {}, el("time", { datetime: c.date, text: c.date })),
      el("td", {}, el("button", { type: "button", text: c.title, onclick: () => select(idx) })),
      el("td", { text: c.country }),
      el("td", { text: STATUS_LABEL[c.status] }),
      el("td", { text: c.remedy ? REMEDY_LABEL[c.remedy] : "—" }),
      el("td", { text: c.liability ? LIAB_LABEL[c.liability] : "—" }),
      el("td", { text: c.claim ?? "n/a" }),
      el("td", { text: c.justification ?? "n/a" })
    )));
    const btn = $("#toggle-table"), wrap = $("#case-table-wrap");
    btn.addEventListener("click", () => {
      const open = wrap.hidden;
      wrap.hidden = !open;
      btn.setAttribute("aria-expanded", open);
      btn.textContent = open ? "Hide table" : "View as table";
    });
  }

  /* ---------- selection ---------- */
  function select(idx, { focus = false, push = true } = {}) {
    selectedIdx = idx;
    const c = cases[idx];
    document.querySelectorAll("[data-idx]").forEach(n => {
      const on = +n.dataset.idx === idx;
      n.classList.toggle("is-selected", on);
      if (n.classList.contains("case-dot")) {
        n.setAttribute("aria-pressed", on);
        n.tabIndex = on ? 0 : -1;
      }
      if (n.classList.contains("tick")) n.classList.toggle("is-active", on);
    });
    const yr = c.date.slice(0, 4);
    document.querySelectorAll(".year").forEach(y => y.classList.toggle("is-active", y.dataset.year === yr));
    renderFocus(c);
    if (focus) document.querySelector(`.case-dot[data-idx="${idx}"]`)?.focus();
    if (push) { try { history.replaceState(null, "", `?case=${encodeURIComponent(c.id)}`); } catch (_) { /* file:// in some browsers */ } }
  }

  /* ---------- boot ---------- */
  renderStatic();
  renderTimeline();
  renderRegions();
  renderTable();
  const initial = new URLSearchParams(location.search).get("case");
  const start = Math.max(0, cases.findIndex(c => c.id === initial));
  select(start, { push: false });
})();
