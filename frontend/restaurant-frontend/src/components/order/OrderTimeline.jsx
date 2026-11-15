import { ORDER_COPY } from '../../content/placeholderCopy.js'
import { formatDateTime, formatTime } from '../../lib/format.js'

const TRANSITION = 'transition-[background-color,border-color,color,box-shadow] duration-(--duration-ui) ease-state'

// Each state differs in shape and weight as well as colour, and is also named in words.
const MARKER = {
  done: 'border-ink-muted bg-ink-muted',
  current: 'border-signal bg-signal ring-4 ring-signal/20',
  upcoming: 'border-line-strong bg-base',
}

const LABEL = {
  done: 'text-item text-ink',
  current: 'font-display text-title text-ink',
  upcoming: 'text-item text-ink-faint',
}

/**
 * The order's progress, top to bottom. The steps, their labels and their
 * states all come from the server (`order.timeline`); nothing about the status
 * flow is decided here.
 *
 * Motion: the current step is emphasised by size and a still ring. When the
 * status changes, markers and labels cross to their new state in under 300ms.
 * Nothing pulses or loops.
 */
export function OrderTimeline({ steps }) {
  return (
    <ol className="mt-5">
      {steps.map((step, index) => {
        const last = index === steps.length - 1
        return (
          <li
            key={step.status}
            aria-current={step.state === 'current' ? 'step' : undefined}
            data-state={step.state}
            className="relative flex gap-4 pb-6 last:pb-0"
          >
            {!last && (
              <span
                aria-hidden="true"
                className={`absolute top-3 bottom-0 left-1.5 w-px -translate-x-1/2 ${TRANSITION} ${
                  step.state === 'done' ? 'bg-ink-muted' : 'bg-line-strong'
                }`}
              />
            )}
            <span
              aria-hidden="true"
              className={`relative mt-1.5 size-3 shrink-0 rounded-pill border ${TRANSITION} ${MARKER[step.state]}`}
            />
            <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className={`${TRANSITION} ${LABEL[step.state]}`}>{step.label}</span>
              <span
                key={step.state}
                className={`swap-in label ${step.state === 'current' ? 'text-signal' : 'text-ink-faint'}`}
              >
                {ORDER_COPY.stepStates[step.state]}
              </span>
              {step.at && (
                <time
                  dateTime={step.at}
                  title={formatDateTime(step.at)}
                  className="swap-in ml-auto text-small text-ink-muted tabular-nums"
                >
                  {formatTime(step.at)}
                </time>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
