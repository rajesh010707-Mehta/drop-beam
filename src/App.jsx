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
    <div className="min-h-screen flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-xl">
        <header className="flex items-center justify-between gap-3 mb-4 px-1">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-xl bg-zinc-900 text-white flex items-center justify-center text-sm font-bold shadow-xs">
              D
            </div>
            <span className="text-lg font-semibold tracking-tight text-zinc-900">DropBeam</span>
          </div>

          {isConnected && (
            <div className="flex items-center gap-2">
              {rtc.emojis.length === 3 && (
                <div
                  className="clay-pill flex items-center gap-1 rounded-full bg-white/90 border border-zinc-200 px-2.5 py-1 text-sm"
                  title="Verify these 3 emojis match on both devices"
                >
                  <span>{rtc.emojis.join(' ')}</span>
                </div>
              )}
              <div className="clay-pill inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-medium text-emerald-800">
                <Lock className="h-3.5 w-3.5" />
                <span>Private • End-to-End Encrypted</span>
              </div>
            </div>
          )}
        </header>

        {!isConnected ? (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="clay-card rounded-3xl p-6 space-y-5"
          >
            {!signaling.role && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-zinc-200/80 bg-white/75 p-5 flex flex-col justify-between">
                  <div>
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-zinc-900/5 text-zinc-800 mb-3">
                      <QrCode className="h-4 w-4" />
                    </div>
                    <h2 className="text-sm font-semibold text-zinc-900">Show QR / Code</h2>
                    <p className="text-xs text-zinc-500 mt-1">
                      Doosre device se scan karke turant connect karo.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => signaling.createRoom()}
                    className="mt-5 w-full rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-zinc-800 active:scale-[0.99] transition"
                  >
                    Create Room
                  </button>
                </div>

                <div className="rounded-2xl border border-zinc-200/80 bg-white/75 p-5 flex flex-col justify-between">
                  <div className="mb-4">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-zinc-900/5 text-zinc-800 mb-3">
                      <Smartphone className="h-4 w-4" />
                    </div>
                    <h2 className="text-sm font-semibold text-zinc-900">Scan or Enter Code</h2>
                    <p className="text-xs text-zinc-500 mt-1">
                      Camera se scan karo ya 6-letter code daalo.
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
              <div className="text-center py-6 space-y-3">
                <p className="text-sm font-medium text-zinc-800">
                  {signaling.guestMessage ||
                    (signaling.guestStatus === 'approved'
                      ? 'Connecting...'
                      : 'Waiting for approval on the other device...')}
                </p>
                <button
                  type="button"
                  onClick={handleDisconnect}
                  className="text-xs text-zinc-500 hover:text-zinc-800 underline"
                >
                  Back
                </button>
              </div>
            )}

            {rtc.errorMessage && (
              <p className="text-center text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                {rtc.errorMessage}
              </p>
            )}
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="clay-card rounded-3xl p-6 space-y-5"
          >
            <ConnectionBadge
              mode={rtc.connectionMode}
              onShowFreeGuide={() => setShowFreeGuide(true)}
            />

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-medium text-zinc-800">
                <ClipboardPaste className="h-4 w-4 text-zinc-500" />
                <span>Live Clipboard</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyClipboard}
                  disabled={!rtc.clipboardText}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-40 transition"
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
                  className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-50 transition"
                >
                  Disconnect
                </button>
              </div>
            </div>

            <textarea
              value={rtc.clipboardText}
              onChange={(e) => rtc.sendClipboard(e.target.value)}
              placeholder="Yahan kuch bhi paste ya type karo — doosre device par turant dikhega..."
              rows={3}
              className="w-full rounded-2xl border border-zinc-200 bg-white/85 p-3.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-900/10 resize-none"
            />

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
