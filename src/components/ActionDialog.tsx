import { useState, type FormEvent, type ReactNode } from 'react'
import { Button, Modal } from './ui'

/** A button that opens a small form; the form closes when the action succeeds. */
export function ActionDialog({ label, title, description, icon, variant = 'secondary', submitLabel, onSubmit, children, disabled }: {
  label: string
  title: string
  description?: string
  icon?: ReactNode
  variant?: 'primary' | 'secondary' | 'danger' | 'gold' | 'ghost'
  submitLabel?: string
  onSubmit: () => Promise<boolean>
  children: ReactNode
  disabled?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    const ok = await onSubmit()
    setBusy(false)
    if (ok) setOpen(false)
  }
  return <>
    <Button size="sm" variant={variant} onClick={() => setOpen(true)} disabled={disabled}>{icon}{label}</Button>
    <Modal open={open} onOpenChange={setOpen} title={title} description={description}>
      <form onSubmit={submit} className="space-y-4">
        {children}
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button disabled={busy}>{submitLabel ?? label}</Button></div>
      </form>
    </Modal>
  </>
}
