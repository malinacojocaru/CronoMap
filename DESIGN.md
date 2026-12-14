---
name: CronoMap
description: Historic maps of Bucharest read as a Metrorex metro plan — tours are lines, monuments are stations.
colors:
  bg: "#f4f5f7"
  surface: "#ffffff"
  panel: "#eef0f3"
  line: "#e1e4e9"
  line-strong: "#c8ccd3"
  ink: "#16181d"
  ink-2: "#454b55"
  ink-3: "#646b76"
  m1-yellow: "#f2b705"
  m1-ink: "#5c4500"
  m1-tint: "#fff4cc"
  m2-blue: "#1f5bd8"
  m2-hover: "#1849b3"
  m2-press: "#133a8f"
  m2-tint: "#e8effc"
  m3-red: "#d7322b"
  m3-tint: "#fdeceb"
  m4-green: "#1e9a55"
  m4-ink: "#146b3b"
  m4-tint: "#e5f5ec"
  m5-orange: "#ee7f1a"
  m5-ink: "#8a4300"
  m5-tint: "#fdf0e3"
  danger: "#b42318"
  danger-tint: "#fdecea"
typography:
  display:
    fontFamily: "Overpass, system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "2rem"
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Overpass, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 750
    lineHeight: 1.2
    letterSpacing: "-0.015em"
  body:
    fontFamily: "Overpass, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Overpass, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 700
    lineHeight: 1.3
  mono:
    fontFamily: "'Overpass Mono', ui-monospace, 'SFMono-Regular', Menlo, monospace"
    fontSize: "0.92em"
    fontWeight: 500
rounded:
  sm: "10px"
  md: "14px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "14px"
  lg: "20px"
  xl: "40px"
components:
  button-primary:
    backgroundColor: "{colors.m2-blue}"
    textColor: "#ffffff"
    rounded: "{rounded.sm}"
    padding: "0 16px"
    height: "40px"
  button-primary-hover:
    backgroundColor: "{colors.m2-hover}"
  button-primary-active:
    backgroundColor: "{colors.m2-press}"
  button-tour:
    backgroundColor: "{colors.m3-red}"
    textColor: "#ffffff"
    rounded: "{rounded.sm}"
    height: "40px"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    height: "40px"
  button-danger:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.danger}"
    rounded: "{rounded.sm}"
    height: "40px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "10px 12px"
    height: "44px"
  badge:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.pill}"
    padding: "0 10px"
    height: "24px"
  tab-active:
    backgroundColor: "{colors.ink}"
    textColor: "#ffffff"
    rounded: "{rounded.pill}"
    height: "38px"
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.md}"
    padding: "20px 22px"
---

# Design System: CronoMap

## Overview
**Creative North Star: "Plan de metrou"**

CronoMap reads like Bucharest's Metrorex network signage. Every guided tour is a metro line and every monument is a station: tours render as colored bars with thick-ringed station dots, and the five Metrorex line colors each carry a fixed job. The system refuses two clichés the brief names explicitly — the sepia old-map look and the generic blue SaaS map tool — by staying on a white ground with near-black ink and a single cool-gray panel layer, letting the line colors do the talking.

The face is Overpass, Metrorex's signage lineage, used for all UI. Overpass Mono appears only for LMI codes and numeric facts. Forms are flat and quiet; the map is the product, and every screen leads back to it.

**Key Characteristics:**
- White ground, near-black ink, one cool-gray panel tier — no shadows except on lifted/floating surfaces.
- Five line colors with assigned roles; color is never decorative.
- Station grammar: round dots with thick colored rings sit on colored bars (`.line-h`, `.line-v`).
- Pill navigation and pill tabs; the active pill is solid black ink.
- Overpass everywhere; Overpass Mono reserved for codes and tabular numbers.

## Colors
A neutral white-and-gray stage carrying five saturated Metrorex line accents, each with one job.

### Primary
- **M2 Blue** (`#1f5bd8`): primary actions and the monument feature layer. Hover `#1849b3`, press `#133a8f`, tint `#e8effc`. Also the focus-ring, caret, link, and Calcite/ArcGIS brand color.

### Secondary (line accents, by role)
- **M1 Yellow** (`#f2b705`): the role roundel and current-user marks. Ink `#5c4500`, tint `#fff4cc` (also the text-selection background).
- **M3 Red** (`#d7322b`): guided-tour lines and the tour-start button. Tint `#fdeceb`.
- **M4 Green** (`#1e9a55`): "înscris" (enrolled) and success. Ink `#146b3b`, tint `#e5f5ec`.
- **M5 Orange** (`#ee7f1a`): personal saved routes. Ink `#8a4300`, tint `#fdf0e3`.

