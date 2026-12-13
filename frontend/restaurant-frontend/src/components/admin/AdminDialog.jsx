import { useEffect, useRef } from 'react'

/** Native modal dialog supplies focus trapping, Escape handling, and focus restoration. */
export function AdminDialog({ open, onClose, title, children, labelledBy = 'admin-dialog-title' }) {
  const dialogRef = useRef(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return undefined
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
    return () => {
      if (dialog.open) dialog.close()
    }
  }, [open])

  return (
    <dialog
      ref={dialogRef}
      className="admin-dialog"
      aria-labelledby={labelledBy}
      onClose={onClose}
      onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close() }}
    >
      <div className="flex items-start justify-between gap-4 border-b border-line p-5 sm:p-6">
        <h2 id={labelledBy} className="font-display text-title text-ink">{title}</h2>
        <button type="button" onClick={() => dialogRef.current?.close()} className="min-h-touch min-w-touch border border-line-strong px-3 text-small text-ink-muted hover:bg-surface-2 hover:text-ink">Close</button>
      </div>
      <div className="p-5 sm:p-6">{children}</div>
    </dialog>
  )
}
