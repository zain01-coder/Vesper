# VESPER design rules

Read this file first, then the others in the order below. These are rules, not suggestions. If a rule conflicts with something already built, fix the build and say so in your report.

## Reading order
1. README.md (this file): hard rules and the three tiers.
2. operator-screens.md: kitchen board, admin and dashboard pages.
3. tokens.css: colour, surface, easing tokens (reference; if the project already defines tokens, keep its names and make the values match).
4. typography.md: how fonts are chosen and what to avoid.
5. motion-and-hover.md and motion.ts: motion rules and patterns.
6. depth-techniques.md: CSS-only depth for the customer site (Home hero etc.).
7. review-checklist.md: run it before every report.
DIRECTION.template.md is the template for a short DIRECTION.md. Where the files say "DIRECTION.md" or "direction step", write the note in docs/design/DIRECTION.md. They also mention "the skill": ignore that wording, the rules still apply.

## House style (fixed)
- Near-black base `#0b0b0d`, tonal surfaces `#101014 / #141418 / #1b1b21`, hairlines `rgba(255,255,255,0.09)`, warm off-white ink.
- ONE accent: signal yellow `#f2d63a`, near-black text on it. It marks the single primary action in view, a key number, active or live states and focus rings. Not whole headings, not large fills, not many borders. Never on a zero or empty value.
- Glass (backdrop blur) only for the floating customer nav. Glow only for the signature element or the primary action on the customer site. Neither is used on operator screens.
- No decorative icons, no emoji. An icon is allowed only when it does a job (arrow, close, menu), as inline SVG.
- No fake food art, no placeholder SVG blobs or orbs, no lorem ipsum, no hotlinked stock photos. Real photos only; until they exist, use a clearly labelled frame.
- No three.js, WebGL, Spline or canvas 3D. Depth is CSS transforms and Framer Motion on the customer site only.
- Never use a font on the banned list in typography.md. The font pair is chosen once, recorded in docs/design/DIRECTION.md, and reused everywhere.

## Three tiers (every screen belongs to exactly one)
1. Marketing (Home, hero, intro, About): 0.6 to 0.9 s entrances, staggers 0.1 to 0.15 s, depth and parallax allowed.
2. Product (menu, cart, checkout, tracking, profile, booking): under 300 ms, staggers 30 to 80 ms, no depth effects on the content itself.
3. Operator (kitchen board, every /admin page): no entrance animation, no stagger, no glass, no glow, no depth. Only short state changes under 200 ms. See operator-screens.md.

## Always
- Server decides prices, totals, availability, status and roles. The UI never computes money.
- Every interactive element has hover (only where hover exists), press and visible keyboard focus states.
- Respect reduced motion: gentler, not broken. Content must never depend on an animation to become visible.
- All user-facing text is UTF-8. Do not write corrupted text. Files are saved as UTF-8 without BOM.
- Every placeholder or sample value is labelled SAMPLE in the UI and in code.
