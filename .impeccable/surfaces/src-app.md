---
version: 1
slug: "src-app"
primary_target: "src/app"
related_targets: []
---

# CronoMap app shell and screens

Scope: whole web app (navbar, map `/`, `/login`, `/trasee-ghidate`, `/trasee`, `/ghid`, `/admin`). Mode: Operate. Audience: demo grader on laptop/projector, visitor on a phone outdoors, guide/admin at a desktop. Constraints: Romanian only; logic (services, guards, rules, signals/effects) unchanged; teammates will add old-map and swipe UI to the map later.

## Direction contract

THESIS: Every tour is a metro line and every monument a station; the app reads like Bucharest's Metrorex network signage, refusing the sepia old-map cliché and the generic blue SaaS map tool.

OWN-WORLD: White ground, near-black ink, cool gray panel layer, Metrorex line colors with jobs: M2 blue for primary actions and the monument layer, M3 red for guided-tour lines, M4 green for "înscris" and success, M1 yellow for the role roundel and current-user marks, M5 orange for personal saved routes. Overpass (signage face) for all UI, Overpass Mono only for LMI codes and numbers. Pill nav, 10px buttons, 14px cards, round station dots with thick colored rings.

STORY: The visitor sees the map first, opens "Trasee ghidate", reads each tour as a line of stations with date, guide and state, enrolls, and sees the route on the map as a line diagram. Guides compose a tour by adding stations to a line; admins manage people in a clean table.

FIRST VIEWPORT: White 60px top bar with M roundel wordmark, pill nav (active pill black), user name and yellow role pill at right. Map fills the rest. When a tour is active, a 380px left panel shows its line roundel, title, date line, and a vertical station diagram, with "Închide traseul"; on phones it becomes a bottom sheet.

FORM: Plan de metrou, IMPECCABLE'S PICK card chosen by the user; seed:363c5a936fec09db.

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
