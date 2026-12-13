# Motion and hover patterns

Read this when choosing the motion set in the direction step and when building components. Premium motion is restraint plus precision: a few patterns, applied the same way everywhere, with consistent timing. The failure mode is `hover:scale-105` on everything.

The rules in the first part draw on Emil Kowalski's published animation guidance (github.com/emilkowalski/skills, MIT), paraphrased and adapted to this skill's house style.

Snippets are TSX. In a JavaScript project strip the types. They assume `tokens.css` and `motion.ts` from `assets/`.

## 1. Gate: should this animate, and why

Before adding any motion, name its purpose in one word: feedback, spatial consistency (where it came from or went), state change, bridging a jarring change, explanation, or delight. If you cannot name one, cut it. "It looks cool" is not a purpose on anything seen often.

Then pick the tier of the screen. The tier sets the budget.

| Tier | Screens | Rules |
|---|---|---|
| Marketing | Landing page, hero, first-view moments | Delight allowed. Entrances 0.6 to 0.9s. Staggers 0.1 to 0.15s steps. Seen rarely, so motion is part of the message. |
| Product | Menu, cart, checkout, order tracking, profile | UI motion under 300ms. Hover near-imperceptible. Staggers 30 to 80ms, whole group under about 300ms. |
| Operator | Kitchen board, admin tables, anything used hundreds of times a day | No entrance animation, no stagger. State changes only (a new ticket fading in, a status colour change). Never animate keyboard-triggered actions. |

## 2. Rules

- Pick three or four patterns for the page and record them in `DIRECTION.md`. Do not use all of them.
- Assign patterns by role and keep each role consistent: primary buttons, cards, text links, media, page entrance.
- Easing: never `ease-in` on UI (it delays the moment the user is watching). Use the strong curves from `tokens.css`: `--ease-out-ui` for hover, press, popovers and product screens; `--ease-in-out-ui` for things moving across the screen; `--ease-out-expo` only for marketing entrances. Do not invent curves.
- Timing: press 100 to 160ms, hover 150 to 300ms, small popovers 125 to 200ms, dropdowns 150 to 250ms, modals and drawers 200 to 500ms. A 180ms dropdown feels more responsive than a 400ms one.
- Never `transition: all`. List the exact properties.
- Never start from `scale(0)`. Start from `scale(0.95)` plus `opacity: 0`.
- Popovers and menus scale from their trigger (`transform-origin`), not the centre. Modals stay centred.
- Animate `transform` and `opacity`. Exceptions: `clip-path` for one-off reveals, and `height` only for accordions.
- One entrance per container. If a panel slides in, its content is already there. Do not animate a parent and stagger its children.
- Staggers must not be uniform. Vary distance and delay by importance: the lead element travels furthest, supporting elements less, decoration only fades.
- Exits are simultaneous, shorter and simpler than entrances, and mirror the entrance direction. Do not reverse-stagger.
- Rapid triggers (toggles, toasts, add-to-cart) use CSS transitions or springs, not keyframes. Transitions retarget from the current value; keyframes restart from zero.
- Press and hold interactions are asymmetric: slow on the deliberate phase, snappy on the response.
- Wrap every hover-only effect in `@media (hover: hover) and (pointer: fine)` (CSS) or an `e.pointerType === "mouse"` check (JS). Touch users must never see stuck hover states. Every hover effect needs a matching `:focus-visible` state.
- Reduced motion means gentler, not zero. Keep opacity and colour changes, drop movement and position changes. In CSS, put transform-based motion inside `@media (prefers-reduced-motion: no-preference)` (Tailwind: `motion-safe:`). In Framer Motion, `<MotionConfig reducedMotion="user">` handles animated props, and manual pointer-driven values need `useReducedMotion()`.
- Cap pointer-driven movement: magnetic pull no more than about 12 px, tilt no more than about 12 degrees.
- Do not add `will-change` broadly. Add it to the one animating element only after you see a 1px shift or measured dropped frames.

### Performance rules

