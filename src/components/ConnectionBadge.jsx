import { Wifi, Globe, AlertTriangle, Loader2 } from 'lucide-react'

const MODE_CONFIG = {
  local: {
    label: 'Free Transfer • No Data',
    subtext: 'Same Wi-Fi par ho — full speed, 0 MB data.',
    badgeClass: 'bg-emerald-50 border-emerald-200 text-emerald-800',
    icon: Wifi,
  },
  internet: {
    label: 'Uses Internet Data',
    subtext: 'Data bachana hai?',
    badgeClass: 'bg-amber-50 border-amber-200 text-amber-800',
    icon: Globe,
    showAction: true,
  },
  relay: {
    label: 'Uses Data • Slow Speed',
    subtext: 'Fast aur free transfer ke liye same Wi-Fi use karo.',
    badgeClass: 'bg-orange-50 border-orange-200 text-orange-800',
    icon: AlertTriangle,
    showAction: true,
  },
  checking: {
    label: 'Checking connection...',
    subtext: '',
    badgeClass: 'bg-zinc-100 border-zinc-200 text-zinc-700',
    icon: Loader2,
  },
}

export function ConnectionBadge({ mode = 'checking', onShowFreeGuide }) {
  const cfg = MODE_CONFIG[mode] || MODE_CONFIG.checking
  const Icon = cfg.icon

  return (
    <div className={`rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-3 ${cfg.badgeClass}`}>
      <div className="flex items-center gap-2.5 min-w-0">
        <Icon className={`h-4 w-4 shrink-0 ${mode === 'checking' ? 'animate-spin' : ''}`} />
        <div className="min-w-0">
          <p className="text-xs font-semibold leading-tight">{cfg.label}</p>
          {cfg.subtext && (
            <p className="text-xs opacity-85 mt-0.5 leading-snug">
              {cfg.subtext}{' '}
              {cfg.showAction && onShowFreeGuide && (
                <button
                  type="button"
                  onClick={onShowFreeGuide}
                  className="underline font-semibold hover:opacity-80 cursor-pointer"
                >
                  Free tarika dekho
                </button>
              )}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
