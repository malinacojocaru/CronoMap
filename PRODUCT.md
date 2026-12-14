# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Three audiences, all confirmed as equally important:

- **Grader at the M2 and final demos** (ISI 2026 course), watching on a laptop or a projector. They check the rubric: ArcGIS SDK integration, GIS data as layers, Firebase backend, advanced GIS features, auth with roles, and one distinctive element.
- **Vizitator** planning or following a walk through Bucharest's historic monuments, often on a phone, outdoors.
- **Ghid turistic and administrator** at a desktop: guides create and edit guided tours and see who enrolled; admins change user roles and moderate tours.

## Product Purpose

CronoMap overlays old maps of Bucharest (1900, 1911, 1934) on today's map, lets people swipe between years, and builds walking routes between historic monuments (LMI codes, from Wikidata). Guides publish dated guided tours that visitors can join. Success: a visitor understands how a place changed and can walk it; a grader sees every rubric item working.

## Positioning

The mechanism is time on the map: historic rasters georeferenced over the current basemap, with monuments as live features and walking routes drawn between them. It is specific to Bucharest and its LMI monument registry.

## Operating Context

- Angular 19 standalone app, ArcGIS Maps SDK for JavaScript (map components: `arcgis-map`, search, locate, zoom), Firebase Auth + Firestore, Firebase Hosting.
- Team of three students; teammates have open PRs touching the map screen (old-map panel, swipe).
- Routes: `/` map, `/login`, `/trasee-ghidate`, `/trasee`, `/ghid` (role ghid), `/admin` (role admin).

## Capabilities and Constraints

- Roles: `vizitator` (default), `ghid`, `admin`. Guests can browse the map and guided tours.
- Guided tours (`trasee_ghidate`): name, description, date/time, ordered monuments, participants. Past tours stay visible but closed to enrolling, cancelling, and editing.
- Saved personal routes (`trasee`): name, monuments, distance km, duration min.
- Admin panel has placeholder slots for the monument Editor widget and the old photos collection (teammates' features).
- UI is Romanian only.
- Logic (services, guards, Firestore rules, signals and effects) must not change during UI work.

## Brand Commitments

- Name: CronoMap. No other visual commitments; the earlier look may be replaced entirely.

## Evidence on Hand

- `public/data/monumente.geojson`: monuments with name, LMI code, year, description, photo URL, Wikidata link.
- Public-domain old maps from Wikimedia Commons (1900, 1911, 1934), stored locally in `data/harti/` (gitignored).
- No testimonials, statistics, or user counts exist; do not invent any.

## Product Principles

1. The map is the product; every other screen leads back to it.
2. Time is the organizing idea: years, dates, and "before and now" should read clearly everywhere.
3. Role-specific actions appear only for the role that can use them.
4. Truthful states: past, enrolled, own tour, loading, and errors are always explicit.
