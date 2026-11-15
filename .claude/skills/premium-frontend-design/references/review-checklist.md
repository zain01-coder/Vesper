# Critique pass and review checklist

Use this after building (SKILL.md step 7), and as the rubric for any "review my frontend" or "make this look better" request. Be specific and honest: name actual problems with where they occur; don't write generic praise.

## A. Does it look premium or just competent?

- **Point of view.** Can you state the concept in one sentence, and does the page show it? If you could swap the restaurant name for any other and nothing changes, it's generic.
- **Hierarchy.** Squint test: is there one clear focal point per viewport, a clear second, and quiet everything else?
- **Composition.** Is there rhythm and variation (scale, alignment, density), or is it a stack of equal rounded cards? Is whitespace deliberate?
- **Typography.** Display/UI pairing consistent; scale is fluid; line lengths 45-75ch for prose; no more than two families and a handful of weights; numerals tabular where aligned.
- **Light and depth.** Do all shadows/highlights agree with the one light source? Are shadows layered and tinted, not a single gray blur? Are overlaps and occlusion doing real work?
- **Color.** Is the accent restrained (used for action and emphasis only)? Any stray gradient or glow that isn't earned by the concept?
- **Imagery treatment.** Same grade/crop language across all photos? Text over images has a scrim and holds contrast?
- **Details.** Focus rings, hover/active/disabled states, empty/loading/error states, selection color, scrollbar, favicon/title.

## B. Motion

- Each animation has a stated purpose. Remove any that don't.
- Only `transform`/`opacity` (plus rare `clip-path`/`filter`) animate. No layout thrash.
- Entrances don't block content; nothing waits > ~1s before being usable.
- Reduced-motion is handled; tilt/parallax are off for touch.
- Consistent durations/easings from tokens.
- Count the moving things on screen at once. If the eye has nowhere to rest, cut some.

## C. Engineering

- **Fit with the project:** same styling approach, folder layout, naming, TS/JS style. No new library without a reason. Existing components, props, routes, and behavior preserved.
- **Structure:** primitives reused; no copy-pasted blocks that should be a component; no magic numbers outside tokens; no unused files/exports; no `any`/`// @ts-ignore` unless pre-existing.
- **Responsive:** checked at 375 / 768 / 1280 / 1920; no horizontal overflow; touch targets >= 44px; images don't distort; 3D degrades gracefully.
- **Accessibility:** landmarks and heading order; keyboard path through every interaction; visible focus; labels, errors, `aria-*` correct; contrast measured; alt text; no color-only state; modals trap and restore focus; flip/tilt content reachable.
- **Performance:** images sized with `width`/`height` or `aspect-ratio`; lazy loading below the fold; heavy libs code-split; `will-change` only during animation; no `backdrop-filter` on big animated areas; no scroll listeners where `IntersectionObserver`/`useScroll` works; build output size not noticeably regressed.
- **Function:** forms submit and validate; buttons and links go somewhere; state handled; no console errors or warnings; build, lint, type-check, and existing tests pass.

## D. Reporting findings

In the refinement pass, list concrete weaknesses you found, each with the location and fix, e.g.:

- "Hero headline and nav links collide at 768px: reduced headline clamp max and moved nav into a menu below 900px."
- "Dish cards' shadows came from the bottom-right while the hero's came from top-left: unified to tokens `--elev-1/2`."
- "Reveal animation on every menu row made scrolling feel sluggish: kept only the section-level reveal."

For a **review-only** request, don't change code unless asked; deliver findings ranked by severity (broken > accessibility > consistency > polish), each with file/line and a suggested fix. If you couldn't run or view the UI, say so.