- Do not animate `box-shadow`. It repaints every frame. Put the shadow on a pseudo-element and fade its `opacity`, or use `filter: drop-shadow()`.
- Do not write a CSS variable on a parent whose many descendants inherit it. Every change recalculates styles for the whole subtree. Write pointer variables on a small leaf element (see the spotlight pattern).
- Never call `setState` per frame in `pointermove`, `scroll` or drag handlers. Write to a motion value or `ref.current.style`.
- Animated `blur()` stays under 20px (2 to 5px is enough to soften a crossfade).
- Animations that must stay smooth while the page is busy (route changes, data loading) should be CSS or WAAPI. Framer Motion `layout` / `layoutId` animations and values driven by `useTransform` run on the main thread and can drop frames then. Use them for interactions the user starts, not for things that play during navigation.
- Which Framer Motion props are hardware accelerated depends on the version. If an animation has to survive a busy page, animate a full `transform` string or use CSS.
- Test on a real mid-range phone. A fast laptop hides almost every problem.

## 3. Assignment guide

| Role | Good choices |
|---|---|
| Primary button | Magnetic, press scale, a light sweep on hover |
| Cards and panels | Border spotlight, lift with edge light |
| Text links and nav | Text roll or underline wipe (pick one, not both) |
| Media and image frames | Clip-path reveal on enter, slow inner scale on hover |
| Page entrance (marketing) | Masked headline lines, staggered rise |
| Route changes | Short fade and rise, 0.25 to 0.35s |
| Removing a list item (cart) | `AnimatePresence mode="popLayout"` |
| Multi-step flow (checkout) | Directional slide that follows forward and back |

## 4. Patterns

### 4.1 Magnetic button

```tsx
import { motion, useMotionValue, useReducedMotion, useSpring } from "framer-motion";
import { useRef } from "react";
import type { PointerEvent, ReactNode } from "react";
import { t, tap } from "../lib/motion";

export function Magnetic({ children, strength = 0.25 }: { children: ReactNode; strength?: number }) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, t.spring);
  const sy = useSpring(y, t.spring);

  if (reduce) return <div className="inline-block">{children}</div>;

  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    const clamp = (v: number) => Math.max(-12, Math.min(12, v));
    x.set(clamp((e.clientX - (r.left + r.width / 2)) * strength));
    y.set(clamp((e.clientY - (r.top + r.height / 2)) * strength));
  };
  const leave = () => { x.set(0); y.set(0); };

  return (
    <motion.div
      ref={ref}
      className="inline-block"
      style={{ x: sx, y: sy }}
      whileTap={tap}
      onPointerMove={move}
      onPointerLeave={leave}
    >
      {children}
    </motion.div>
  );
}
```
Put the real `<a>` or `<button>` inside. The wrapper only moves it. Use on one or two primary actions per page, not every button.

### 4.2 Border spotlight on cards

A hairline border that lights up where the cursor is. The pointer variables are written to a leaf layer, not the card, so the card's children do not inherit them and no style recalculation spreads through the subtree.

```tsx
import { useRef } from "react";
import type { PointerEvent, ReactNode } from "react";

export function SpotCard({ children, className = "" }: { children: ReactNode; className?: string }) {
  const layer = useRef<HTMLSpanElement>(null);
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || !layer.current) return;
    const r = e.currentTarget.getBoundingClientRect();
    layer.current.style.setProperty("--mx", `${e.clientX - r.left}px`);
    layer.current.style.setProperty("--my", `${e.clientY - r.top}px`);
  };
  return (
    <div className={`plate spot relative ${className}`} onPointerMove={move}>
      <span ref={layer} aria-hidden className="spot-layer" />
      {children}
    </div>
  );
}
```

```css
.spot-layer {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  padding: 1px;
  background: radial-gradient(220px circle at var(--mx, 50%) var(--my, 50%), rgb(255 255 255 / 0.55), transparent 65%);
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0);
  opacity: 0;
  transition: opacity 0.25s var(--ease-out-ui);
  pointer-events: none;
}
@media (hover: hover) and (pointer: fine) {
  .spot:hover .spot-layer { opacity: 1; }
}
```
The border light is white, not yellow, to protect the accent budget. This effect is an opacity fade plus a gradient position, so reduced motion does not need a separate branch.

### 4.3 Card lift with edge light

The shadow sits on a pseudo-element whose opacity is animated, so nothing repaints a shadow each frame.

