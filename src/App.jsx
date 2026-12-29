import { useEffect, useState } from 'react'
import { Lock, Copy, Check, ClipboardPaste, QrCode, Smartphone } from 'lucide-react'
import { motion } from 'framer-motion'
import { isSupabaseConfigured } from './lib/supabase'
import { useSignaling, formatRoomCode, normalizeRoomCode } from './hooks/useSignaling'
import { useWebRTC } from './hooks/useWebRTC'
import { useFileTransfer } from './hooks/useFileTransfer'
import { HostApprovalModal } from './components/HostApprovalModal'
import { DropZone } from './components/DropZone'
import { TransferQueue } from './components/TransferQueue'
import { ConnectionBadge } from './components/ConnectionBadge'
import { DataWarningModal } from './components/DataWarningModal'
import { QRConnect } from './components/QRConnect'
import { QRScanner } from './components/QRScanner'

const DATA_WARNING_THRESHOLD = 20 * 1024 * 1024

export default function App() {
  const signaling = useSignaling()
  const rtc = useWebRTC({
    role: signaling.role,
    peerReady: signaling.peerReady,
    sendSignal: signaling.sendSignal,
    registerSignalHandler: signaling.registerSignalHandler,
  })
  const fileTransfer = useFileTransfer({
    sendControl: rtc.sendControl,
    sendBinary: rtc.sendBinary,
    registerFileHandlers: rtc.registerFileHandlers,
    dcRef: rtc.dcRef,
  })

  const [initialJoinCode, setInitialJoinCode] = useState('')
  const [copiedClip, setCopiedClip] = useState(false)
  const [pendingFiles, setPendingFiles] = useState(null)
  const [showFreeGuide, setShowFreeGuide] = useState(false)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const roomParam = normalizeRoomCode(params.get('room'))
    if (roomParam.length === 6 && isSupabaseConfigured) {
      setInitialJoinCode(formatRoomCode(roomParam))
      signaling.joinRoom(roomParam)
    }
  }, [])

  if (!isSupabaseConfigured) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="clay-card max-w-md w-full rounded-3xl p-6">
          <h1 className="text-lg font-semibold text-zinc-900 mb-2">DropBeam Setup Needed</h1>
          <p className="text-sm text-zinc-600 mb-4">
            Add your Supabase project URL and anonymous key to{' '}
            <code className="px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-800">.env.local</code>{' '}
            to start sharing.
          </p>
          <pre className="rounded-xl bg-zinc-900 text-zinc-100 p-3 text-xs overflow-x-auto">
{`VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key`}
          </pre>
        </div>
      </div>
    )
  }

  const isConnected = rtc.status === 'connected'

  function handleCopyClipboard() {
    if (!rtc.clipboardText) return
    navigator.clipboard?.writeText(rtc.clipboardText).then(() => {
      setCopiedClip(true)
      setTimeout(() => setCopiedClip(false), 1500)
    })
  }

  function handleDisconnect() {
    setPendingFiles(null)
    setShowFreeGuide(false)
    if (window.location.search) {
      window.history.replaceState({}, '', window.location.pathname)
    }
    signaling.resetSignaling()
  }

  function handleFilesSelected(fileList) {
    const files = Array.from(fileList || [])
    if (!files.length) return
    const totalBytes = files.reduce((sum, f) => sum + f.size, 0)
    if (rtc.connectionMode !== 'local' && totalBytes > DATA_WARNING_THRESHOLD) {
      setPendingFiles({ files, totalBytes })
      return
    }
    fileTransfer.queueFiles(files)
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-3.5 py-6 sm:p-6">
      <div className="w-full max-w-xl">
        <header className="flex flex-wrap items-center justify-between gap-2.5 mb-5 px-1">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-zinc-900 via-zinc-800 to-zinc-700 text-white flex items-center justify-center text-base font-bold shadow-md ring-1 ring-white/30">
              D
            </div>
            <div>
              <span className="text-xl font-bold tracking-tight text-zinc-900 block leading-tight">
                DropBeam
              </span>
              <span className="text-[11px] font-medium text-zinc-600/90 hidden sm:block">
                Instant P2P File &amp; Clipboard Share
              </span>
            </div>
          </div>

          {isConnected && (
            <div className="flex items-center gap-2 flex-wrap">
              <div className="clay-pill inline-flex items-center gap-1.5 rounded-full bg-emerald-50/90 border border-emerald-200/80 px-3 py-1.5 text-xs font-semibold text-emerald-800">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <Lock className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">Private • End-to-End Encrypted</span>
                <span className="sm:hidden">Encrypted</span>
              </div>
            </div>
          )}
        </header>

        {!isConnected ? (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22 }}
            className="clay-card rounded-3xl p-4 sm:p-6 space-y-5"
          >
            {!signaling.role && (
              <div className="grid gap-3.5 sm:gap-4 sm:grid-cols-2">
                <div className="glass-subcard rounded-2xl p-5 flex flex-col justify-between sm:hover:bg-white/68 sm:hover:shadow-lg sm:hover:-translate-y-0.5 transition-all duration-200">
                  <div>
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500/20 to-teal-500/15 text-emerald-700 mb-3.5 ring-1 ring-emerald-500/25 shadow-xs">
                      <QrCode className="h-5 w-5" />
                    </div>
                    <h2 className="text-base font-semibold text-zinc-900">Show QR / Code</h2>
                    <p className="text-xs text-zinc-600 mt-1.5 leading-relaxed">
                      Scan from another device to connect instantly.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => signaling.createRoom()}
                    className="mt-5 w-full min-h-[44px] rounded-xl bg-gradient-to-r from-zinc-900 to-zinc-800 px-4 py-2.5 text-sm font-semibold text-white shadow-md hover:from-zinc-800 hover:to-zinc-700 active:scale-[0.98] transition cursor-pointer"
                  >
                    Create Room
                  </button>
                </div>

                <div className="glass-subcard rounded-2xl p-5 flex flex-col justify-between sm:hover:bg-white/68 sm:hover:shadow-lg sm:hover:-translate-y-0.5 transition-all duration-200">
                  <div className="mb-4">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500/20 to-violet-500/15 text-indigo-700 mb-3.5 ring-1 ring-indigo-500/25 shadow-xs">
                      <Smartphone className="h-5 w-5" />
                    </div>
                    <h2 className="text-base font-semibold text-zinc-900">Scan or Enter Code</h2>
                    <p className="text-xs text-zinc-600 mt-1.5 leading-relaxed">
                      Scan with your camera or enter the 6-letter code.
                    </p>
                  </div>
                  <QRScanner initialCode={initialJoinCode} onJoin={signaling.joinRoom} />
                </div>
              </div>
            )}

            {signaling.role === 'host' && (
              <QRConnect
                roomCode={signaling.roomCode}
                secondsLeft={signaling.secondsLeft}
                expired={signaling.expired}
                status={rtc.status}
                onNewRoom={() => signaling.createRoom()}
                onCancel={handleDisconnect}
              />
            )}

            {signaling.role === 'guest' && (
              <div className="text-center py-8 space-y-4">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-700 ring-1 ring-indigo-500/25">
                  <span className="h-3 w-3 rounded-full bg-indigo-600 animate-ping" />
                </div>
                <p className="text-sm font-medium text-zinc-800">
                  {signaling.guestMessage ||
                    (signaling.guestStatus === 'approved'
                      ? 'Connecting...'
                      : 'Waiting for approval on the other device...')}
                </p>
                <button
                  type="button"
                  onClick={handleDisconnect}
                  className="inline-flex items-center justify-center rounded-xl border border-white/80 bg-white/70 px-4 py-2 text-xs font-medium text-zinc-700 hover:bg-white transition cursor-pointer"
                >
                  Back
                </button>
              </div>
            )}

            {rtc.errorMessage && (
              <p className="text-center text-sm text-amber-800 bg-amber-50/85 border border-amber-200/80 rounded-2xl px-3.5 py-2.5">
                {rtc.errorMessage}
              </p>
            )}
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22 }}
            className="clay-card rounded-3xl p-4 sm:p-6 space-y-4 sm:space-y-5"
          >
            <ConnectionBadge
              mode={rtc.connectionMode}
              onShowFreeGuide={() => setShowFreeGuide(true)}
            />

            <div className="glass-subcard rounded-2xl p-3.5 sm:p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-zinc-800">
                  <ClipboardPaste className="h-4 w-4 text-indigo-600" />
                  <span>Live Clipboard</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyClipboard}
                    disabled={!rtc.clipboardText}
                    className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl border border-white/85 bg-white/75 px-3 py-1.5 text-xs font-medium text-zinc-700 shadow-xs hover:bg-white active:scale-[0.98] disabled:opacity-40 transition cursor-pointer"
                  >
                    {copiedClip ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedClip ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={handleDisconnect}
                    className="min-h-[36px] rounded-xl border border-white/85 bg-white/75 px-3 py-1.5 text-xs font-medium text-zinc-600 shadow-xs hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 active:scale-[0.98] transition cursor-pointer"
                  >
                    Disconnect
                  </button>
                </div>
              </div>

              <textarea
                value={rtc.clipboardText}
                onChange={(e) => rtc.sendClipboard(e.target.value)}
                placeholder="Paste or type anything here — it will appear instantly on the other device..."
                rows={3}
                className="w-full rounded-xl border border-white/80 bg-white/70 p-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:bg-white/90 resize-none transition"
              />
            </div>

            <DropZone onFilesSelected={handleFilesSelected} disabled={!isConnected} />
            <TransferQueue transfers={fileTransfer.transfers} onCancel={fileTransfer.cancelTransfer} />
          </motion.div>
        )}
      </div>

      <HostApprovalModal
        request={signaling.pendingRequest}
        onApprove={signaling.approveGuest}
        onReject={signaling.rejectGuest}
      />

      <DataWarningModal
        open={Boolean(pendingFiles) || showFreeGuide}
        totalBytes={pendingFiles?.totalBytes || 0}
        connectionMode={rtc.connectionMode}
        guideOnly={!pendingFiles && showFreeGuide}
        onProceed={() => {
          if (pendingFiles) {
            fileTransfer.queueFiles(pendingFiles.files)
            setPendingFiles(null)
          }
          setShowFreeGuide(false)
        }}
        onCancel={() => {
          setPendingFiles(null)
          setShowFreeGuide(false)
        }}
      />
    </div>
  )
}
