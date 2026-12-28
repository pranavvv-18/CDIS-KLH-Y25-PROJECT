import { Eye, FileText, Image as ImageIcon, Info, Paperclip } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { formatBytes, formatDateTime } from '@/lib/format'
import { useAttachmentUrl } from '@/hooks/queries'
import { errorMessage } from '@/services'
import type { Attachment } from '@/types'
import { toast } from 'sonner'

function FileIcon({ mime }: { mime: string }) {
  const Icon = mime.startsWith('image/') ? ImageIcon : FileText
  return (
    <span className="flex size-9 shrink-0 items-center justify-center rounded-md border border-line bg-surface-sunken text-steel-600">
      <Icon className="size-4" aria-hidden />
    </span>
  )
}

export function AttachmentList({ attachments }: { attachments: Attachment[] }) {
  const [open, setOpen] = useState<{ attachment: Attachment; url: string | null } | null>(null)
  const urlFor = useAttachmentUrl()
  const [pendingId, setPendingId] = useState<string | null>(null)
  async function view(a: Attachment) {
    setPendingId(a.id)
    try {
      setOpen({ attachment: a, url: await urlFor.mutateAsync(a.id) })
    } catch (err) {
      toast.error('Could not open attachment', { description: errorMessage(err) })
    } finally {
      setPendingId(null)
    }
  }

  if (!attachments.length) {
    return (
      <p className="flex items-center gap-2 text-sm text-ink-subtle">
        <Paperclip className="size-4" aria-hidden /> No files were attached.
      </p>
    )
  }

  return (
    <>
      <ul className="divide-y divide-line rounded-lg border border-line">
        {attachments.map((a) => (
          <li key={a.id} className="flex items-center gap-3 px-3 py-2.5">
            <FileIcon mime={a.mimeType} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-ink">{a.fileName}</p>
              <p className="text-xs text-ink-subtle tabular">
                {formatBytes(a.sizeBytes)}, added {formatDateTime(a.uploadedAt)}
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => view(a)}
              loading={pendingId === a.id}
              aria-label={`View ${a.fileName}`}
            >
              <Eye /> View
            </Button>
          </li>
        ))}
      </ul>

      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="truncate">{open?.attachment.fileName}</DialogTitle>
            <DialogDescription>
              {open && `${formatBytes(open.attachment.sizeBytes)}, uploaded by ${open.attachment.uploadedBy.fullName} on ${formatDateTime(open.attachment.uploadedAt)}`}
            </DialogDescription>
          </DialogHeader>
          <DialogBody>
            {open?.url && open.attachment.mimeType.startsWith('image/') ? (
              <img src={open.url} alt={open.attachment.fileName} className="max-h-[60vh] w-full rounded-md border border-line object-contain" />
            ) : open?.url ? (
              <iframe title={open.attachment.fileName} src={open.url} className="h-[60vh] w-full rounded-md border border-line" />
            ) : (
              <div className="flex gap-3 rounded-md border border-line bg-surface-sunken p-4 text-sm text-ink-muted">
                <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                <p>
                  File contents are not stored in this demonstration build, only the file's details. Files chosen in this browser tab
                  can be previewed until the page is refreshed. Server-side storage is planned for the backend phase.
                </p>
              </div>
            )}
          </DialogBody>
        </DialogContent>
      </Dialog>
    </>
  )
}
