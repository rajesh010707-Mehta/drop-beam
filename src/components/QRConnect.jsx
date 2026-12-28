import { useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { Copy, Check, Share2, RefreshCw, Clock } from 'lucide-react'
import { formatRoomCode } from '../hooks/useSignaling'

export function QRConnect({ roomCode, secondsLeft, expired, status, onNewRoom, onCancel }) {
  const [copiedCode, setCopiedCode] = useState(false)
  const [copiedLink, setCopiedLink] = useState(false)

  const shareUrl = `${window.location.origin}/?room=${roomCode}`
  const formattedCode = formatRoomCode(roomCode)

  function copyText(text, setter) {
    navigator.clipboard?.writeText(text).then(() => {
      setter(true)
      setTimeout(() => setter(false), 1500)
    })
  }

  function handleShareWhatsApp() {
    const text = `DropBeam par connect karo: ${shareUrl}`
    if (navigator.share) {
      navigator.share({ title: 'DropBeam', text, url: shareUrl }).catch(() => {
        window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer')
      })
      return
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer')
  }

  if (expired) {
    return (
      <div className="text-center py-8 space-y-4">
        <p className="text-sm font-medium text-zinc-700">
          Yeh code expire ho gaya hai.
        </p>
        <button
          type="button"
          onClick={onNewRoom}
          className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-zinc-800 transition"
        >
          <RefreshCw className="h-4 w-4" />
          New QR Banao
        </button>
      </div>
    )
  }

  const mins = Math.floor(secondsLeft / 60)
  const secs = String(secondsLeft % 60).padStart(2, '0')

  return (
    <div className="flex flex-col items-center text-center space-y-5">
      <div className="rounded-3xl bg-white/95 p-4 border border-white shadow-md ring-1 ring-zinc-900/5">
        <QRCodeSVG value={shareUrl} size={176} level="M" bgColor="#ffffff" fgColor="#18181b" />
      </div>

      <div className="space-y-1.5">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
          Ya yeh code daalo
        </p>
        <button
          type="button"
          onClick={() => copyText(formattedCode, setCopiedCode)}
          className="inline-flex items-center gap-2.5 rounded-2xl border border-white/85 bg-white/80 backdrop-blur-sm px-5 py-2.5 font-mono text-xl font-bold tracking-widest text-zinc-900 shadow-xs hover:bg-white active:scale-[0.98] transition cursor-pointer"
        >
          <span>{formattedCode}</span>
          {copiedCode ? (
            <Check className="h-4 w-4 text-emerald-600" />
          ) : (
            <Copy className="h-4 w-4 text-zinc-400" />
          )}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full">
        <button
          type="button"
          onClick={() => copyText(shareUrl, setCopiedLink)}
          className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/85 bg-white/75 backdrop-blur-sm px-3.5 py-2.5 text-sm font-medium text-zinc-800 shadow-xs hover:bg-white active:scale-[0.98] transition cursor-pointer"
        >
          {copiedLink ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
          {copiedLink ? 'Link Copied' : 'Copy Link'}
        </button>
        <button
          type="button"
          onClick={handleShareWhatsApp}
          className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-3.5 py-2.5 text-sm font-semibold text-white shadow-md hover:from-emerald-500 hover:to-teal-500 active:scale-[0.98] transition cursor-pointer"
        >
          <Share2 className="h-4 w-4" />
          Share on WhatsApp
        </button>
      </div>

      <div className="flex items-center justify-between w-full pt-1 text-xs text-zinc-500">
        <span className="inline-flex items-center gap-1">
          <Clock className="h-3.5 w-3.5" />
          {mins}:{secs}
        </span>
        {status === 'connecting' && (
          <span className="text-emerald-700 font-medium">Connecting devices...</span>
        )}
        <button
          type="button"
          onClick={onCancel}
          className="hover:text-zinc-800 underline"
        >
          Cancel
        </button>
      </div>
    </div>
  )
}
