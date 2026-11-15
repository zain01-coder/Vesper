import { Surface } from './Surface.jsx'

const LABEL_LAYOUT = {
  spread: 'justify-between',
  top: 'justify-start gap-3',
}

/**
 * A labelled slot where a real food photo will go. No fake imagery.
 *
 * To use a real photo later, pass `src` with the file's pixel `width` and
 * `height` (`subject` becomes the alt text). Every photo gets the same colour
 * grade and is cropped with object-fit: cover, so the set reads as one shoot.
 * Give the hero image `data-hero-image` so the Home entrance waits for it.
 *
 * `labels="top"` stacks the placeholder text at the top, for frames whose
 * lower edge is overlapped by a headline.
 */
export function PhotoFrame({
  subject,
  shot,
  src,
  width,
  height,
  labels = 'spread',
  className = '',
  ...rest
}) {
  if (src) {
    return (
      <img
        src={src}
        alt={subject}
        width={width}
        height={height}
        className={`photo-grade rounded-frame object-cover ${className}`}
        {...rest}
      />
    )
  }
  return (
    <Surface
      level={2}
      role="img"
      aria-label={`Photo placeholder: ${subject}`}
      className={`flex flex-col p-4 ${LABEL_LAYOUT[labels]} ${className}`}
      {...rest}
    >
      <span className="label text-ink-faint">Photo to come</span>
      <span>
        <span className="block text-small font-semibold text-ink-muted">{subject}</span>
        <span className="block text-micro text-ink-faint">{shot}</span>
      </span>
    </Surface>
  )
}