```css
.lift {
  position: relative;
  transition:
    transform 0.25s var(--ease-out-ui),
    border-color 0.25s var(--ease-out-ui);
}
.lift::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.12), 0 28px 48px -28px rgb(0 0 0 / 0.9);
  opacity: 0;
  transition: opacity 0.25s var(--ease-out-ui);
  pointer-events: none;
}
@media (hover: hover) and (pointer: fine) {
  .lift:hover { border-color: var(--color-line-strong); }
  .lift:hover::after { opacity: 1; }
}
@media (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) {
  .lift:hover { transform: translateY(-4px); }
}
.lift:focus-within { border-color: var(--color-line-strong); }
```

### 4.4 Text roll link

The label slides up and an identical copy slides in underneath. Under reduced motion the roll is skipped and the colour changes instead.

```tsx
export function RollLink({ href, children }: { href: string; children: string }) {
  const ease = "[transition-timing-function:var(--ease-out-ui)]";
  return (
    <a href={href} className="group relative inline-flex overflow-hidden align-bottom">
      <span
        className={`block transition-transform duration-[250ms] ${ease} motion-safe:group-hover:-translate-y-full motion-safe:group-focus-visible:-translate-y-full motion-reduce:group-hover:text-accent`}
      >
        {children}
      </span>
      <span
        aria-hidden
        className={`absolute inset-0 block translate-y-full text-accent transition-transform duration-[250ms] ${ease} motion-safe:group-hover:translate-y-0 motion-safe:group-focus-visible:translate-y-0`}
      >
        {children}
      </span>
    </a>
  );
}
```
Use `text-ink` instead of `text-accent` for the second copy when many links are on screen. Apply to nav and footer links only, not to every link in body text.

### 4.5 Underline wipe

```css
.wipe {
  background-image: linear-gradient(currentColor, currentColor);
  background-size: 0 1px;
  background-position: 100% 100%;
  background-repeat: no-repeat;
  transition: background-size 0.3s var(--ease-out-ui);
}
@media (hover: hover) and (pointer: fine) {
  .wipe:hover { background-size: 100% 1px; background-position: 0 100%; }
}
.wipe:focus-visible { background-size: 100% 1px; background-position: 0 100%; }
```

### 4.6 Media frame reveal (marketing tier)

```tsx
import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { ease } from "../lib/motion";

export function FrameReveal({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <motion.div
      className={`overflow-hidden ${className}`}
      initial={{ clipPath: "inset(0 0 100% 0)" }}
      whileInView={{ clipPath: "inset(0 0 0% 0)" }}
      viewport={{ once: true, margin: "-10% 0px" }}
      transition={{ duration: 1, ease }}
    >
      <motion.div
        initial={{ scale: 1.12 }}
        whileInView={{ scale: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 1.4, ease }}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}
```
Add a slow inner zoom on hover (`group-hover:scale-[1.03]`) only on devices with hover and with `motion-safe:`.

### 4.7 Masked headline load sequence (marketing tier)

Each line rises from under its own mask, then supporting copy follows. The container does not animate itself, only its children do, so there is one entrance per container.

```tsx
import { motion } from "framer-motion";
import { container, lineUp, rise } from "../lib/motion";

export function Hero({ lines, sub }: { lines: string[]; sub: string }) {
  return (
    <motion.div variants={container} initial="hidden" animate="show">
      <h1>
        {lines.map((line) => (
          <span key={line} className="block overflow-hidden pb-[0.08em]">
            <motion.span variants={lineUp} className="block">{line}</motion.span>
          </span>
        ))}
      </h1>
      <motion.p variants={rise} className="mt-6 max-w-prose text-ink-muted">{sub}</motion.p>
    </motion.div>
  );
}
```
The `pb-[0.08em]` stops descenders being clipped by the mask. For an italic accent phrase, wrap it in `<em className="text-accent">` inside a line. The default `container` stagger is uniform. For a more organic wave, give later items slightly smaller `y` distances and shrinking delays, or give the lead line a longer duration than the supporting copy. The `container` stagger must not be reused on dropdowns, menu rows or lists the user opens often.

### 4.8 Route transition

