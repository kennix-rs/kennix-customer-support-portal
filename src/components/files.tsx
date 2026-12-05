import { FileText, Loader2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useToast } from '../contexts/ToastContext'
import { supportService } from '../services/supportService'
import type { FileRef } from '../types'

/**
 * Opens one of a customer's project files in a new tab through a five-minute link (CRM corrections,
 * item 10). The tab opens straight away, while the click still counts, so pop-up blockers allow it.
 */
async function openFile(file: FileRef, onError: (message: string) => void) {
  const tab = window.open('', '_blank')
  try {
    const url = await supportService.fileLink(file.id)
    if (tab) { tab.opener = null; tab.location.href = url } else window.location.assign(url)
  } catch (error) {
    tab?.close()
    onError(error instanceof Error ? error.message : 'The file could not be opened')
  }
}

export function FileChip({ file, icon }: { file: FileRef; icon?: ReactNode }) {
  const { toast } = useToast()
  const [opening, setOpening] = useState(false)
  const mark = opening ? <Loader2 size={13} className="shrink-0 animate-spin"/> : icon ?? <FileText size={13} className="shrink-0"/>
  if (!file.id) return <span className="inline-flex min-w-0 items-center gap-1.5 break-all text-slate-600">{mark}{file.name}</span>
  return <button
    type="button"
    title={`Open ${file.name}`}
    disabled={opening}
    onClick={() => { setOpening(true); void openFile(file, message => toast('Could not open the file', message, 'error')).finally(() => setOpening(false)) }}
    className="inline-flex min-w-0 items-center gap-1.5 break-all text-left font-semibold text-teal-700 underline decoration-teal-300 underline-offset-2 hover:decoration-teal-700 disabled:opacity-70"
  >{mark}{file.name}</button>
}

/** A row of files; uploaded ones open on click. */
export function FileLinks({ files, icon, className = '' }: { files: FileRef[]; icon?: ReactNode; className?: string }) {
  if (!files.length) return null
  return <span className={`flex flex-wrap items-center gap-x-3 gap-y-1 ${className || 'text-xs'}`}>{files.map((file, index) => <FileChip key={`${file.id || file.name}-${index}`} file={file} icon={icon}/>)}</span>
}
