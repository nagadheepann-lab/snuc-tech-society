'use client'
import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

export default function WorkspaceDialog({ label, busy, onClose, children }: {
  label: string
  busy: boolean
  onClose: () => void
  children: ReactNode
}) {
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const previousFocus = document.activeElement
    const oldOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    panel.current?.focus()
    return () => {
      document.body.style.overflow = oldOverflow
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus()
    }
  }, [])

  return <div className="modal-backdrop" onMouseDown={e => {
    if (e.target === e.currentTarget && !busy) onClose()
  }}>
    <div ref={panel} tabIndex={-1} className="modal" role="dialog" aria-label={label} aria-modal="true"
      onKeyDown={e => {
        if (e.key === 'Escape' && !busy) onClose()
        if (e.key !== 'Tab') return
        const controls = Array.from(e.currentTarget.querySelectorAll<HTMLElement>(
          'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, [tabindex="0"]'
        )).filter(control => control.getClientRects().length > 0)
        const first = controls[0], last = controls[controls.length - 1]
        if (!first || (e.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) ||
          (!e.shiftKey && document.activeElement === last)) {
          e.preventDefault()
          ;(e.shiftKey ? last : first)?.focus()
        }
      }}>
      <button className="modal-close" disabled={busy} onClick={onClose} aria-label="Close"><X size={19}/></button>
      {children}
    </div>
  </div>
}
