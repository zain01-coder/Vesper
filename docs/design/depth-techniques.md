# Depth techniques (CSS only)

Pick one primary technique per project. All of these are CSS transforms driven by Framer Motion. None needs three.js, WebGL, Spline or a canvas. Code is a starting shape to adapt to the project's signature element, not something to paste unchanged.

The snippets are TSX. In a JavaScript project, remove the type annotations and imports of types (`import type ...`, `: ReactNode`, `: PointerEvent<...>`, `<HTMLDivElement>`, prop type objects) and save the files as `.jsx`.

Shared rules:
- Put `perspective` on a parent and `transform-style: preserve-3d` on the element holding the layers. Every ancestor between them also needs `preserve-3d`, or the depth flattens.
- Framer Motion's `z` is `translateZ`. `rotateX`, `rotateY`, `rotateZ` are supported directly in `style`.
- Keep interactive rotation modest (about 8 to 12 degrees). Large rotations make text hard to read.
- Pointer effects: ignore non-mouse pointers (`e.pointerType !== "mouse"`) so touch devices do not get stuck states.
- Recipes 1 and 2 are tilted stacks, which is the skill's default depth look. Use them only when every plate is built from the project's own structure (a real record, ticket, clause, log line) and carries content. Otherwise prefer 3 to 6.

## 1. Stacked plates

Layers at different `z`, fanned by a fixed 3D rotation. Good for objects that are naturally layered (records, documents, strata).

**Label visibility.** With a tilt like `rotateX(58deg) rotateZ(-28deg)`, the plates above hide most of the plates below. Only a thin strip of each lower plate shows, along the plate's nearest bottom edge. Anchor every plate's label to that edge (for example `absolute bottom-3 left-4`) and check it in a screenshot. Text on a tilted plane also looks soft, so keep plate text short, large and high contrast.

```tsx
import { motion } from "framer-motion";
import type { ReactNode } from "react";

export function PlateStack({ plates }: { plates: ReactNode[] }) {
  return (
    <div className="[perspective:1400px]">
      <div
        className="relative h-80 w-[28rem] [transform-style:preserve-3d]"
        style={{ transform: "rotateX(58deg) rotateZ(-28deg)" }}
      >
        {plates.map((plate, i) => (
          <motion.div
            key={i}
            className="plate absolute inset-0 p-5 [transform-style:preserve-3d]"
            style={{ z: i * 28 }}
            whileHover={{ z: i * 28 + 16 }}
            transition={{ type: "spring", stiffness: 260, damping: 30 }}
          >
            {plate}
          </motion.div>
        ))}
      </div>
    </div>
  );
}
```

## 2. Scroll-separated layers

Layers start collapsed and separate as the section scrolls through the viewport. Same label-visibility note as recipe 1.

```tsx
import { motion, useScroll, useTransform } from "framer-motion";
import type { MotionValue } from "framer-motion";
import { useRef } from "react";

export function SeparatingLayers({ count = 4 }: { count?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "center center"],
  });
  return (
    <div ref={ref} className="[perspective:1400px]">
      <div
        className="relative h-72 [transform-style:preserve-3d]"
        style={{ transform: "rotateX(55deg) rotateZ(-20deg)" }}
      >
        {Array.from({ length: count }, (_, i) => (
          <Layer key={i} i={i} progress={scrollYProgress} />
        ))}
      </div>
    </div>
  );
}

function Layer({ i, progress }: { i: number; progress: MotionValue<number> }) {
  const z = useTransform(progress, [0, 1], [0, i * 56]);
  return <motion.div className="plate absolute inset-0" style={{ z }} />;
}
```

## 3. Cursor parallax with light that follows the tilt

A single panel tilts toward the pointer while a lit gradient tracks the cursor. The light uses the accent glow token, so a brand-color swap carries through.

