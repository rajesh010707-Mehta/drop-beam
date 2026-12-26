const EMOJI_SET = [
  '🍎', '🍋', '🍉', '🍇', '🍒', '🥑', '🌶️', '🥐',
  '🦊', '🐼', '🐨', '🦁', '🐸', '🐙', '🦋', '🐢',
  '🚀', '⛵', '🚲', '🚂', '🧭', '🎈', '🎸', '🎲',
  '🌵', '🌻', '🌙', '⭐', '🔥', '💧', '🍀', '🔑',
]

export function extractFingerprint(sdp) {
  if (!sdp) return ''
  const match = sdp.match(/a=fingerprint:sha-256\s+([A-Fa-f0-9:]+)/i)
  return match ? match[1].toUpperCase() : ''
}

export async function computeEmojiFingerprint(localSdp, remoteSdp) {
  const fpA = extractFingerprint(localSdp)
  const fpB = extractFingerprint(remoteSdp)
  if (!fpA || !fpB) return []

  const combined = [fpA, fpB].sort().join('|')
  const encoded = new TextEncoder().encode(combined)
  const digest = await crypto.subtle.digest('SHA-256', encoded)
  const bytes = new Uint8Array(digest)

  return [
    EMOJI_SET[bytes[0] % EMOJI_SET.length],
    EMOJI_SET[bytes[1] % EMOJI_SET.length],
    EMOJI_SET[bytes[2] % EMOJI_SET.length],
  ]
}
