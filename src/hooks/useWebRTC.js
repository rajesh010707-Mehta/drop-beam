import { useEffect, useRef, useState } from 'react'
import { getIceConfig } from '../utils/iceConfig'
import { computeEmojiFingerprint } from '../utils/emojiFingerprint'

async function getConnectionMode(pc) {
  if (!pc) return 'checking'
  try {
    const stats = await pc.getStats()
    let selectedPair = null

    stats.forEach((report) => {
      if (report.type === 'transport' && report.selectedCandidatePairId) {
        selectedPair = stats.get(report.selectedCandidatePairId) || null
      }
    })

    // Firefox does not always populate transport.selectedCandidatePairId
    if (!selectedPair) {
      stats.forEach((report) => {
        if (
          report.type === 'candidate-pair' &&
          report.nominated &&
          report.state === 'succeeded'
        ) {
          selectedPair = report
        }
      })
    }

    if (!selectedPair) return 'internet'

    const local = stats.get(selectedPair.localCandidateId)
    const remote = stats.get(selectedPair.remoteCandidateId)
    const localType = local?.candidateType
    const remoteType = remote?.candidateType

    if (localType === 'host' && remoteType === 'host') return 'local'
    if (localType === 'relay' || remoteType === 'relay') return 'relay'
    return 'internet'
  } catch {
    return 'internet'
  }
}

