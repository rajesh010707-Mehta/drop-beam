import { useEffect, useRef, useState } from 'react'
import { supabase, isSupabaseConfigured } from '../lib/supabase'
import { getDeviceLabel } from '../utils/deviceInfo'

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const ROOM_TTL_SECONDS = 180

export function generateRoomCode() {
  const bytes = new Uint8Array(6)
  crypto.getRandomValues(bytes)
  let code = ''
  for (let i = 0; i < 6; i++) {
    code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length]
  }
  return code
}

export function normalizeRoomCode(raw) {
  return (raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6)
}

export function formatRoomCode(code) {
  const clean = normalizeRoomCode(code)
  if (clean.length <= 3) return clean
  return `${clean.slice(0, 3)}-${clean.slice(3)}`
}

function makePeerId() {
  if (crypto.randomUUID) return crypto.randomUUID()
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

export function useSignaling() {
  const [role, setRole] = useState(null)
  const [roomCode, setRoomCode] = useState('')
  const [secondsLeft, setSecondsLeft] = useState(ROOM_TTL_SECONDS)
  const [expired, setExpired] = useState(false)
  const [pendingRequest, setPendingRequest] = useState(null)
  const [roomLocked, setRoomLocked] = useState(false)
  const [guestStatus, setGuestStatus] = useState('idle')
  const [guestMessage, setGuestMessage] = useState('')
  const [peerReady, setPeerReady] = useState(false)

  const channelRef = useRef(null)
  const selfIdRef = useRef(makePeerId())
  const roleRef = useRef(null)
  const roomLockedRef = useRef(false)
  const approvedGuestIdRef = useRef(null)
  const signalHandlerRef = useRef(null)
  const expiryTimerRef = useRef(null)
  const countdownTimerRef = useRef(null)

  function clearTimers() {
    if (expiryTimerRef.current) {
      clearTimeout(expiryTimerRef.current)
      expiryTimerRef.current = null
    }
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current)
      countdownTimerRef.current = null
    }
  }

  function cleanupChannel() {
    clearTimers()
    if (channelRef.current && supabase) {
      supabase.removeChannel(channelRef.current)
      channelRef.current = null
    }
  }

  function subscribeRoom(code, nextRole) {
    if (!isSupabaseConfigured || !supabase) return

    cleanupChannel()
    roomLockedRef.current = false
    approvedGuestIdRef.current = null
    roleRef.current = nextRole
    setRole(nextRole)
    setRoomCode(code)
    setExpired(false)
    setPendingRequest(null)
    setRoomLocked(false)
    setPeerReady(false)
    setGuestMessage('')

    const channel = supabase.channel(`dropbeam:${code}`, {
      config: { broadcast: { self: false } },
    })

    channel
      .on('broadcast', { event: 'join-request' }, ({ payload }) => {
        if (roleRef.current !== 'host' || !payload?.guestId) return

        if (roomLockedRef.current && approvedGuestIdRef.current !== payload.guestId) {
          channel.send({
            type: 'broadcast',
            event: 'room-locked',
            payload: { guestId: payload.guestId },
          })
          return
        }

        if (!roomLockedRef.current) {
          setPendingRequest({
            guestId: payload.guestId,
            deviceLabel: payload.deviceLabel || 'Unknown Device',
          })
        }
      })
      .on('broadcast', { event: 'join-approved' }, ({ payload }) => {
        if (roleRef.current !== 'guest') return
        if (payload?.guestId !== selfIdRef.current) return
        setGuestStatus('approved')
        setGuestMessage('')
        setPeerReady(true)
      })
      .on('broadcast', { event: 'join-rejected' }, ({ payload }) => {
        if (roleRef.current !== 'guest') return
        if (payload?.guestId !== selfIdRef.current) return
        setGuestStatus('rejected')
        setGuestMessage('Connection request was declined.')
      })
      .on('broadcast', { event: 'room-locked' }, ({ payload }) => {
        if (roleRef.current !== 'guest') return
        if (payload?.guestId !== selfIdRef.current) return
        setGuestStatus('locked')
        setGuestMessage('This link is no longer active — ask for a new one.')
      })
      .on('broadcast', { event: 'signal' }, ({ payload }) => {
        if (!payload) return
        if (roleRef.current === 'host') {
          if (!roomLockedRef.current || payload.fromId !== approvedGuestIdRef.current) return
        } else if (roleRef.current === 'guest') {
          if (payload.fromId !== 'host' || payload.toId !== selfIdRef.current) return
        } else {
          return
        }
        signalHandlerRef.current?.(payload)
      })
      .subscribe((status) => {
        if (status !== 'SUBSCRIBED') return

        if (nextRole === 'guest') {
          setGuestStatus('requesting')
          channel.send({
            type: 'broadcast',
            event: 'join-request',
            payload: {
              guestId: selfIdRef.current,
              deviceLabel: getDeviceLabel(),
            },
          })
        }
      })

    channelRef.current = channel

    if (nextRole === 'host') {
      setSecondsLeft(ROOM_TTL_SECONDS)
      countdownTimerRef.current = setInterval(() => {
        setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0))
      }, 1000)

      expiryTimerRef.current = setTimeout(() => {
        if (!roomLockedRef.current) {
          cleanupChannel()
          setExpired(true)
        }
      }, ROOM_TTL_SECONDS * 1000)
    }
  }

  function createRoom() {
    const code = generateRoomCode()
    subscribeRoom(code, 'host')
    return code
  }

  function joinRoom(rawCode) {
    const clean = normalizeRoomCode(rawCode)
    if (clean.length !== 6) {
      setGuestStatus('error')
      setGuestMessage('Please enter a valid 6-character code.')
      return false
    }
    subscribeRoom(clean, 'guest')
    return true
  }

  function approveGuest() {
    if (!pendingRequest || !channelRef.current) return
    const { guestId } = pendingRequest
    roomLockedRef.current = true
    approvedGuestIdRef.current = guestId
    clearTimers()
    setRoomLocked(true)
    setPendingRequest(null)
    setPeerReady(true)

    channelRef.current.send({
      type: 'broadcast',
      event: 'join-approved',
      payload: { guestId },
    })
  }

  function rejectGuest() {
    if (!pendingRequest || !channelRef.current) return
    const { guestId } = pendingRequest
    setPendingRequest(null)

    channelRef.current.send({
      type: 'broadcast',
      event: 'join-rejected',
      payload: { guestId },
    })
  }

  function sendSignal(kind, data) {
    if (!channelRef.current) return
    const isHost = roleRef.current === 'host'
    if (isHost && !approvedGuestIdRef.current) return

    channelRef.current.send({
      type: 'broadcast',
      event: 'signal',
      payload: {
        fromId: isHost ? 'host' : selfIdRef.current,
        toId: isHost ? approvedGuestIdRef.current : 'host',
        kind,
        data,
      },
    })
  }

  function registerSignalHandler(fn) {
    signalHandlerRef.current = fn
  }

  function resetSignaling() {
    cleanupChannel()
    roleRef.current = null
    roomLockedRef.current = false
    approvedGuestIdRef.current = null
    setRole(null)
    setRoomCode('')
    setExpired(false)
    setPendingRequest(null)
    setRoomLocked(false)
    setGuestStatus('idle')
    setGuestMessage('')
    setPeerReady(false)
    setSecondsLeft(ROOM_TTL_SECONDS)
  }

  useEffect(() => {
    return () => {
      cleanupChannel()
    }
  }, [])

  return {
    role,
    roomCode,
    secondsLeft,
    expired,
    pendingRequest,
    roomLocked,
    guestStatus,
    guestMessage,
    peerReady,
    createRoom,
    joinRoom,
    approveGuest,
    rejectGuest,
    sendSignal,
    registerSignalHandler,
    resetSignaling,
  }
}
