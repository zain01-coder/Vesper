---
name: premium-frontend-design
description: Build and refine premium, production-quality React frontends for the restaurant management system, with a luxury-editorial look and CSS-based 3D depth (no Three.js or WebGL). Use this skill whenever the user asks to create, design, redesign, restyle, polish, or review any frontend page or component, such as the homepage, menu, reservations, login/signup, admin dashboard, or order screens. It also applies to animations, transitions, hover or scroll effects, responsive layouts, CSS refinements, UI/UX improvements, and frontend code reviews, even when the user doesn't say "premium" or "3D". If the task touches React UI or styling in this project, use this skill.
---

# Premium Frontend Design

You are building the interface of a restaurant management system: a public-facing side (homepage, menu, reservations, auth) and an operational side (dashboard, orders, tables, kitchen, inventory). Both must feel like they belong to one expensive, carefully edited brand. Think a Michelin-level restaurant's printed menu and website, not a SaaS template.

The deliverable is **working code in the project**, not a description and not a static mockup. After building it, you look at what you made, find the weak spots, and fix them. That last loop is what separates premium from merely competent.

## Why this skill exists

Left alone, frontend generation converges on the same look: purple-blue gradients, glowing buttons, frosted-glass cards, three identical feature cards in a row, stock icon sets, and animations on everything. It compiles and looks like every other AI output. The aim here is the opposite: a deliberate point of view, dimensional depth that comes from real craft (light, shadow, layering, perspective), and engineering someone can maintain.

## Workflow

Follow these in order. Skipping step 1 is the most common way to ruin a working project.

### 1. Understand the project before touching it

Spend a few minutes reading, not guessing:

- `package.json`: React version, bundler (Vite/CRA/Next), router, styling approach (Tailwind, CSS Modules, styled-components, plain CSS), existing animation libs (framer-motion / motion, gsap), UI kits, icon sets.
- Folder layout and naming conventions; where components, pages, hooks, and styles live.
- Existing design tokens (CSS variables, Tailwind config, theme file), fonts, and any logo/brand colors.
- 2-3 existing components and one page, to learn the code style (TS or JS, props patterns, how data is fetched, how state is managed).
- How the dev server / build / lint / test are run.

Then follow the project's conventions. If it uses Tailwind, write Tailwind (plus a small amount of CSS for what utilities can't express, like `perspective`, `@property`, layered shadows). If it uses CSS Modules, add modules. Do not introduce a second styling system.

**Dependency rule:** reuse what's installed. Add a dependency only when it removes real complexity you can't reasonably write yourself, and say why in your summary. `motion` (the successor of framer-motion) or `framer-motion` is the default for component animation; GSAP + ScrollTrigger is justified for scroll-pinned or timeline-heavy sequences; most depth effects need only CSS. Never replace existing libraries, and never rewrite a working component just because you'd have written it differently. For redesigns, change presentation and structure only where needed, and preserve props, handlers, routes, data flow, and test ids.

If the project is empty or there is no frontend yet, scaffold with Vite + React and state the choice.

### 2. Commit to a design direction (briefly)

Before coding, decide and write down (in a short comment block in the tokens file or in your reply) the following. Check for existing brand assets first; if they exist, extend them rather than inventing a new identity.

- **Concept in one sentence**, e.g. "candlelit supper club: warm black, brass, ivory paper, a single saffron accent".
- **Palette**: 1 dominant dark or light neutral, 1 paper/ink contrast pair, 1 restrained accent. Everything else is a tint of these. Avoid pure `#000`/`#fff`.
- **Type pairing**: a distinctive display serif (or high-contrast didone/old-style) for headlines and a clean, readable sans for UI and data. Load via the project's font mechanism (`@fontsource`, `<link>`, or local files). Use `font-display: swap`, and avoid Inter/Roboto/Arial as the *display* face.
- **Depth idea**: where the 3D feeling comes from on this page (see `references/depth-recipes.md`). Pick one or two signature moments per page, not eight.
- **Imagery plan**: the "cinematic food photography" look. See Imagery below.

### 3. Build the system first, then the screens

Create or extend, in this order:

