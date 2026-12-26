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
              className="rounded-2xl border border-zinc-200/80 bg-white/80 p-3.5"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                      isSending ? 'bg-zinc-900/5 text-zinc-700' : 'bg-emerald-500/10 text-emerald-700'
                    }`}
                  >
                    {isSending ? (
                      <ArrowUpRight className="h-4 w-4" />
                    ) : (
                      <ArrowDownLeft className="h-4 w-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-zinc-900">{item.name}</p>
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
                    <span className="text-xs font-mono font-medium text-zinc-700">
                      {item.progress}%
                    </span>
                  )}
                  {isActive && (
                    <button
                      type="button"
                      onClick={() => onCancel(item.id)}
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 transition"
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
                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200/80">
                  <div
                    className="h-full rounded-full bg-emerald-600 transition-all duration-150"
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
