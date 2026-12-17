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

## Intro

A port of the original plugin's Background component (`columbia-case-viz`):

- The big green and mint rings are the first case's dot drawn as an "intro" dot (no white border, translucent
  highlight circle), in a fixed layer scaled to `innerWidth / 60`. As you scroll through the intro, it shrinks
  back to dot size and disappears.
- The other 31 cases are 45px child dots, placed at random in alternating left and right fifths of the page,
  at a random scale (0.5–1) and parallax offset. They drift up and fade as you scroll.
- All dots use the original SVG and colours (green `#6ce49c`, orange `#ffa800`, dark blue `#112378`,
  blue `#6ca0e4`, grey `#445264`).

## How the timeline works

Like the original, Principle Status is scroll-driven. The section is tall, and its panel stays pinned while
you scroll. Every 160px of scroll moves one case forward in date order:

- dots appear as their date is reached; earlier dots fade back, and the current one glows
- the left overview timeline is pinned to the chart and spans it top to bottom, one segment per year;
  each segment fills downwards as the scroll passes through that year, and its label and case ticks
  appear as they are reached (the current case's tick turns black)
- the dot track is stretched to 240px per year and scrolls so the current case sits mid-chart
- In Focus shows the current case; its colour follows the remedy, as in the original

Below 1000px wide, the chart is drawn whole and static. Tapping a dot shows it In Focus.

## Small additions

- Dots are labelled buttons. Click one to scroll to it; arrow keys, Home and End step through the cases.
- `?case=<id>` deep links (e.g. `?case=google-v-cnil`).
- `prefers-reduced-motion` turns off animation.
- The Columbia logo is replaced with a text wordmark.

Content © Columbia Global Freedom of Expression.
