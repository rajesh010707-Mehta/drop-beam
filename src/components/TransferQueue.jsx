import { ArrowUpRight, ArrowDownLeft, X, CheckCircle2, Ban } from 'lucide-react'
import { formatBytes, formatSpeed } from '../utils/formatBytes'

export function TransferQueue({ transfers, onCancel }) {
  if (!transfers.length) return null

  return (
    <div className="space-y-2.5">
      <h3 className="text-xs font-medium uppercase tracking-wider text-zinc-500 px-1">
        Transfers
      </h3>
      <div className="space-y-2 max-h-64 overflow-y-auto pr-0.5">
        {transfers.map((item) => {
          const isSending = item.direction === 'send'
          const isActive = item.status === 'transferring' || item.status === 'queued'

          return (
            <div
              key={item.id}
              className="glass-subcard rounded-2xl p-3.5 transition"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1 ${
                      isSending
                        ? 'bg-indigo-500/12 text-indigo-700 ring-indigo-500/20'
                        : 'bg-emerald-500/12 text-emerald-700 ring-emerald-500/20'
                    }`}
                  >
                    {isSending ? (
                      <ArrowUpRight className="h-4 w-4" />
                    ) : (
                      <ArrowDownLeft className="h-4 w-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-zinc-900">{item.name}</p>
                    <p className="text-xs text-zinc-500">
                      {formatBytes(item.size)}
                      {item.status === 'transferring' && item.speedBps > 0 && (
                        <span> • {formatSpeed(item.speedBps)}</span>
                      )}
                      {item.status === 'queued' && <span> • Waiting</span>}
                      {item.status === 'completed' && <span> • Done</span>}
                      {item.status === 'cancelled' && <span> • Cancelled</span>}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {item.status === 'transferring' && (
                    <span className="text-xs font-mono font-semibold text-zinc-700">
                      {item.progress}%
                    </span>
                  )}
                  {isActive && (
                    <button
                      type="button"
                      onClick={() => onCancel(item.id)}
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/80 hover:text-zinc-700 transition cursor-pointer"
                      aria-label="Cancel transfer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                  {item.status === 'completed' && (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  )}
                  {item.status === 'cancelled' && (
                    <Ban className="h-4 w-4 text-zinc-400" />
                  )}
                </div>
              </div>

              {isActive && (
                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200/75">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-150"
                    style={{ width: `${item.progress}%` }}
                  />
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
