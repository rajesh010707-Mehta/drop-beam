import { useEffect, useRef, useState } from 'react'

const CHUNK_SIZE = 32768
const HIGH_WATER_MARK = 1048576

function waitForBufferDrain(dc) {
  return new Promise((resolve) => {
    if (!dc || dc.readyState !== 'open' || dc.bufferedAmount <= HIGH_WATER_MARK) {
      resolve()
      return
    }
    const onLow = () => {
      dc.removeEventListener('bufferedamountlow', onLow)
      dc.removeEventListener('close', onLow)
      resolve()
    }
    dc.addEventListener('bufferedamountlow', onLow)
    dc.addEventListener('close', onLow)
  })
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename || 'download'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function useFileTransfer({ sendControl, sendBinary, registerFileHandlers, dcRef }) {
  const [transfers, setTransfers] = useState([])

  const sendQueueRef = useRef([])
  const sendingRef = useRef(false)
  const cancelledIdsRef = useRef(new Set())
  const incomingRef = useRef(null)

  function updateItem(id, patch) {
    setTransfers((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)))
  }

  function resetAll() {
    sendQueueRef.current = []
    sendingRef.current = false
    if (incomingRef.current) {
      incomingRef.current.chunks = []
      incomingRef.current = null
    }
    setTransfers((prev) =>
      prev.map((t) =>
        t.status === 'transferring' || t.status === 'queued'
          ? { ...t, status: 'cancelled', speedBps: 0 }
          : t
      )
    )
  }

  useEffect(() => {
    registerFileHandlers({
      onControl(msg) {
        if (msg.type === 'file-meta') {
          incomingRef.current = {
            id: msg.id,
            name: msg.name,
            size: msg.size,
            mimeType: msg.mimeType || 'application/octet-stream',
            chunks: [],
            received: 0,
            startedAt: performance.now(),
            lastUiAt: 0,
          }
          setTransfers((prev) => [
            {
              id: msg.id,
              direction: 'receive',
              name: msg.name,
              size: msg.size,
              progress: 0,
              speedBps: 0,
              status: 'transferring',
            },
            ...prev,
          ])
        } else if (msg.type === 'file-complete') {
          const active = incomingRef.current
          if (!active || active.id !== msg.id) return
          incomingRef.current = null
          const blob = new Blob(active.chunks, { type: active.mimeType })
          active.chunks = []
          triggerDownload(blob, active.name)
          updateItem(active.id, { progress: 100, speedBps: 0, status: 'completed' })
        } else if (msg.type === 'file-cancel') {
          cancelledIdsRef.current.add(msg.id)
          if (incomingRef.current?.id === msg.id) {
            incomingRef.current.chunks = []
            incomingRef.current = null
          }
          updateItem(msg.id, { status: 'cancelled', speedBps: 0 })
        }
      },
      onChunk(buffer) {
        const active = incomingRef.current
        if (!active || cancelledIdsRef.current.has(active.id)) return

        active.chunks.push(buffer)
        active.received += buffer.byteLength

        const now = performance.now()
        if (now - active.lastUiAt > 120 || active.received >= active.size) {
          active.lastUiAt = now
          const elapsed = Math.max((now - active.startedAt) / 1000, 0.05)
          const progress = active.size > 0 ? Math.min(100, Math.round((active.received / active.size) * 100)) : 100
          updateItem(active.id, {
            progress,
            speedBps: active.received / elapsed,
          })
        }
      },
      onDisconnect() {
        resetAll()
      },
    })
  }, [registerFileHandlers])

  async function processQueue() {
    if (sendingRef.current) return
    sendingRef.current = true

    while (sendQueueRef.current.length > 0) {
      const { id, file } = sendQueueRef.current.shift()
      if (cancelledIdsRef.current.has(id)) continue

      const dc = dcRef.current
      if (!dc || dc.readyState !== 'open') {
        updateItem(id, { status: 'cancelled', speedBps: 0 })
        continue
      }

      updateItem(id, { status: 'transferring', progress: 0 })
      const startedAt = performance.now()
      let lastUiAt = 0

      sendControl({
        type: 'file-meta',
        id,
        name: file.name,
        size: file.size,
        mimeType: file.type || 'application/octet-stream',
      })

      let offset = 0
      let cancelled = false

      while (offset < file.size) {
        if (cancelledIdsRef.current.has(id) || !dcRef.current || dcRef.current.readyState !== 'open') {
          cancelled = true
          break
        }

        if (dcRef.current.bufferedAmount > HIGH_WATER_MARK) {
          await waitForBufferDrain(dcRef.current)
          if (cancelledIdsRef.current.has(id) || !dcRef.current || dcRef.current.readyState !== 'open') {
            cancelled = true
            break
          }
        }

        const slice = file.slice(offset, offset + CHUNK_SIZE)
        const buffer = await slice.arrayBuffer()
        if (!sendBinary(buffer)) {
          cancelled = true
          break
        }

        offset += buffer.byteLength
        const now = performance.now()
        if (now - lastUiAt > 120 || offset >= file.size) {
          lastUiAt = now
          const elapsed = Math.max((now - startedAt) / 1000, 0.05)
          const progress = file.size > 0 ? Math.min(100, Math.round((offset / file.size) * 100)) : 100
          updateItem(id, {
            progress,
            speedBps: offset / elapsed,
          })
        }
      }

      if (cancelled) {
        updateItem(id, { status: 'cancelled', speedBps: 0 })
      } else {
        sendControl({ type: 'file-complete', id })
        updateItem(id, { progress: 100, speedBps: 0, status: 'completed' })
      }
    }

    sendingRef.current = false
  }

  function queueFiles(fileList) {
    const files = Array.from(fileList || [])
    if (files.length === 0) return

    const entries = files.map((file) => ({
      id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      file,
    }))

    setTransfers((prev) => [
      ...entries.map(({ id, file }) => ({
        id,
        direction: 'send',
        name: file.name,
        size: file.size,
        progress: 0,
        speedBps: 0,
        status: 'queued',
      })),
      ...prev,
    ])

    sendQueueRef.current.push(...entries)
    processQueue()
  }

  function cancelTransfer(id) {
    cancelledIdsRef.current.add(id)
    sendQueueRef.current = sendQueueRef.current.filter((item) => item.id !== id)
    if (incomingRef.current?.id === id) {
      incomingRef.current.chunks = []
      incomingRef.current = null
    }
    sendControl({ type: 'file-cancel', id })
    updateItem(id, { status: 'cancelled', speedBps: 0 })
  }

  return {
    transfers,
    queueFiles,
    cancelTransfer,
    resetAll,
  }
}