```tsx
import { AnimatePresence, motion } from "framer-motion";
import { useLocation } from "react-router-dom";
import type { ReactNode } from "react";
import { easeUi } from "../lib/motion";

export function PageTransition({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.main
        key={pathname}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0, transition: { duration: 0.28, ease: easeUi } }}
        exit={{ opacity: 0, transition: { duration: 0.12 } }}
      >
        {children}
      </motion.main>
    </AnimatePresence>
  );
}
```
Keep route transitions short. Slow ones make an app feel laggy, not premium. Route changes run while the page loads, so keep the animation to opacity and a small transform, and do not use `layoutId` animations across routes.

### 4.9 Press feedback

Add `whileTap={tap}` (from `motion.ts`) on buttons and clickable cards. For plain CSS elements use `active:scale-[0.98]` with a 100 to 160ms transition on `transform` only.

### 4.10 Removing a list item (cart)

The leaving item must stop taking up space immediately, so its siblings slide into the gap while it fades. The default mode waits for the exit to finish and the gap closes late.

```tsx
import { AnimatePresence, motion } from "framer-motion";
import { easeUi } from "../lib/motion";

export function CartList({ items, onRemove }: { items: { id: string; name: string }[]; onRemove: (id: string) => void }) {
  return (
    <ul>
      <AnimatePresence mode="popLayout" initial={false}>
        {items.map((item) => (
          <motion.li
            key={item.id}
            layout
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.2, ease: easeUi }}
          >
            {item.name}
            <button onClick={() => onRemove(item.id)}>Remove</button>
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}
```
Items need stable, unique keys. Note this uses `layout`, which runs on the main thread; it is fine here because the user triggers it.

### 4.11 Step transition with direction (checkout)

Forward moves content to the left (the new step enters from the right). Back does the opposite. The direction must be passed through `custom` to both `AnimatePresence` and the child, because an exiting element reads its state when it starts.

```tsx
import { AnimatePresence, motion } from "framer-motion";
import type { ReactNode } from "react";
import { easeUi } from "../lib/motion";

const slide = {
  enter: (dir: number) => ({ opacity: 0, x: dir * 24 }),
  center: { opacity: 1, x: 0 },
  exit: (dir: number) => ({ opacity: 0, x: dir * -24 }),
};

export function Step({ stepKey, dir, children }: { stepKey: string; dir: 1 | -1; children: ReactNode }) {
  return (
    <AnimatePresence mode="wait" custom={dir} initial={false}>
      <motion.div
        key={stepKey}
        custom={dir}
        variants={slide}
        initial="enter"
        animate="center"
        exit="exit"
        transition={{ duration: 0.22, ease: easeUi }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
```
Use `dir = 1` for Next and `dir = -1` for Back. Test clicking Next twice quickly: no sequence should break or replay out of order.

## 5. Never ship

| Never | Instead |
|---|---|
| `transition: all` | Name the exact properties |
| `scale(0)` entrance | `scale(0.95)` plus `opacity: 0` |
| `ease-in` on UI | `--ease-out-ui` |
| Animated `box-shadow` | Pseudo-element shadow with animated `opacity` |
| Entrance animation on a kitchen or admin screen | None, or a short state fade |
| Parent entrance plus staggered children | One entrance per container |
| Uniform stagger on everything | Vary distance and delay by importance |
| Keyframes on rapidly triggered elements | CSS transitions or springs |
| Ungated `:hover` movement | `@media (hover: hover) and (pointer: fine)` |
| Reduced motion = everything instant | Keep fades, drop movement |
| UI motion over 300ms with no reason | 150 to 250ms |

## 6. Feel check before delivering

Code cannot tell you whether motion feels right. If you can run the page: play each animation at 2 to 5 times its duration or step through it in the browser's animation inspector, trigger each one twice quickly to test interruption, and imagine the 50th use of the day. If you would skip the animation by then, cut it. If you cannot run it, say in the deliverable note which motion was not feel-checked.

## 7. Optional: smooth scroll

Only add Lenis or similar smooth-scroll libraries if the user asks or the design depends on scroll choreography. They interfere with anchor links, find-in-page and keyboard scrolling, and must be disabled under reduced motion.
