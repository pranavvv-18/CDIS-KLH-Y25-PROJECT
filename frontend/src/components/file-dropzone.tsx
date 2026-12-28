import { CloudUpload, FileText, X } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { UPLOAD_RULES } from '@/config/organisation'
import { formatBytes } from '@/lib/format'
import { cn } from '@/lib/utils'

/** Choose or drop supporting files. Validates type, size and count before they reach the form. */
export function FileDropzone({ files, onChange, disabled }: { files: File[]; onChange: (files: File[]) => void; disabled?: boolean }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const id = useId()
  const [dragging, setDragging] = useState(false)
  const [errors, setErrors] = useState<string[]>([])

  const previews = useMemo(() => files.map((f) => (f.type.startsWith('image/') ? URL.createObjectURL(f) : null)), [files])
  useEffect(() => () => previews.forEach((u) => u && URL.revokeObjectURL(u)), [previews])

  function add(list: FileList | null) {
    if (!list) return
    const next = [...files]
    const problems: string[] = []
    for (const f of Array.from(list)) {
      if (!(UPLOAD_RULES.accept as readonly string[]).includes(f.type)) {
        problems.push(`${f.name}: only ${UPLOAD_RULES.acceptLabel} files can be attached.`)
      } else if (f.size > UPLOAD_RULES.maxFileBytes) {
        problems.push(`${f.name} is ${formatBytes(f.size)}; the limit is ${formatBytes(UPLOAD_RULES.maxFileBytes)} per file.`)
      } else if (next.length >= UPLOAD_RULES.maxFiles) {
        problems.push(`Only ${UPLOAD_RULES.maxFiles} files can be attached; ${f.name} was not added.`)
      } else if (next.some((x) => x.name === f.name && x.size === f.size)) {
        problems.push(`${f.name} is already attached.`)
      } else {
        next.push(f)
      }
    }
    setErrors(problems)
    onChange(next)
  }

  return (
    <div className="flex flex-col gap-3">
      <div
        onDragOver={(e) => {
          e.preventDefault()
          if (!disabled) setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          if (!disabled) add(e.dataTransfer.files)
        }}
        className={cn(
          'flex flex-col items-center rounded-lg border-2 border-dashed px-6 py-7 text-center transition-colors duration-150',
          dragging ? 'border-primary bg-primary-soft' : 'border-line-strong bg-surface-sunken',
          disabled && 'opacity-60',
        )}
      >
        <span className="flex size-10 items-center justify-center rounded-md bg-surface text-primary shadow-raise">
          <CloudUpload className="size-5" aria-hidden />
        </span>
        <p className="mt-3 text-sm font-semibold text-ink">
          Drag files here or{' '}
          <button type="button" disabled={disabled} onClick={() => inputRef.current?.click()} className="text-primary underline-offset-4 hover:underline">
            browse
          </button>
        </p>
        <p id={`${id}-rules`} className="mt-1 text-[13px] text-ink-subtle">
          {UPLOAD_RULES.acceptLabel} up to {formatBytes(UPLOAD_RULES.maxFileBytes)} each, at most {UPLOAD_RULES.maxFiles} files
        </p>
        <input
          ref={inputRef}
          id={id}
          type="file"
          multiple
          accept={UPLOAD_RULES.accept.join(',')}
          className="sr-only"
          aria-describedby={`${id}-rules`}
          aria-label="Choose supporting files"
          disabled={disabled}
          onChange={(e) => {
            add(e.target.files)
            e.target.value = ''
          }}
        />
      </div>

      {errors.length > 0 && (
        <ul role="alert" className="space-y-1 rounded-md bg-danger-soft px-3 py-2 text-[13px] text-danger">
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}

      {files.length > 0 && (
        <ul className="divide-y divide-line rounded-lg border border-line" aria-label="Attached files">
          {files.map((f, i) => (
            <li key={`${f.name}-${f.size}`} className="flex items-center gap-3 px-3 py-2">
              {previews[i] ? (
                <img src={previews[i] ?? undefined} alt="" className="size-10 shrink-0 rounded-md border border-line object-cover" />
              ) : (
                <span className="flex size-10 shrink-0 items-center justify-center rounded-md border border-line bg-surface-sunken text-steel-600">
                  <FileText className="size-4" aria-hidden />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-ink">{f.name}</p>
                <p className="text-xs text-ink-subtle tabular">{formatBytes(f.size)}</p>
              </div>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onChange(files.filter((_, j) => j !== i))}
                className="rounded-md p-1.5 text-ink-subtle hover:bg-danger-soft hover:text-danger"
                aria-label={`Remove ${f.name}`}
              >
                <X className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