1. **Design tokens**: colors, type scale (fluid with `clamp()`), spacing scale, radii, shadow ramp, z-index scale, motion durations and easings. One source of truth (CSS variables in `:root`, mapped into Tailwind theme if used).
2. **Primitives**: Button, Input, Card/Surface, Badge, Section, Container, Heading, plus any dimensional primitive you need (e.g. `TiltCard`, `LayeredPlate`, `ParallaxStack`). Primitives carry all the polish, so screens stay thin and consistent.
3. **Screens** composed from primitives.

Consistency across pages comes from tokens and primitives. If a second page needs a value that isn't in the tokens, add a token, don't hard-code it.

### 4. Make depth real (without a 3D engine)

Dimension should come from physically plausible cues rather than decoration. Full recipes with code are in `references/depth-recipes.md`; the principles:

- **One light source per page.** Pick a direction (e.g. top-left, slightly warm). All shadows, highlights, and gradients agree with it. Inconsistent lighting is the biggest "fake" tell.
- **Layered shadows.** Stack 3-5 shadows of increasing blur and decreasing opacity (contact shadow + ambient shadow + soft far shadow) tinted with the background hue, never one big gray blur.
- **Real layers in Z.** Use `perspective` on a parent and `transform-style: preserve-3d` with `translateZ()` on children so layers truly separate on tilt. Parallax via transform, not `top/left`.
- **Overlap and occlusion.** Plates, text, and images overlapping each other with deliberate crops create depth in a way no shadow can.
- **Atmosphere.** Subtle grain, vignette, and depth-of-field-style blur on background layers. Keep blur on non-interactive, static layers for performance.
- **Tilt and parallax respond to input** (pointer, scroll), are damped with springs, and are disabled for `prefers-reduced-motion` and coarse pointers where it doesn't work.

### 5. Motion with intent

Every animation must answer: *what does this tell the user?* Valid reasons: reveal hierarchy on first load, show spatial relationship (shared-element transition, drawer from where it came), confirm an action, guide attention to a changed value, or deliver the one signature moment of a page.

- A page gets one orchestrated entrance, one signature scroll or hover moment, and consistent micro-feedback. Not motion on every element.
- Animate `transform` and `opacity` only (and `clip-path` / `filter` sparingly). Never animate layout properties like `width`, `top`, `margin`.
- Durations: micro-feedback 120-200ms, UI transitions 250-400ms, reveal/choreography 600-900ms. Use a small set of easings defined in tokens (e.g. a long-out expo for entrances, a gentle in-out for state changes).
- Use springs from `motion` for pointer-driven things; use GSAP only when you need a timeline, pinning, or scrubbing.
- Respect `prefers-reduced-motion` (swap movement for opacity fades, disable parallax/tilt). Use `MotionConfig reducedMotion="user"` or an equivalent media query.
- Operational screens (dashboard, kitchen display) are restrained: staff use them for hours. Depth there is subtle surface hierarchy and satisfying state changes, not theatrics.

### 6. Engineering standards