### Neutral
- **Ink** (`#16181d`): body text, active pill/tab fill, the `.when` date panel.
- **Ink-2** (`#454b55`): secondary text and subtitles.
- **Ink-3** (`#646b76`): muted text, hints, placeholders.
- **Bg** (`#f4f5f7`): page background. **Surface** (`#ffffff`): cards, inputs, dots. **Panel** (`#eef0f3`): tabs track, counts, disabled fields. **Line** (`#e1e4e9`) / **Line-strong** (`#c8ccd3`): borders and the "past/closed" line color.

### Feedback
- **Danger** (`#b42318`) on tint `#fdecea`: error alerts and destructive buttons.

### Named Rules
**The One-Job Rule.** Each line color maps to exactly one meaning (M1 you, M2 primary/monuments, M3 guided tours, M4 enrolled/success, M5 saved routes). Never reuse a line color for an unrelated purpose.

**The Past-Is-Gray Rule.** Closed/past tours drop their line color for `--cm-line-strong` (`.line-h.past`, `.when.past`, `.state-past`), signaling "no longer actionable" without a new color.

## Typography
**Display & Body Font:** Overpass (fallback `system-ui, -apple-system, 'Segoe UI', sans-serif`), a signage-derived grotesque used for the entire UI. **Mono Font:** Overpass Mono (fallback `ui-monospace, 'SFMono-Regular', Menlo, monospace`), used only for LMI codes and numeric facts. Both are self-hosted woff2 in `public/fonts/` (latin + latin-ext subsets, variable weight, `font-display: swap`). Numerals use `font-variant-numeric: tabular-nums` wherever they align (`.num`, dots, dates, facts).

### Hierarchy
- **Page title** (`.page-title`, 800, 2rem, tracking `-0.025em`): screen headline.
- **Section / Tour / Headline** (`.section-title` 750/1.25rem; `.tour-title` 750/1.25rem): group and card headings.
- **Body** (16px, weight 400, line-height 1.5): default running text.
- **Label** (`.field label`, 700, 0.875rem): form labels, badges, states.
- **Small / hint** (0.875rem, ink-3): hints and metadata.
- **Mono** (`.mono`, `.stop-code`, `.cm-popup-code`, 0.75–0.92rem): LMI codes and figures.

Headings set `line-height: 1.2`, `letter-spacing: -0.015em`, and `text-wrap: balance`.

## Layout
Centered single-column containers over the full-bleed map. Standard page `.page` is `max-width: 1040px`, padding `40px 24px 64px`; narrow forms `.page-narrow` are `max-width: 440px`. The map fills the viewport below a fixed `60px` top bar (`--cm-nav-h`). Vertical rhythm comes from `.section` (40px top margin), `.stack` (14px gap), and `.row` (8px gap). Spacing steps cluster around 4 / 8 / 14 / 20 / 40px.

**Responsive breakpoints** (each defined once, at the component that needs it):
- **920px** — navbar collapses.
- **760px** — map tour panel becomes a bottom sheet instead of the 380px left panel.
- **720px** — admin table reflows.
- **640px** — pages tighten (`.page` padding `28px 16px 48px`, title → 1.625rem); the `.tour` card goes single-column and the `.when` date block turns from a vertical stack into a horizontal strip.

`prefers-reduced-motion: reduce` collapses all transitions and animations to ~0.

## Elevation & Depth
Mostly flat: surfaces are separated by the `--cm-line` border and the gray panel tier, not shadows. Depth is reserved for things that float above the map.

**Shadow Vocabulary:**
- `--cm-shadow`: `0 1px 2px rgba(22,24,29,0.06), 0 4px 12px rgba(22,24,29,0.05)` — resting raised surfaces.
- `--cm-shadow-lift`: `0 6px 24px rgba(22,24,29,0.14)` — floating panels (map tour panel / bottom sheet, popups).

Focus is a ring, not a shadow: `3px solid var(--cm-m2)` with `2px` offset (`:focus-visible`); inputs add `box-shadow: 0 0 0 3px rgba(31,91,216,0.2)` on focus.

## Shapes
Two radii plus a pill: cards and large containers `--cm-radius` (14px); buttons, inputs, alerts, photos `--cm-radius-sm` (10px); nav, tabs, badges, and counts fully round (`999px`). Borders are hairline `1px` in `--cm-line` / `--cm-line-strong`. The signature form is the circle: station dots and roundels are perfect circles with thick colored rings (4–5px borders), and the colored line bars are flat 6px rectangles.

## Components
Lead values are literal from `src/styles.css`.

**Buttons** (`.btn`, min-height 40px, radius 10px, weight 700, press nudges `translateY(1px)`, disabled `opacity: 0.5`):
- `.btn-primary` — M2 blue, white text; hover `#1849b3`, active `#133a8f`.
- `.btn-tour` — M3 red, white text; hover `#b9271f` (used to start/guided actions).
- `.btn-secondary` — white, strong-line border; hover panel fill.
- `.btn-ghost` — transparent; hover panel fill, ink darkens.
- `.btn-danger` — white with red text and `#efc4bf` border; hover danger tint.
- Sizes: `.btn-sm` (34px), `.btn-icon` (34×34), `.btn-block` (full width).

