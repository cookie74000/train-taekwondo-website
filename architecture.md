# Public website architecture

The existing public website is static HTML/CSS/JavaScript on GitHub Pages, repository `cookie74000/train-taekwondo-website`, canonical domain `www.traintaekwondo.co.uk`. The instructor dashboard is a separate React/Vite/Express project in `/home/ubuntu/tkd-dashboard`; it is not the public website's frontend. The restored partial public files remain in `/home/ubuntu/train-taekwondo-timetable-update`; a full clean Git clone was recovered to `/home/ubuntu/train-taekwondo-january` without altering those originals.

## Main-site current-content maintenance

The December review is content-only: inspect all static HTML for outdated 2026 announcements and internal-link health, then independently review high-traffic core/programme pages. Update now-running class wording and confirmed times without redesigning templates. Historical Spotlights are untouched; expired campaign pages retain historical detail with an unmistakable archive notice and current-intake link. Pending 2027 events use a confirmation-needed message rather than invented dates. Persistent regression tests protect corrected copy, schedules and archive/current routing. Publication remains GitHub Pages main/root; mirrored managed preview content is review-only and does not alter dashboard features or the database.

`grading-submission-status.js` pauses public grading notifications while the next date is unconfirmed. All 14 checklists have a static notice and a guard before their notification handlers; the expired date is no longer sent in payloads. Existing local progress and notification-storage keys remain unchanged. The separate dashboard, historical grading lists and database are not changed. Persistent browser tests prove practice/progress restoration still works and no notification requests are sent.

## January intake implementation

`january-intake.html` contains crawler-readable programme copy, 12 January class cards and a separate upcoming March Pocklington card. `january-intake.css` adds scoped responsive styling. `january-classes.json` is the single manual source of times, town-specific intake dates and owner-confirmed counts. `scripts/build-january-cards.py` generates static cards using the same availability function as the browser via Node; embedded data supports form/filter operation even if JSON refresh fails. `january-availability.mjs` implements validated, expiring availability states and age/class matching; `january-intake.mjs` handles filters, class/date selection, enquiry form, analytics and updates. The existing public dashboard contact proxy remains the submission endpoint. No framework or dependency changes, new database or live-capacity claim.

## Design

Reuse the club's black-and-gold martial-arts aesthetic with clearer contemporary campaign layout. Principles: confident large typography, real class photography, availability before long explanations, and honest small-group positioning. Gold provides the core club identity; purple distinguishes Spectrum Skillz without implying disability from a photograph. A left-aligned editorial hero sits alongside a wide real Ninja class photograph; a contrasting gold proof strip leads into a light-touch dark class board. Thin rules, programme labels and generous spacing avoid the crowded old multi-page approach.

Headings use Russo One with Arial fallback; body uses Lato with system sans-serif fallback. Large touch targets, visible keyboard focus, native details controls, reduced-motion support and mobile sticky action. No animated scarcity, fake counters or decorative generated children. Voice is direct, parent-centred and reassuring: “A new year. A place to grow.” / “Choose your class. We'll confirm your place.” Signature gold `#ffd54a`; palette dark `#0b0e12`, white `#f7f7f4`, muted `#b5bbc3`, purple `#d1a5ff`. Official image logo remains intact.

## Availability

Per-class `remaining` requires owner confirmation and `checkedAt`. Nonnegative integers are shown exactly; zero displays Full / waiting list, one to three Last places, larger counts Available. January snapshots have explicit `expiresAt` at the end of each town's last intake date, avoiding the initial seven-day fallback hiding counts before the campaign. Invalid, missing, future-dated or expired snapshots become unknown. The 23 December date is visible; the page never calls these live. An enquiry does not reduce a count or guarantee booking. An `upcoming` March class has no invented count or January dates and always produces a March waiting-list enquiry.

January date choices derive from each card's `intakeDates`; full / upcoming classes do not offer taster dates. Preferred date and snapshot context travel inside the existing ClubManager Message field, leaving the external API contract intact. Full and upcoming requests share waiting-list semantics with distinct March launch copy. The official logo is rendered at intrinsic aspect ratio; the Ninja portrait uses contained full-image composition. The high-page HeyGen placeholder is static, labelled unavailable, and has no fake play control.

Availability refresh updates both status/CTA and the hero's full-class summary. No separate static full-class prose can contradict it. Without JavaScript, the HTML remains an explicitly historical 23 December snapshot and directs readers to confirm current availability by phone/email. Sending an enquiry locks enabled form controls and class CTAs ignore reselection; the submitted class is captured before awaiting the contact response so success and retry copy cannot drift.

## Review and delivery

Preview files are mirrored into the dashboard's existing `client/public` solely so the owner can review the new static page using the already-migrated server. Tests use pure Node unit tests and isolated/mocked browser requests; no real lead submissions or managed database writes. GitHub Pages publication of this new campaign page is separate from dashboard deployment.
