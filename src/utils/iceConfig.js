export function getIceConfig() {
  const iceServers = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ]

  const turnUrl = import.meta.env.VITE_TURN_URL?.trim()
  const turnUsername = import.meta.env.VITE_TURN_USERNAME?.trim()
  const turnCredential = import.meta.env.VITE_TURN_CREDENTIAL?.trim()

  if (turnUrl) {
    const turnEntry = { urls: turnUrl }
    if (turnUsername) turnEntry.username = turnUsername
    if (turnCredential) turnEntry.credential = turnCredential
    iceServers.push(turnEntry)
  }

  return { iceServers }
}
