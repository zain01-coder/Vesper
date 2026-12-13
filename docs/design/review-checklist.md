# Review checklist (run before every report)

Fix failures; do not only report them. If you could not run something, say so.

Build and console
- [ ] Frontend build and lint pass. Browser console has no errors or warnings.
- [ ] Search the repo for mojibake patterns and fix them.

Screens (take real screenshots at 390, 768 and 1440 px; if you cannot run a browser, say so)
- [ ] No horizontal scroll, clipped text, overlapping elements or text on busy backgrounds.
- [ ] Every page has the right title, label and heading style for its tier.
- [ ] The fonts in use are the fonts chosen in DIRECTION.md (check computed styles), not fallbacks.
- [ ] Empty, loading and error states exist and look finished, checked with real empty and populated data.

Consistency
- [ ] Only token colours, spacing and fonts. No hard-coded hex values or one-off sizes.
- [ ] One button style, one form style, one focus style, one table style, one status style.
- [ ] Accent used only within its budget.
- [ ] No decorative icons, no emoji, no fake imagery, no lorem ipsum.
- [ ] Sample or placeholder values are labelled SAMPLE.

Interaction
- [ ] Every button and link works or is clearly marked "coming soon" (not clickable).
- [ ] Keyboard only: tab order is logical, focus is always visible, dialogs trap and return focus, Escape closes.
- [ ] Hover effects only where hover exists. Press feedback exists.
- [ ] Motion matches the tier. With reduced motion on, content is visible and movement is gone.
- [ ] Double clicks on actions do not create duplicates.

Data and roles
- [ ] The UI never calculates money. Numbers come from the server.
- [ ] Sidebar and routes match the role (kitchen, manager, admin). A direct URL for a forbidden page is refused by the server as well as hidden in the UI.