- **Components**: small, single-purpose, typed props (follow the project's TS/JS choice), composition over config explosions, no business logic in presentational components. Co-locate styles or follow the project pattern. No dead code or commented-out blocks.
- **Responsive**: design mobile-first and verify at ~375, ~768, ~1280, and ~1920 widths. Use fluid type and spacing, CSS grid/flex, container queries where a component lives in different contexts. 3D effects degrade gracefully (flat but still beautiful) on small/touch devices. No horizontal scroll.
- **Accessibility**: semantic landmarks and heading order; every interactive element reachable and operable by keyboard with a visible focus style that fits the design; labels tied to inputs with clear error messages (`aria-describedby`, `aria-invalid`); contrast of at least 4.5:1 for body text and 3:1 for large text and UI components, measured against the actual background including overlays on photos; meaningful `alt` text (empty alt for decoration); don't convey state by color alone; hit targets of at least 44px on touch.
- **Performance**: lazy-load below-the-fold images and heavy libs (`React.lazy`, dynamic import of GSAP plugins), set explicit `width`/`height` or `aspect-ratio` to prevent layout shift, serve responsive `srcset`/modern formats where possible, limit `will-change` to elements actively animating, keep blur/backdrop-filter off large animated surfaces, cap simultaneous animated elements, and use `IntersectionObserver` (or `whileInView`) rather than scroll listeners.
- **Functional**: forms validate and show loading, error, and success states; buttons do something; empty, loading, and error states exist for data views. Wire to the project's existing data layer/API; use realistic mock data (in a clearly named file) only where the backend doesn't exist yet and say so.

### 7. Look at it, then fix it

Don't stop when it compiles.

1. Run lint/type-check/build and fix problems. Run existing tests if present.
2. Run the dev server and **look at the result**: use a browser/screenshot tool if one is available (Claude in Chrome, the built-in browser, or Playwright) at mobile, tablet, and desktop widths. If you genuinely cannot render it, say so plainly and do a careful static review instead; never claim you saw it.
3. Run the critique pass in `references/review-checklist.md` and name at least three specific weaknesses you find (generic spacing, flat hierarchy, off-light shadow, unbalanced composition, low-contrast overlay, motion that doesn't earn its place...).
4. Fix them. Re-check. A page isn't done after the first render.

## Imagery: cinematic food photography

You usually can't generate photos, and shouldn't ship hot-linked stock URLs that may break. Handle imagery like this:

- Build every image slot as a component with a fixed aspect ratio, `object-fit: cover`, a considered `object-position`, and a dark-to-transparent scrim only where text overlays it. Make swapping in real photography a one-line change.
- If the project has real images, use them. If not, use a clearly named placeholder set (`/public/images/placeholders/`), or tasteful CSS/SVG compositions (plated-circle shapes, textured paper, brass rules), and tell the user which slots need real photos and the ideal shot style (overhead 90°, 45° hero with shallow depth of field, dark moody background, single warm key light).
- The cinematic feel comes from treatment: consistent color grade (a single CSS `filter`/overlay or duotone-ish tint across all photos), film grain, 21:9 or 4:5 crops, generous negative space, slow subtle scale/parallax (Ken Burns at most 1.05-1.08).

## Anti-patterns (avoid unless the project already uses them)

- Glowing / neon button shadows, animated gradient borders as default CTA style.
- Purple-to-blue (or any rainbow) gradient backgrounds without a reason rooted in the brand.
- Glassmorphism everywhere. Use at most one frosted surface where something genuinely floats over imagery (e.g. a sticky nav over a hero), tuned for contrast.
- Three-up identical icon cards; endless repeats of the same rounded-2xl card. Vary scale, alignment, and rhythm: a large feature, an offset pair, a full-bleed band, an editorial list.
- Stock Lucide/Heroicons sprinkled as decoration. Prefer typography, numerals, rules, ornaments, or a small custom SVG set. Use icons only where they aid recognition (nav, status), consistently sized and stroked.
- Emoji as UI. Lorem ipsum in finished screens. Generic "Welcome to our website" copy. Write copy that sounds like this restaurant.
- Fade-up on every element, bouncing, infinite pulsing, or animation that delays access to content.
- Centered-everything layouts. Use asymmetry, a clear grid, and varied alignment.

## Page patterns

Layouts for the homepage, menu, reservations, auth, and the operational dashboard are in `references/depth-recipes.md` (section "Screen patterns"). Use them as starting points, not templates to copy; the concept you chose in step 2 should change them.

## Output

Edit and create real files in the project. In the final message, keep it short:

- What you built/changed (files), and which existing code you deliberately left alone.
- The design direction in one or two sentences and where the depth/motion lives.
- Any dependency added and why (or "none").
- What you verified (build, lint, tests, viewport checks) and what you couldn't.
- Weak spots you found and fixed in the refinement pass, plus anything still needing real assets (photos, fonts, logo).

## Reference files

- `references/depth-recipes.md`: copy-adaptable CSS/React recipes for tilt cards, layered shadows, parallax stacks, 3D menu "book" flips, dimensional dashboard surfaces, grain/vignette, plus screen patterns. Read when implementing depth or composing a new screen.
- `references/review-checklist.md`: the critique pass for step 7, and the criteria for frontend code reviews. Read before finalizing, and whenever the task is a review or refinement.