**Inputs** (`.input`, `.textarea`, `.select`, min-height 44px, radius 10px, 1px strong-line border, caret M2): hover border `#aeb3bb`; focus M2 border + `0 0 0 3px rgba(31,91,216,0.2)` ring; disabled on panel fill. `.field` stacks label (700/0.875rem) + control + `.hint`. `.checkbox` is an 18px box with inline label.

**Badges** (`.badge`, pill, 24px, 700/0.8125rem, panel by default): `.badge-own` yellow tint/ink (current user), `.badge-blue` blue tint on press-ink, `.badge-success` green tint/ink. `.count` is a pill tally on panel fill.

**State marks** (`.state`, 14px dot + label, station-marker metaphor):
- `.state-open` — red ring, white fill (open to enroll).
- `.state-enrolled` — solid green fill (înscris).
- `.state-own` — solid yellow fill (your tour).
- `.state-past` — gray ring with a diagonal slash fill (closed/past).

**Station diagrams** — the signature component. `.line-h` is a horizontal scroller: stations (132px cells) hang off a 6px colored bar with 20px ringed dots; first/last caps trim the bar. `.line-v` is a vertical list: a 6px connector runs between 28px numbered dots (`.dot`), with `.stop-name` and mono `.stop-code`. Line color comes from `--line`, switched by modifier: default M3 red, `.salvat` M5 orange, `.past` gray.

**Date block** (`.when`): a departures-board tile, 76px, ink background, white `.when-day` (1.75rem/800), uppercase gray `.when-month`, and yellow `.when-time` behind a divider. `.when.past` goes to panel gray. At 640px it flips to a horizontal strip.

**Roundel** (`.roundel`): 34px solid circle, white glyph; line color via `--line`, default M3 red, `.roundel-salvat` M5 orange. The wordmark/role mark; shrinks to 28px inside `.section-title`.

**Tabs** (`.tabs` / `.tab-btn`): a pill segmented control on a panel track; the active tab is solid ink with white text, and its nested `.count` goes translucent white.

**Tour card** (`.tour`): two-column grid (date/roundel + body), 18/20px gaps; `.tour-head`, `.tour-meta` (icon rows, ink-3 icons), `.tour-desc`, `.tour-actions`. `.tour.is-past` dims the title. Single-column at 640px.

**Empty & loading states:** `.empty-state` is a dashed-border surface, centered, with a `.empty-line` mini station diagram drawn in dashed gray (dot + track). `.skeleton` / `.skeleton-card` (168px) shimmer via the `cm-shimmer` gradient sweep (1.4s linear), disabled under reduced motion.

**ArcGIS popup** (`.cm-popup`): monument detail inside the SDK popup — `.cm-popup-photo` (full-width, max 200px, cover, 10px radius), `.cm-popup-facts` (two-column `dt`/`dd`, mono `.cm-popup-code`), `.cm-popup-desc` (ink-2), and `.cm-popup-link` in M2 blue. Calcite tokens are mapped to the system: `--calcite-font-family` → Overpass, brand/hover/press/focus → M2 blue ramp.

## Motion
One easing curve, `--cm-ease` = `cubic-bezier(0.16, 1, 0.3, 1)`, at ~160ms for all interactive transitions (buttons, inputs, tabs). The only looping animation is the skeleton shimmer (1.4s linear). Button press is a 1px downward nudge. All motion respects `prefers-reduced-motion: reduce`.

## Do's and Don'ts

### Do:
- **Do** map each line color to its one role — M2 blue primary/monuments, M3 red guided tours, M4 green enrolled, M1 yellow you, M5 orange saved routes.
- **Do** render tours and routes with the station grammar (`.line-h` / `.line-v`, ringed dots on colored bars) instead of plain lists.
- **Do** use Overpass Mono only for LMI codes and numbers; keep tabular numerals for anything that aligns.
- **Do** gray out past/closed states (`line-strong`, `.state-past`, `.when.past`) rather than inventing a new color.
- **Do** reserve shadows for surfaces that float over the map (`--cm-shadow-lift`); separate everything else with the hairline border.

### Don't:
- **Don't** introduce sepia/old-map tones or a generic blue SaaS chrome — the system is white ground, near-black ink, and Metrorex accents.
- **Don't** add a third radius or a new accent hue; stay within 10/14px, the pill, and the five line colors.
- **Don't** reuse a line color for an unrelated purpose (e.g., red on anything but guided tours).
- **Don't** use color as the only signal — states pair color with a dot/fill shape and a label.
- **Don't** add motion beyond the ~160ms `--cm-ease` transitions and the shimmer, and never ignore reduced-motion.
