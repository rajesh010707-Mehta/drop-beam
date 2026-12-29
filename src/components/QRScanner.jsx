import { useEffect, useId, useRef, useState } from 'react'
import { Html5Qrcode } from 'html5-qrcode'
import { Camera, X } from 'lucide-react'
import { formatRoomCode, normalizeRoomCode } from '../hooks/useSignaling'

function extractRoomCode(decodedText) {
  if (!decodedText) return ''
  try {
    const url = new URL(decodedText)
    const param = normalizeRoomCode(url.searchParams.get('room'))
    if (param.length === 6) return param
  } catch {
    // Not a URL; fall back to raw 6-char code check
  }
  const direct = normalizeRoomCode(decodedText)
  return direct.length === 6 ? direct : ''
}

export function QRScanner({ initialCode = '', onJoin }) {
  const [codeInput, setCodeInput] = useState(initialCode)
  const [scanning, setScanning] = useState(false)
  const [scanError, setScanError] = useState('')
  const scannerRef = useRef(null)
  const regionId = useId().replace(/:/g, '')

  async function stopScanner() {
    const instance = scannerRef.current
    scannerRef.current = null
    if (instance) {
      try {
        if (instance.isScanning) {
          await instance.stop()
        }
        await instance.clear()
      } catch {
        // Ignore cleanup errors if camera already stopped
      }
    }
    setScanning(false)
  }

  useEffect(() => {
    if (!scanning) return

    let active = true
    const html5Qr = new Html5Qrcode(regionId)
    scannerRef.current = html5Qr

    html5Qr
      .start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          const code = extractRoomCode(decodedText)
          if (code && active) {
            stopScanner()
            setCodeInput(formatRoomCode(code))
            onJoin(code)
          }
        },
        () => {}
      )
      .catch(() => {
        if (active) {
          setScanError('Camera access denied — enter the 6-letter code below to connect.')
          stopScanner()
        }
      })

    return () => {
      active = false
      stopScanner()
    }
  }, [scanning, regionId])

  function handleSubmit(e) {
    e.preventDefault()
    onJoin(codeInput)
  }

  return (
    <div className="space-y-4">
      {scanning ? (
        <div className="space-y-2.5">
          <div className="relative overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-900">
            <div id={regionId} className="w-full min-h-[240px]" />
            <button
              type="button"
              onClick={stopScanner}
              className="absolute right-2.5 top-2.5 rounded-full bg-zinc-900/75 p-1.5 text-white hover:bg-zinc-900 transition"
              aria-label="Close camera"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="text-center text-xs text-zinc-500">
            Point your camera at the QR code on the other device
          </p>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            setScanError('')
            setScanning(true)
          }}
          className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-white/80 bg-white/75 backdrop-blur-sm px-4 py-2.5 text-sm font-medium text-zinc-800 shadow-xs hover:bg-white active:scale-[0.98] transition cursor-pointer"
        >
          <Camera className="h-4 w-4" />
          Scan QR Code
        </button>
      )}

      {scanError && (
        <p className="text-xs text-amber-700 bg-amber-50/90 border border-amber-200 rounded-xl px-3 py-2">
          {scanError}
        </p>
      )}

      <form onSubmit={handleSubmit} className="space-y-2.5">
        <div className="flex items-center gap-2 w-full">
          <input
            type="text"
            value={codeInput}
            onChange={(e) => setCodeInput(formatRoomCode(e.target.value))}
            placeholder="K9M-4XP"
            maxLength={7}
            className="min-w-0 flex-1 min-h-[44px] rounded-xl border border-white/80 bg-white/75 backdrop-blur-sm px-3 py-2.5 text-center font-mono text-sm sm:text-base tracking-widest uppercase text-zinc-900 placeholder:text-zinc-400 shadow-xs focus:outline-none focus:ring-2 focus:ring-zinc-900/15 focus:bg-white"
          />
          <button
            type="submit"
            disabled={normalizeRoomCode(codeInput).length !== 6}
            className="shrink-0 min-h-[44px] rounded-xl bg-zinc-900 px-4 sm:px-5 py-2.5 text-sm font-medium text-white shadow-xs hover:bg-zinc-800 active:scale-[0.98] disabled:opacity-40 transition cursor-pointer"
          >
            Connect
          </button>
        </div>
      </form>
    </div>
  )
}
