# Depth recipes and screen patterns

Adapt these to the project's styling system. They're patterns, not paste-ins: rename tokens, match the project's TS/JS style, and tune values to the page's single light source.

## Contents
1. Tokens for depth
2. Layered shadows
3. Pointer-tilt card with real Z layers
4. Scroll parallax stack
5. 3D menu "book" / card flip
6. Dimensional dashboard surfaces
7. Atmosphere: grain, vignette, scrim
8. Reduced-motion and touch fallbacks
9. Screen patterns

---

## 1. Tokens for depth

```css
:root {
  /* light comes from top-left, warm */
  --light-x: -0.35;
  --light-y: -0.6;

  --ink: #14100c;
  --paper: #f4ede1;
  --brass: #b88a4a;

  /* shadow tint = background hue, never neutral gray */
  --shadow-rgb: 20 12 6;

  --ease-out-expo: cubic-bezier(0.16, 1, 0.3, 1);
  --ease-in-out: cubic-bezier(0.65, 0, 0.35, 1);
  --dur-micro: 160ms;
  --dur-ui: 320ms;
  --dur-reveal: 800ms;
}
```

## 2. Layered shadows

A raised surface = contact shadow + mid shadow + ambient shadow. Elevation changes all three.

```css
:root {
  --elev-1:
    0 1px 1px rgb(var(--shadow-rgb) / .20),
    0 2px 4px rgb(var(--shadow-rgb) / .14),
    0 8px 16px rgb(var(--shadow-rgb) / .10);
  --elev-2:
    0 1px 2px rgb(var(--shadow-rgb) / .22),
    0 6px 12px rgb(var(--shadow-rgb) / .16),
    0 18px 36px rgb(var(--shadow-rgb) / .14),
    0 40px 80px rgb(var(--shadow-rgb) / .10);
}
/* A top-left light means a faint inner highlight on top/left edges */
.surface { box-shadow: var(--elev-1), inset 1px 1px 0 rgb(255 255 255 / .06); }
```

## 3. Pointer-tilt card with real Z layers

The card tilts; the layers inside move by different amounts because they sit at different `translateZ`. Springs from `motion` keep it smooth. Disable on touch and reduced motion.

```tsx
import { motion, useMotionValue, useSpring, useTransform, useReducedMotion } from "motion/react";
// (import from "framer-motion" if that's what the project has installed)

export function TiltCard({ children, max = 8, className }: { children: React.ReactNode; max?: number; className?: string }) {
  const reduce = useReducedMotion();
  const x = useMotionValue(0), y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 180, damping: 22 });
  const sy = useSpring(y, { stiffness: 180, damping: 22 });
  const rotateY = useTransform(sx, [-0.5, 0.5], [-max, max]);
  const rotateX = useTransform(sy, [-0.5, 0.5], [max, -max]);

  function onMove(e: React.PointerEvent<HTMLDivElement>) {
    if (reduce || e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    x.set((e.clientX - r.left) / r.width - 0.5);
    y.set((e.clientY - r.top) / r.height - 0.5);
  }
  function onLeave() { x.set(0); y.set(0); }

  return (
    <div style={{ perspective: 1000 }} className={className}>
      <motion.div
        onPointerMove={onMove} onPointerLeave={onLeave}
        style={{ rotateX, rotateY, transformStyle: "preserve-3d" }}
      >
        {children /* children use .z-1 { transform: translateZ(24px) } etc. */}
      </motion.div>
    </div>
  );
}
```

```css
.z-1 { transform: translateZ(24px); }
.z-2 { transform: translateZ(48px); }
```
Keep rotation under ~10deg; larger looks gimmicky. Put the interactive element's hit area on the parent so it doesn't flicker as layers move.

## 4. Scroll parallax stack

Layers translate at different rates as the section scrolls past. Use `useScroll` on the section ref, with `offset: ["start end", "end start"]`.

```tsx
const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
const plateY = useTransform(scrollYProgress, [0, 1], ["8%", "-8%"]);   // foreground moves most
const bgY    = useTransform(scrollYProgress, [0, 1], ["-4%", "4%"]);   // background moves least, opposite direction
```
Scale background layers up ~1.1 so edges never show. Use `transform` only. For pinned multi-step storytelling (e.g. a dish dissolving into its ingredients), use GSAP ScrollTrigger with `scrub` and `pin`; import ScrollTrigger dynamically and call `ctx.revert()` on unmount.

## 5. 3D menu "book" / card flip

Menu categories as pages that turn, or a dish card that flips to ingredients/allergens.

