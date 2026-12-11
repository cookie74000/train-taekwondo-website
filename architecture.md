# Public website architecture

The existing public website is static HTML/CSS/JavaScript on GitHub Pages, repository `cookie74000/train-taekwondo-website`, canonical domain `www.traintaekwondo.co.uk`. The instructor dashboard is a separate React/Vite/Express project in `/home/ubuntu/tkd-dashboard`; it is not the public website's frontend. The restored partial public files remain in `/home/ubuntu/train-taekwondo-timetable-update`; a full clean Git clone was recovered to `/home/ubuntu/train-taekwondo-january` without altering those originals.

## January intake implementation

`january-intake.html` contains crawler-readable programme copy and all 13 beginner class cards. `january-intake.css` adds scoped responsive styling. `january-classes.json` is the single manual source of weekly class details and confirmed availability. `january-availability.mjs` implements validated, expiring availability states and age/class matching; `january-intake.mjs` handles filters, selection, enquiry form, analytics and updates. The existing public dashboard contact proxy remains the submission endpoint. No framework or dependency changes, new database or live-capacity claim.

## Design

Reuse the club's black-and-gold martial-arts aesthetic with clearer contemporary campaign layout. Principles: confident large typography, real class photography, availability before long explanations, and honest small-group positioning. Gold provides the core club identity; purple distinguishes Spectrum Skillz without implying disability from a photograph. A left-aligned editorial hero sits alongside a wide real Ninja class photograph; a contrasting gold proof strip leads into a light-touch dark class board. Thin rules, programme labels and generous spacing avoid the crowded old multi-page approach.

Headings use Russo One with Arial fallback; body uses Lato with system sans-serif fallback. Large touch targets, visible keyboard focus, native details controls, reduced-motion support and mobile sticky action. No animated scarcity, fake counters or decorative generated children. Voice is direct, parent-centred and reassuring: “A new year. A place to grow.” / “Choose your class. We'll confirm your place.” Signature gold `#ffd54a`; palette dark `#0b0e12`, white `#f7f7f4`, muted `#b5bbc3`, purple `#d1a5ff`. Official image logo remains intact.

## Availability

Per-class `remaining` is null until owner confirmation and requires `checkedAt`. Nonnegative integer counts younger than seven days are shown exactly; zero displays Full / waiting list, one to three Last places, larger counts Available. Stale, invalid, missing or future-dated counts are treated as unknown. Dates are displayed as manual snapshots; the page never calls them live. An enquiry does not reduce a count or guarantee booking.

## Review and delivery

Preview files are mirrored into the dashboard's existing `client/public` solely so the owner can review the new static page using the already-migrated server. Tests use pure Node unit tests and isolated/mocked browser requests; no real lead submissions or managed database writes. GitHub Pages publication of this new campaign page is separate from dashboard deployment.
