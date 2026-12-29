import { useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle2, X } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { formatBytes } from '../utils/formatBytes'

export function DataWarningModal({
  open,
  totalBytes,
  connectionMode,
  guideOnly = false,
  onProceed,
  onCancel,
}) {
  const [showSteps, setShowSteps] = useState(guideOnly)

  useEffect(() => {
    if (open) {
      setShowSteps(guideOnly)
    }
  }, [open, guideOnly])

  const upgradedToLocal = connectionMode === 'local'

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/35 backdrop-blur-xs p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18 }}
            className="clay-card w-full max-w-md rounded-2xl p-6 relative"
          >
            <button
              type="button"
              onClick={onCancel}
              className="absolute right-4 top-4 rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 transition"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>

            {upgradedToLocal ? (
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-700">
                    <CheckCircle2 className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-emerald-900">
                      Free Mode is on! Transfers now use 0 MB of data.
                    </h2>
                  </div>
                </div>

                {!guideOnly ? (
                  <button
                    type="button"
                    onClick={onProceed}
                    className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-700 transition"
                  >
                    Send Now
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onCancel}
                    className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-700 transition"
                  >
                    Done
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-start gap-3 pr-6">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700">
                    <AlertTriangle className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-zinc-900">
                      {guideOnly
                        ? 'Send files without using data'
                        : `Heads up: This will use about ${formatBytes(totalBytes)} of data`}
                    </h2>
                    <p className="text-sm text-zinc-600 mt-1">
                      Both devices are on different networks or a direct hotspot. Connect both to the same Wi-Fi to send without using mobile data.
                    </p>
                  </div>
                </div>

                {showSteps && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-950 space-y-1.5">
                    <p className="font-semibold">1. Connect both devices to the same Wi-Fi network.</p>
                    <p className="font-semibold">2. Direct hotspot may use mobile data — Wi-Fi works best.</p>
                    <p className="text-emerald-800 pt-1">
                      Keep this page open — it will switch to Free Mode automatically in a couple of seconds.
                    </p>
                  </div>
                )}

                {!guideOnly && (
                  <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                    {!showSteps && (
                      <button
                        type="button"
                        onClick={() => setShowSteps(true)}
                        className="flex-1 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-sm font-medium text-zinc-800 hover:bg-zinc-50 transition"
                      >
                        See Free Method
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onProceed}
                      className="flex-1 rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-zinc-800 transition"
                    >
                      Send Anyway
                    </button>
                  </div>
                )}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
