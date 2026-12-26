# Navi Start Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** A static start page with search, daily shortcuts and a live sky.
**Architecture:** Pure logic in `js/sun.js` and `js/search.js`; `js/main.js` does all DOM work; shortcuts come from `data/navigation.json`.
**Tech Stack:** HTML, CSS, ES modules, `node --test`. No dependencies, no build.
**Spec:** `docs/superpowers/specs/2026-12-26-start-page-design.md`

## Global Constraints
- No third-party requests on page load; fonts and icons are in the repo.
- Links and searches open in a new tab. Theme follows the system. `noindex`.

## Visual direction
Sky header: today's sun altitude in Edmonton, plotted over 24 hours, coloured by the sun's real height.
Ground `#EEF2F8` / `#0F1830`, ink `#14213D` / `#E6ECF8`, action blue `#2450C4` / `#9DB8FF`, sun `#FFB43A`.
Mona Sans throughout, expanded and light for the clock. No cards around shortcut groups.

## Review Focus
- Corrupt or blocked localStorage: page still works.
- Query with `&`, `#`, `$&` or Chinese text: encoded intact.
- Filters filled but main box empty: search still runs.
- Shortcut file fails to load: search works, message shown.
- `/` typed in a filter field: stays in the field.

### Task 1: Sun
- [x] Tests, then `altitude(ms, lat, lon) -> degrees`, `sunTimes(startMs, endMs, lat, lon) -> {rise, set}`, `skyColors(alt) -> [top, bottom]`. Known values: 21 Dec 2026 about 08:48/16:17, 21 Jun 2026 about 05:05/22:07 Edmonton time (within 4 min).
### Task 2: Search
- [x] Tests, then `composeQuery(filters, engineKey)`, `buildUrl(engineKey, filters, category)`, `parseRecents(raw)`, `addRecent(list, query, time)`. Language: `lr` for Google and Scholar, `language:` Bing, `lang:` Brave, omitted elsewhere. Author: `author:` for Scholar, quoted name elsewhere.
### Task 3: Shortcuts
- [x] Test that every item has a name, an https URL, and an icon file that exists; then create the data and icons from the blog's list.
### Task 4: Page
- [x] Build it, remove the April 2025 port, check in a browser at 1440, 768 and 390 px, light and dark, and at different times of day.
### Task 5: Deploy
- [ ] Push, connect Vercel, add the domain, verify HTTPS.
