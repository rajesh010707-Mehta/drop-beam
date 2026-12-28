import { useRef, useState } from 'react'
import { UploadCloud } from 'lucide-react'

export function DropZone({ onFilesSelected, disabled }) {
  const inputRef = useRef(null)
  const [dragging, setDragging] = useState(false)

  function handleDrop(e) {
    e.preventDefault()
    setDragging(false)
    if (disabled) return
    if (e.dataTransfer?.files?.length) {
      onFilesSelected(e.dataTransfer.files)
    }
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault()
        if (!disabled) setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      onClick={() => !disabled && inputRef.current?.click()}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !disabled) {
          e.preventDefault()
          inputRef.current?.click()
        }
      }}
      className={`cursor-pointer rounded-2xl border-2 border-dashed p-6 sm:p-7 text-center transition-all duration-200 ${
        dragging
          ? 'border-emerald-500 bg-emerald-50/70 ring-4 ring-emerald-500/15 scale-[1.01]'
          : 'border-zinc-300/80 bg-white/50 backdrop-blur-sm hover:border-indigo-400/70 hover:bg-white/75'
      } ${disabled ? 'opacity-50 pointer-events-none' : ''}`}
    >
      <input
        ref={inputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) {
            onFilesSelected(e.target.files)
            e.target.value = ''
          }
        }}
      />
      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500/15 to-indigo-500/15 text-zinc-800 ring-1 ring-white/80 shadow-xs">
        <UploadCloud className="h-5 w-5" />
      </div>
      <p className="text-sm font-semibold text-zinc-900">
        Drop files here or tap to choose
      </p>
      <p className="text-xs text-zinc-500 mt-1">
        Photos, videos, PDFs, ZIPs — any size
      </p>
    </div>
  )
}