export function useWebRTC({ role, peerReady, sendSignal, registerSignalHandler }) {
  const [status, setStatus] = useState('idle')
  const [connectionMode, setConnectionMode] = useState('checking')
  const [errorMessage, setErrorMessage] = useState('')
  const [emojis, setEmojis] = useState([])
  const [clipboardText, setClipboardText] = useState('')
  const [lastReceivedAt, setLastReceivedAt] = useState(null)

  const pcRef = useRef(null)
  const dcRef = useRef(null)
  const initiatorRef = useRef(false)
  const pendingIceRef = useRef([])
  const statsTimerRef = useRef(null)
  const restartingRef = useRef(false)
  const fileControlHandlerRef = useRef(null)
  const fileChunkHandlerRef = useRef(null)
  const disconnectHandlerRef = useRef(null)

  function clearStatsTimer() {
    if (statsTimerRef.current) {
      clearTimeout(statsTimerRef.current)
      statsTimerRef.current = null
    }
  }

  function scheduleModeCheck(pc) {
    clearStatsTimer()
    // 500ms delay lets ICE paths settle before reading selected candidate pair
    statsTimerRef.current = setTimeout(async () => {
      if (pcRef.current !== pc) return
      const mode = await getConnectionMode(pc)
      if (pcRef.current === pc) {
        setConnectionMode(mode)
      }
    }, 500)
  }

  function teardown() {
    clearStatsTimer()
    restartingRef.current = false
    if (dcRef.current) {
      dcRef.current.onopen = null
      dcRef.current.onclose = null
      dcRef.current.onmessage = null
      dcRef.current.onerror = null
      try {
        dcRef.current.close()
      } catch {
        // Channel may already be closed
      }
      dcRef.current = null
    }
    if (pcRef.current) {
      pcRef.current.onicecandidate = null
      pcRef.current.onconnectionstatechange = null
      pcRef.current.oniceconnectionstatechange = null
      pcRef.current.ondatachannel = null
      try {
        pcRef.current.close()
      } catch {
        // Connection may already be closed
      }
      pcRef.current = null
    }
    initiatorRef.current = false
    pendingIceRef.current = []
    disconnectHandlerRef.current?.()
  }

  async function flushPendingIce(pc) {
    const queue = pendingIceRef.current
    pendingIceRef.current = []
    for (const candidate of queue) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate))
      } catch {
        // Ignore stale ICE candidates from prior negotiations
      }
    }
  }

  async function updateEmojis(pc) {
    const localSdp = pc.localDescription?.sdp
    const remoteSdp = pc.remoteDescription?.sdp
    if (!localSdp || !remoteSdp) return
    const result = await computeEmojiFingerprint(localSdp, remoteSdp)
    if (result.length === 3) {
      setEmojis(result)
    }
  }

  function wireDataChannel(dc) {
    dc.binaryType = 'arraybuffer'
    dc.bufferedAmountLowThreshold = 262144
    dcRef.current = dc

    dc.onopen = () => {
      setStatus('connected')
      setErrorMessage('')
      if (pcRef.current) {
        scheduleModeCheck(pcRef.current)
      }
    }

    dc.onclose = () => {
      setStatus((prev) => (prev === 'idle' ? 'idle' : 'disconnected'))
      disconnectHandlerRef.current?.()
    }

    dc.onerror = () => {
      setStatus('error')
      setErrorMessage('Connection mein dikkat aayi — dobara connect karo.')
    }

    dc.onmessage = (event) => {
      if (typeof event.data === 'string') {
        try {
          const msg = JSON.parse(event.data)
          if (msg.type === 'clipboard-text') {
            setClipboardText(msg.text || '')
            setLastReceivedAt(Date.now())
          } else {
            fileControlHandlerRef.current?.(msg)
          }
        } catch {
          // Ignore malformed control packets
        }
      } else if (event.data instanceof ArrayBuffer) {
        fileChunkHandlerRef.current?.(event.data)
      } else if (event.data instanceof Blob) {
        event.data.arrayBuffer().then((buf) => {
          fileChunkHandlerRef.current?.(buf)
        })
      }
    }
  }

  async function triggerIceRestart() {
    const pc = pcRef.current
    if (!pc || pc.signalingState === 'closed' || restartingRef.current) return
    restartingRef.current = true
    setConnectionMode('checking')

    try {
      if (role === 'host') {
        pc.restartIce()
        const offer = await pc.createOffer({ iceRestart: true })
        await pc.setLocalDescription(offer)
        if (pc.localDescription) {
          sendSignal('offer', pc.localDescription.toJSON())
        }
      } else if (role === 'guest') {
        pc.restartIce()
        sendSignal('ice-restart-request', {})
      }
    } catch {
      // Ignore transient errors while network is still switching
    } finally {
      setTimeout(() => {
        restartingRef.current = false
      }, 1500)
    }
  }

  useEffect(() => {
    if (!peerReady || !role) {
      teardown()
      setStatus('idle')
      setConnectionMode('checking')
      setEmojis([])
      setErrorMessage('')
      return
    }

    let cancelled = false
    setStatus('connecting')
    setConnectionMode('checking')
    setErrorMessage('')

    const pc = new RTCPeerConnection(getIceConfig())
    pcRef.current = pc

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        sendSignal('ice', event.candidate.toJSON())
      }
    }

    pc.onconnectionstatechange = () => {
      if (cancelled) return
      if (pc.connectionState === 'connected') {
        setStatus('connected')
        setErrorMessage('')
        scheduleModeCheck(pc)
      } else if (pc.connectionState === 'failed') {
        setStatus('error')
        setErrorMessage('Device se connect nahi ho paya — same Wi-Fi ya Hotspot try karo.')
      } else if (pc.connectionState === 'disconnected') {
        setStatus('disconnected')
      }
    }

    pc.oniceconnectionstatechange = () => {
      if (cancelled) return
      if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
        scheduleModeCheck(pc)
      } else if (pc.iceConnectionState === 'disconnected' || pc.iceConnectionState === 'failed') {
        triggerIceRestart()
      }
    }

    const handleOnline = () => {
      if (!cancelled) {
        triggerIceRestart()
      }
    }
    window.addEventListener('online', handleOnline)

    if (role === 'host') {
      const dc = pc.createDataChannel('dropbeam', { ordered: true })
      wireDataChannel(dc)

      if (!initiatorRef.current) {
        initiatorRef.current = true
        pc.createOffer()
          .then((offer) => pc.setLocalDescription(offer))
          .then(() => {
            if (!cancelled && pc.localDescription) {
              sendSignal('offer', pc.localDescription.toJSON())
            }
          })
          .catch(() => {
            if (!cancelled) {
              setStatus('error')
              setErrorMessage('Connection start nahi ho paya — naya link banao.')
            }
          })
      }
    } else {
      pc.ondatachannel = (event) => {
        if (event.channel?.label === 'dropbeam') {
          wireDataChannel(event.channel)
        }
      }
    }

    registerSignalHandler(async ({ kind, data }) => {
      if (cancelled || !pcRef.current) return
      const activePc = pcRef.current

      if (kind === 'ice-restart-request' && role === 'host') {
        triggerIceRestart()
        return
      }

      if (kind === 'offer' && data) {
        if (role === 'guest' && initiatorRef.current && activePc.signalingState !== 'have-remote-offer') {
          if (activePc.signalingState !== 'stable') return
        }
        try {
          initiatorRef.current = true
          await activePc.setRemoteDescription(new RTCSessionDescription(data))
          await flushPendingIce(activePc)
          const answer = await activePc.createAnswer()
          await activePc.setLocalDescription(answer)
          await updateEmojis(activePc)
          if (!cancelled && activePc.localDescription) {
            sendSignal('answer', activePc.localDescription.toJSON())
          }
        } catch {
          if (!cancelled) {
            setStatus('error')
            setErrorMessage('Connection complete nahi ho paya — dobara try karo.')
          }
        }
      } else if (kind === 'answer' && data) {
        try {
          await activePc.setRemoteDescription(new RTCSessionDescription(data))
          await flushPendingIce(activePc)
          await updateEmojis(activePc)
        } catch {
          if (!cancelled) {
            setStatus('error')
            setErrorMessage('Connection complete nahi ho paya — dobara try karo.')
          }
        }
      } else if (kind === 'ice' && data) {
        if (activePc.remoteDescription) {
          try {
            await activePc.addIceCandidate(new RTCIceCandidate(data))
          } catch {
            // Ignore late candidates
          }
        } else {
          pendingIceRef.current.push(data)
        }
      }
    })

    return () => {
      cancelled = true
      window.removeEventListener('online', handleOnline)
      registerSignalHandler(null)
      teardown()
    }
  }, [peerReady, role])

  function sendControl(packet) {
    const dc = dcRef.current
    if (!dc || dc.readyState !== 'open') return false
    dc.send(JSON.stringify(packet))
    return true
  }

  function sendClipboard(text) {
    setClipboardText(text)
    return sendControl({ type: 'clipboard-text', text })
  }

  function sendBinary(buffer) {
    const dc = dcRef.current
    if (!dc || dc.readyState !== 'open') return false
    dc.send(buffer)
    return true
  }

  function registerFileHandlers({ onControl, onChunk, onDisconnect }) {
    fileControlHandlerRef.current = onControl || null
    fileChunkHandlerRef.current = onChunk || null
    disconnectHandlerRef.current = onDisconnect || null
  }

  return {
    status,
    connectionMode,
    errorMessage,
    emojis,
    clipboardText,
    lastReceivedAt,
    sendClipboard,
    sendControl,
    sendBinary,
    registerFileHandlers,
    pcRef,
    dcRef,
  }
}
