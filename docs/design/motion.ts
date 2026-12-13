// premium-ui shared motion language. Copy to src/lib/motion.ts.
import type { Transition, Variants } from "framer-motion";

export const ease: [number, number, number, number] = [0.16, 1, 0.3, 1];

/** strong ease-out for UI, hover, press and product screens */
export const easeUi: [number, number, number, number] = [0.23, 1, 0.32, 1];
/** strong ease-in-out for things moving across the screen */
export const easeInOutUi: [number, number, number, number] = [0.77, 0, 0.175, 1];

export const t = {
  /** marketing entrances only; product screens use t.ui */
  enter: { duration: 0.8, ease } satisfies Transition,
  /** product-screen entrances and popovers, under 300ms */
  ui: { duration: 0.22, ease: easeUi } satisfies Transition,
  /** hover feedback */
  hover: { duration: 0.22, ease: easeUi } satisfies Transition,
  /** press feedback, 100 to 160ms */
  press: { duration: 0.14, ease: easeUi } satisfies Transition,
  /** anything the pointer drives (tilt, magnetic, drag) */
  spring: { type: "spring", stiffness: 260, damping: 30 } satisfies Transition,
  /** slow, heavy settle for large layers */
  springSoft: {
    type: "spring",
    stiffness: 120,
    damping: 20,
    mass: 0.6,
  } satisfies Transition,
};

export const stagger = (step = 0.06, delay = 0): Transition => ({
  staggerChildren: step,
  delayChildren: delay,
});

export const rise: Variants = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: t.enter },
};

/** one headline line revealed from under a mask (parent needs overflow-hidden) */
export const lineUp: Variants = {
  hidden: { y: "110%" },
  show: { y: "0%", transition: t.enter },
};

export const container: Variants = {
  hidden: {},
  show: { transition: stagger() },
};

/** press feedback for buttons and cards */
export const tap = { scale: 0.98 };