```tsx
import {
  motion, useMotionValue, useSpring, useTransform, useMotionTemplate,
} from "framer-motion";
import type { PointerEvent, ReactNode } from "react";

export function TiltPanel({ children }: { children: ReactNode }) {
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const spring = { stiffness: 260, damping: 30 };
  const rotateX = useSpring(useTransform(py, [0, 1], [9, -9]), spring);
  const rotateY = useSpring(useTransform(px, [0, 1], [-9, 9]), spring);
  const lx = useTransform(px, (v) => v * 100);
  const ly = useTransform(py, (v) => v * 100);
  const light = useMotionTemplate`radial-gradient(420px circle at ${lx}% ${ly}%, var(--color-accent-glow), transparent 60%)`;

  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width);
    py.set((e.clientY - r.top) / r.height);
  };
  const leave = () => { px.set(0.5); py.set(0.5); };

  return (
    <div className="[perspective:1200px]" onPointerMove={move} onPointerLeave={leave}>
      <motion.div
        className="plate relative [transform-style:preserve-3d]"
        style={{ rotateX, rotateY }}
      >
        <motion.div
          className="pointer-events-none absolute inset-0 rounded-[inherit]"
          style={{ background: light }}
        />
        <div style={{ transform: "translateZ(30px)" }}>{children}</div>
      </motion.div>
    </div>
  );
}
```

## 4. Shared-layout morph

A compact element and its expanded form are the same object, animated by `layoutId`. Good for lists that open into detail. Layout animations do not run on inline elements, so anything with a `layoutId` must be `block` or `inline-block`.

```tsx
import { AnimatePresence, LayoutGroup, motion } from "framer-motion";
import { useState } from "react";

export function MorphList({ items }: { items: { id: string; title: string; detail: string }[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const active = items.find((i) => i.id === open);
  return (
    <LayoutGroup>
      <ul className="grid gap-3">
        {items.map((item) => (
          <motion.li key={item.id} layoutId={`card-${item.id}`} className="plate">
            <button className="w-full p-4 text-left" onClick={() => setOpen(item.id)}>
              <motion.span layoutId={`title-${item.id}`} className="inline-block">
                {item.title}
              </motion.span>
            </button>
          </motion.li>
        ))}
      </ul>
      <AnimatePresence>
        {active && (
          <motion.div
            layoutId={`card-${active.id}`}
            className="plate fixed inset-x-6 top-24 z-20 p-8"
          >
            <motion.h3 layoutId={`title-${active.id}`}>{active.title}</motion.h3>
            <p className="mt-4 text-ink-muted">{active.detail}</p>
            <button className="mt-6" onClick={() => setOpen(null)}>Close</button>
          </motion.div>
        )}
      </AnimatePresence>
    </LayoutGroup>
  );
}
```
Add a scrim and Escape-to-close in real use.

## 5. Lit slab (CSS extrusion)

A solid-feeling block with visible thickness from stepped shadows and edge lighting. Good for buttons, tiles, keys, ledgers.

```css
.slab {
  background: linear-gradient(180deg, var(--color-surface-3), var(--color-surface-2));
  border: 1px solid var(--color-line-strong);
  box-shadow:
    inset 0 1px 0 rgb(255 255 255 / 0.1),
    0 1px 0 #101014, 0 2px 0 #0e0e12, 0 3px 0 #0c0c10,
    0 4px 0 #0a0a0e, 0 5px 0 #08080b,
    0 18px 30px rgb(0 0 0 / 0.55);
  transition: transform 0.16s var(--ease-out-ui);
}
@media (hover: hover) {
  .slab:hover { transform: translateY(-2px); }
}
.slab:active { transform: translateY(3px); box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.1), 0 2px 0 #0a0a0e, 0 8px 14px rgb(0 0 0 / 0.5); }
```
The stepped shadow colors are neutral near-blacks on purpose. They are thickness, not accent, so they do not change with a brand color.

## 6. Parallax lanes

Several horizontal or vertical lanes scroll at different rates so the page reads as layers receding in depth. Use `useScroll` once for the section and a `useTransform` per lane with different output ranges (for example `[0, -40]`, `[0, -120]`, `[0, -260]`). Dim and blur the farther lanes slightly.

## Mobile and reduced motion

- Under about 768 px, remove pointer-driven tilt and reduce `perspective` rotation so the object still reads cleanly.
- `<MotionConfig reducedMotion="user">` at the app root turns off transform animations for users who ask. Check that nothing relies on a transform or on opacity 0 to be readable.