```css
.flip { perspective: 1400px; }
.flip__inner {
  position: relative; transform-style: preserve-3d;
  transition: transform 700ms var(--ease-in-out);
}
.flip[data-flipped="true"] .flip__inner { transform: rotateY(180deg); }
.flip__face { position: absolute; inset: 0; backface-visibility: hidden; }
.flip__back { transform: rotateY(180deg); }
```
Accessibility: the flip is triggered by a real `<button aria-pressed>`; both faces' content must be reachable, so set `inert`/`aria-hidden` on the hidden face and make sure hidden-face links aren't focusable. Provide a no-motion fallback that cross-fades.

## 6. Dimensional dashboard surfaces

Operational screens: depth is hierarchy, not spectacle.

- Base layer (page) is the darkest/lightest; panels sit one elevation up (`--elev-1`); popovers and modals two (`--elev-2`).
- Stat tiles: a subtle top-left light gradient (`linear-gradient(145deg, rgb(255 255 255/.05), transparent 40%)`), inset 1px highlight, numerals in tabular figures (`font-variant-numeric: tabular-nums`).
- Table/floor-plan view: tables rendered as isometric tiles using `transform: rotateX(55deg) rotateZ(-45deg)` on a plane container, with status color on the tile top and a darker side face made from a `::before` skewed element. Selecting a table lifts it (`translateZ`) and opens a detail panel that slides in from the side.
- Order tickets (kitchen display): stacked slips with slight overlap and a paper-edge shadow; new tickets drop in once with a short spring, and overdue ones change by color + text label, not pulsing.
- Charts: use the project's charting lib; style it with the tokens. Avoid 3D pie/bar charts, since they distort data. Depth belongs in the surface around the chart.
- Animate value changes (count-up under ~600ms) only for the numbers that actually changed.

## 7. Atmosphere: grain, vignette, scrim

```css
.grain::after {            /* tiny SVG noise as a data URI or a small PNG */
  content: ""; position: absolute; inset: 0; pointer-events: none;
  background-image: url("/textures/grain.png"); opacity: .06; mix-blend-mode: overlay;
}
.vignette::before {
  content: ""; position: absolute; inset: 0; pointer-events: none;
  background: radial-gradient(120% 90% at 50% 40%, transparent 55%, rgb(var(--shadow-rgb) / .55));
}
.photo-scrim { background: linear-gradient(to top, rgb(var(--shadow-rgb) / .75), transparent 60%); }
```
Check text contrast against the scrim at its lightest point.

## 8. Reduced-motion and touch fallbacks

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: .01ms !important; animation-iteration-count: 1 !important; transition-duration: .01ms !important; scroll-behavior: auto !important; }
}
@media (hover: none), (pointer: coarse) { .tilt { transform: none !important; } }
```
Reduced motion keeps the layout and layering; it removes movement, so the design still looks dimensional (shadows, overlap) while standing still.

## 9. Screen patterns

**Homepage.** Full-bleed hero with an asymmetric composition: large display headline overlapping a plated-dish image that sits on its own Z layer with a soft contact shadow, a small reservation CTA anchored in the grid, and one slow ambient move (gentle parallax). Below: an editorial "story" band with a tall cropped photo and offset text; a signature-dishes strip that is NOT three equal cards (one large, two staggered); a quiet press/awards line in type, not logos; hours/location as a typographic block; footer with the reservation link repeated.

**Menu.** Sticky category index (typographic, with an active indicator that slides between items). Dishes as an editorial list with dotted leaders and prices in tabular numerals; a photo preview that follows hover on desktop and expands inline on mobile; dietary markers as small text abbreviations with accessible labels.

**Reservations.** Stepped, single-column form on a paper-textured surface: party size (stepper), date, time slots as a segmented control, details. Live availability states, inline validation, and a confirmation screen styled like a printed ticket.

**Login / signup.** Split layout: a cinematic image panel (with a slow, subtle motion) beside a calm form panel; collapses to the form with a banner image on mobile. Labels above fields, show/hide password toggle, clear error text under fields, loading state on submit, social/staff-SSO only if the project has it, "forgot password" reachable by keyboard. Signup and login share primitives so they're visibly one family.

**Admin dashboard.** Left rail navigation (collapsible), top bar with date/service-period switcher, a stat row with at most four tiles, then a main work area (live orders / floor plan) and a secondary column (alerts, low stock). Dense but breathable: 8px base spacing, tabular numerals, status colors defined as tokens and always paired with a label.
