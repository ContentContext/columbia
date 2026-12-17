# Right to be Forgotten · Principle Journey (local rebuild)

A static rebuild of the password-protected Columbia Global Freedom of Expression page
<https://globalfreedomofexpression.columbia.edu/the-right-to-be-forgotten/>.

No build step and no dependencies apart from Google Fonts. Open `index.html` directly, or serve it:

```sh
python3 -m http.server 8000   # then http://localhost:8000
```

## Structure

```
index.html        page shell (header, sidebar, timeline, focus card, regional, instruments)
css/styles.css    tokens (primitive → semantic → data) + layout
js/app.js         rendering, selection, keyboard nav, URL state
data/cases.js     the dataset (window.RTBF): 32 cases, 5 regions, 3 instruments
```

Data lives in a `.js` file, not `.json`, so the page also works from `file://`.

## Data notes

Extracted on 17 Dec 2026 from the rendered original (the In Focus panel and the timeline positions).

- **status** is the column the original timeline places each case in. Two cases have narrative
  text that differs from their column: NT1 & NT2 (text says "partially adopted", column says adopted)
  and Enrique Santos (text says "refused to apply", column says partially adopted). The column is kept.
- **remedy / liability** only exist in the original as dot styles in the Regional Overview. They were
  mapped to cases in date order within each region. This is a perfect fit for Europe (for example,
  P.H. v. O.G. shows as anonymize/publisher), but some Latin American mappings look off against the
  case text (Graziani is a deletion case but shows as de-index/search engine). Treat it as indicative.
- **Regional outcomes** (expands, mixed, contracts) are aggregate counts measured from the original bar
  widths. The source has no per-case outcome.
- "NA" in the source is stored as `null` and shown as "Not specified".
- Case text is reproduced as published, typos included.
- The "most cited instruments" links point where the original points, even where that looks wrong.
- **Countries = 18** excludes supranational courts (CJEU, ECtHR), matching the original count.

## Changes from the original

- Every dot is a labelled `<button>`. Arrow keys, Home and End move through cases.
- "View as table" alternative for the chart.
- Regional dots are clickable and bring the case into focus.
- Previous / Next buttons on the focus card.
- `?case=<id>` deep links (e.g. `?case=google-v-cnil`).
- Overlapping dots are spread sideways (beeswarm) instead of stacking on top of each other.
- Respects `prefers-reduced-motion`.
- The Columbia logo is replaced with a text wordmark.

Content © Columbia Global Freedom of Expression.
