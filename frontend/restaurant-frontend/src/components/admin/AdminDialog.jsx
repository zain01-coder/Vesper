import { useEffect, useRef } from 'react'
import '../../styles/admin-dialog.css'

/** Native modal dialog supplies focus trapping, Escape handling, and focus restoration. */
export function AdminDialog({ open, onClose, title, children, labelledBy = 'admin-dialog-title', size = 'md' }) {
  const dialogRef = useRef(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return undefined
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
    // No close() in a cleanup: it fires the close event, so StrictMode's dev
    // re-run of this effect called onClose and dismissed the dialog at once.
    // Unmounting removes the element, which already takes it out of the top layer.
  }, [open])

  return (
    <dialog
      ref={dialogRef}
      className="admin-dialog"
      data-size={size}
      aria-labelledby={labelledBy}
      onClose={onClose}
      onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close() }}
    >
      <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-3 sm:px-6">
        <h2 id={labelledBy} className="text-item font-semibold text-ink">{title}</h2>
        <button type="button" onClick={() => dialogRef.current?.close()} className="min-h-touch min-w-touch shrink-0 rounded-control border border-line-strong px-3 text-small text-ink-muted transition-colors duration-(--duration-micro) ease-state hover:bg-surface-2 hover:text-ink">Close</button>
      </div>
      <div className="p-5 sm:p-6">{children}</div>
    </dialog>
  )
}
