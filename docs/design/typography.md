# Typography

Read this when choosing the type pairing in the direction step.

## Banned (overused AI defaults)

Do not use any of these as display, body or mono face: Inter, Roboto, Arial, Helvetica, system-ui or other default stacks, Space Grotesk, Poppins, Montserrat, Open Sans, Lato, DM Sans, Plus Jakarta Sans, Manrope, Sora, Outfit, Geist, Playfair Display, Space Mono.

## Overused right now (do not pick as a first instinct)

These are not ugly, they are just what generated sites have converged on, so they read as "AI made this": Instrument Serif, Fraunces, Bricolage Grotesque, JetBrains Mono, DM Mono, Cormorant Garamond, Syne. You may use one only if you can say in `DIRECTION.md` why this project needs exactly that face, and never as the whole pairing (at most one of the three roles).

Both lists are starting points the user can edit. If the user names a face to ban or to prefer, that overrides this file.

## Selection method

Do not choose from a remembered list. Choose from the project, then search.

1. Write the mood in three words from the project's subject (for example: "smoke, ledger, heat" or "precise, cold, instrument").
2. Pick a structural direction for display that fits it: high-contrast didone serif, sturdy slab, condensed industrial, wide extended, humanist sans with ink traps, transitional serif, monoline rounded, and so on. The default direction to avoid is "a trendy serif or grotesk because it looks premium".
3. Search the Fontsource or Google Fonts catalog for faces in that direction. Open at least five candidates, and reject any on the banned or overused lists.
4. Choose a quiet text face that contrasts in structure with the display face (serif display gets a plain sans; sans display can get a serif text face).
5. Add a mono only if the page shows data, prices, timestamps or code. Three families at most.
6. If this conversation already produced a design, the new pair must differ in structure from the previous one.

## Pairing logic

- Pair by role and contrast, not by similarity: one voice with character for display, one quiet workhorse for text, and optionally a mono for data, labels and numbers.
- Say why the display face fits the project in `DIRECTION.md`.
- Prefer variable fonts so weight and width can do the work instead of extra families.
- Dark backgrounds make light text look heavier. Bring body weight down a step (often 350 to 400) and open the letter-spacing slightly on small caps and labels.
- Large display type can carry the page. Use a tight line height (about 0.95 to 1.05) and slightly negative tracking, and check it does not collide on two-line wraps at 390 px.

## Loading and checking

- Install with `@fontsource-variable/<name>` (or `@fontsource/<name>` for static) and import it in the entry file, or use a Google Fonts `<link>` with `display=swap`.
- Confirm the package exists before committing to a face: `npm view @fontsource-variable/<name> version`. If it does not exist, try the static `@fontsource/<name>` or pick another face.
- Put the family names in the `--font-*` tokens in `tokens.css`.
- A misspelled or unavailable family falls back silently. Confirm in a screenshot or computed styles that the intended faces render, including italic if the design uses italic display text (not every face ships one).
