# MapPoster Improvements Guide and Change Log

## Purpose
This file is the working guide for iterative improvement of the project and the running log of completed changes.

## How to Use
- Keep backlog prioritized from highest impact to lowest.
- Mark each item status: TODO, IN_PROGRESS, DONE, BLOCKED.
- For every completed change, add a log entry with date, files changed, and validation.

## Improvement Backlog (Prioritized)

1. [DONE] Fix export format mismatch
- Problem: SVG is available in UI/types but export logic does not implement SVG branch.
- Target files: src/components/Sidebar.tsx, src/app/page.tsx, src/lib/export/canvas.ts
- Success: either true SVG export exists or SVG option is removed from UI/types.

2. [DONE] Fix coordinates toggle behavior in export
- Problem: Coordinates are always drawn in export even when hidden in UI.
- Target files: src/app/page.tsx, src/lib/export/canvas.ts
- Success: exported poster respects showCoordinates setting.

3. [DONE] Move geocoding behind server route
- Problem: Browser-side geocoding with User-Agent header is unreliable and policy-sensitive.
- Target files: src/lib/geocoding.ts, src/app/api/*
- Success: client calls internal API route with proper rate-limit/caching handling.

4. [DONE] Resolve lint errors and strengthen types
- Problem: explicit any usage and ts-ignore create maintainability risk.
- Target files: src/components/Sidebar.tsx, src/lib/export/canvas.ts, src/lib/mapStyle.ts, src/components/Map.tsx
- Success: npm run lint returns zero errors.

5. [DONE] Improve export readiness robustness
- Problem: map readiness check may resolve before complete visual render.
- Target files: src/lib/export/canvas.ts
- Success: export waits for stable map render (idle + tile readiness with timeout fallback).

6. [DONE] Harden marker rendering
- Problem: marker SVG is built with innerHTML.
- Target files: src/components/Map.tsx
- Success: marker element built without direct HTML injection.

7. [DONE] Fix theme data quality and add validation
- Problem: invalid hex value exists in theme JSON.
- Target files: src/data/themes.json, optional schema validator module
- Success: all theme values pass validation.

8. [DONE] Remove dead dependencies/imports and add tests
- Problem: unused packages/imports and no tests.
- Target files: package.json, src/lib/mapStyle.ts, test files
- Success: dependency list is minimal and critical flows are test-covered.

9. [DONE] Fix layout and overlay preview rendering
- Problem: overlay layout positioning and gradient rely on utility classes that are not defined or imported, so labels may not overlay the map as intended.
- Target files: src/app/page.tsx, src/app/globals.css
- Success: every layout preset renders its labels and map in the intended positions across supported preview sizes.

10. [DONE] Match PDF page dimensions to print presets
- Problem: pixel dimensions are passed to jsPDF with pixel units, producing pages that do not match the selected physical paper size.
- Target files: src/app/page.tsx, src/lib/export/canvas.ts
- Success: exported PDFs use the correct physical dimensions for A4, A3, and square presets.

11. [DONE] Keep preview and exported poster consistent
- Problem: preview and export differ in label casing and map border/shadow decoration, and coordinate directions are always shown as north/east.
- Target files: src/app/page.tsx, src/components/Map.tsx, src/lib/export/canvas.ts
- Success: preview and exported image/PDF match for label text and map framing, and coordinates use correct hemisphere directions.

12. [TODO] Add print-focused preview confirmation
- Problem: users can edit a scaled poster preview and export, but cannot separately verify physical page dimensions and print margins before downloading.
- Target files: src/app/page.tsx, src/components/Sidebar.tsx, src/app/globals.css
- Success: users can inspect the selected print size and margins in a clear print-preview state before export.

13. [TODO] Save and share designs
- Problem: a refresh loses the design.
- Target files: src/app/page.tsx
- Success: designs are kept in the browser and can be opened from a link.

14. [TODO] More sizes, colours and vector export
- Problem: only A4, A3 and square exist, colours come from a fixed list, and exports are images.
- Target files: src/lib/poster/*
- Success: larger sizes, landscape, custom colours, and SVG or vector PDF export.

15. [TODO] Shared search limiter
- Problem: the search rate limit is kept in memory, so each server instance has its own.
- Target files: src/lib/server/nominatim.ts
- Success: the limit holds across all instances, or the app uses its own geocoder.

## Change Log

## 2026-12-29
- Completed: Backlog items 2 to 11.
  - The preview and the export now share one layout and drawing module, src/lib/poster.
  - Also: map credit on exports, motorways, rivers and paths, a pin that stays on its place, theme colours on the whole poster, larger text, security headers, dependency upgrades, CI and Dependabot.
  - Validation: lint, type check, unit tests, build and browser tests that compare the preview with the exported file.

## 2026-06-14
- Completed: Backlog item 1 (Fix export format mismatch).
  - Files: src/components/Sidebar.tsx, src/app/page.tsx, src/lib/export/canvas.ts, IMPROVEMENTS.md
  - Validation: UI format selector now lists PNG/JPEG/PDF only; export types now match implemented branches.

## 2026-06-01
- Added baseline reverse-engineered requirements document.
  - File: REQUIREMENTS.md
  - Validation: manual review of source modules and lint output.
- Added improvements guide and structured backlog with success criteria.
  - File: IMPROVEMENTS.md
  - Validation: backlog aligns with current known issues.
- Added low-token response skill template for user customization.
  - File: skill.md
  - Validation: template includes concise response constraints and output format.
