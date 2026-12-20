/** A status word in a hairline frame. tone: neutral | signal | muted | danger. */
export function StatusTag({ tone = 'neutral', children }) {
  return <span className="status-tag" data-tone={tone}>{children}</span>
}
