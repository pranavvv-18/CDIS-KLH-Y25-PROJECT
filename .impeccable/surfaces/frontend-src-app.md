---
version: 1
slug: "frontend-src-app"
primary_target: "frontend/src/app"
related_targets: []
---

# Surface: Complaint & Grievance portal (all authenticated app screens + auth)

Mode: Operate. Audience: students, administrators, staff resolvers at one campus; review panel on a desktop projector. Task: file, triage, assign, resolve and track complaints. Constraints: demo data, demo auth, browser-only persistence, all labelled.

## Direction contract

THESIS: A complaint is a journey across campus, so the portal reads like the campus's own wayfinding system: navy signboards, plain direction, "you are here". It refuses the grey SaaS dashboard of icon-tile KPI cards and pastel pills.

OWN-WORLD: Signboard navy shell (#0F1F3D family) with white lettering; cool off-white ground; white work surfaces ruled with 1px hairlines; one wayfinding blue for action and selection; signage amber reserved for the "you are here" marker. Overpass (Highway Gothic lineage) for all UI, Overpass Mono only for complaint references and numerals in data. Corners 6px; plates are square-shouldered.

STORY: Every visitor sees at once where each complaint stands, who owns it, and the next step; the panel can walk all three roles in minutes.

FIRST VIEWPORT: Navy sidebar rail with role-specific sections and live counts; header with breadcrumb, search, demo role switcher, user menu. Dashboard leads with a status "route board" (the lifecycle as a signpost strip with counts per stop), then a ruled table of complaints needing attention, then charts.

FORM: Campus wayfinding signage, position 4 of 7 on the grounded list; seed:b8e13093c0b777a7. Signature move: the lifecycle route (signpost strip with arrowed stops and an amber "you are here" marker) on details, lists and dashboards. Raises: hairline-ruled density (from high-density web); the reference number as identity (from catalog sleeve); nav shows extent via counts (from tab rail).

FINISH: unreviewed and undocumented is unfinished; the run ends with DESIGN.md written from the built world and a finish review.
