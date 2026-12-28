import { ShieldCheck, X, Check } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'

export function HostApprovalModal({ request, onApprove, onReject }) {
  return (
    <AnimatePresence>
      {request && (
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
            className="clay-card w-full max-w-sm rounded-2xl p-6"
          >
            <div className="flex items-center gap-3 mb-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500/20 to-teal-500/15 text-emerald-700 ring-1 ring-emerald-500/25">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  New Device
                </p>
                <h2 className="text-base font-semibold text-zinc-900">
                  {request.deviceLabel} connect hona chahta hai
                </h2>
              </div>
            </div>

            <p className="text-sm text-zinc-600 mb-5">
              Allow karne ke baad sirf yehi device aapke saath files aur clipboard share kar payega.
            </p>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onReject}
                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/85 bg-white/75 px-4 py-2.5 text-sm font-medium text-zinc-700 shadow-xs hover:bg-white active:scale-[0.98] transition cursor-pointer"
              >
                <X className="h-4 w-4" />
                Reject
              </button>
              <button
                type="button"
                onClick={onApprove}
                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md hover:from-emerald-500 hover:to-teal-500 active:scale-[0.98] transition cursor-pointer"
              >
                <Check className="h-4 w-4" />
                Allow
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
