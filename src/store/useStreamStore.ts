import { create } from 'zustand'
import { load } from '@tauri-apps/plugin-store'
import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { Channel, Stream, StreamState, StreamStats, defaultStream, defaultChannel } from '../types'

interface StoreState {
  channels: Channel[]
  activeChannelId: string | null
  stats: Record<string, StreamStats>
  errors: Record<string, string>
  expandedStream: string | null
  expandedTab: Record<string, 'video' | 'sched' | 'codec'>

  // Init
  init: () => Promise<void>

  // Channel
  setActiveChannel: (id: string) => void
  addChannel: (name: string) => void
  removeChannel: (id: string) => void
  renameChannel: (id: string, name: string) => void

  // Stream CRUD
  addStream: (channelId: string) => void
  updateStream: (channelId: string, stream: Stream) => void
  removeStream: (channelId: string, streamId: string) => void
  setExpandedStream: (id: string | null) => void
  setExpandedTab: (streamId: string, tab: 'video' | 'sched' | 'codec') => void

  // Stream control
  startStream: (channelId: string, streamId: string) => Promise<void>
  stopStream: (streamId: string) => Promise<void>
  startAll: (channelId: string) => Promise<void>
  stopAll: (channelId: string) => Promise<void>

  // Helpers
  clearError: (streamId: string) => void
  getChannel: (id: string) => Channel | undefined
  getStream: (channelId: string, streamId: string) => Stream | undefined
}

// ── Persistence ───────────────────────────────────────────
async function getStore() {
  return load('streamflow.json', { autoSave: true })
}

async function persist(channels: Channel[]) {
  try {
    const store = await getStore()
    await store.set('channels', channels)
  } catch (e) {
    console.error('Lỗi lưu config:', e)
  }
}

// ── Store ─────────────────────────────────────────────────
export const useStreamStore = create<StoreState>((set, get) => ({
  channels: [],
  activeChannelId: null,
  stats: {},
  errors: {},
  expandedStream: null,
  expandedTab: {},

  // ── INIT ──────────────────────────────────────────────
  init: async () => {
    try {
      const store = await getStore()
      const saved = await store.get<Channel[]>('channels')
      if (saved?.length) {
        // Reset state về idle khi mở app lại
        const reset = saved.map(ch => ({
          ...ch,
          streams: ch.streams.map(s => ({ ...s, state: 'idle' as StreamState }))
        }))
        set({ channels: reset, activeChannelId: reset[0]?.id ?? null })
      }
    } catch (e) {
      console.error('Lỗi đọc config:', e)
    }

    // Đăng ký lắng nghe events từ Rust
    setupListeners()
  },

  // ── CHANNEL ───────────────────────────────────────────
  setActiveChannel: (id) => set({ activeChannelId: id }),

  addChannel: (name) => {
    const channel = defaultChannel(name)
    const channels = [...get().channels, channel]
    set({ channels, activeChannelId: channel.id })
    persist(channels)
  },

  removeChannel: (id) => {
    // Stop tất cả streams trong kênh
    const ch = get().channels.find(c => c.id === id)
    ch?.streams.forEach(s => get().stopStream(s.id))

    const channels = get().channels.filter(c => c.id !== id)
    const activeChannelId = channels[0]?.id ?? null
    set({ channels, activeChannelId })
    persist(channels)
  },

  renameChannel: (id, name) => {
    const channels = get().channels.map(c => c.id === id ? { ...c, name } : c)
    set({ channels })
    persist(channels)
  },

  // ── STREAM CRUD ───────────────────────────────────────
  addStream: (channelId) => {
    const stream = defaultStream()
    const channels = get().channels.map(ch =>
      ch.id === channelId
        ? { ...ch, streams: [...ch.streams, stream] }
        : ch
    )
    set({ channels, expandedStream: stream.id, expandedTab: { ...get().expandedTab, [stream.id]: 'video' } })
    persist(channels)
  },

  updateStream: (channelId, stream) => {
    const channels = get().channels.map(ch =>
      ch.id === channelId
        ? { ...ch, streams: ch.streams.map(s => s.id === stream.id ? stream : s) }
        : ch
    )
    set({ channels })
    persist(channels)
  },

  removeStream: (channelId, streamId) => {
    get().stopStream(streamId)
    const channels = get().channels.map(ch =>
      ch.id === channelId
        ? { ...ch, streams: ch.streams.filter(s => s.id !== streamId) }
        : ch
    )
    set({ channels })
    persist(channels)
  },

  setExpandedStream: (id) => set({ expandedStream: id }),

  setExpandedTab: (streamId, tab) =>
    set(state => ({ expandedTab: { ...state.expandedTab, [streamId]: tab } })),

  // ── STREAM CONTROL ────────────────────────────────────
  startStream: async (channelId, streamId) => {
    const stream = get().getStream(channelId, streamId)
    if (!stream) return

    // Client-side validation
    if (!stream.key.trim()) {
      return setError(streamId, 'Chưa nhập Stream Key')
    }
    if (!stream.folder.trim()) {
      return setError(streamId, 'Chưa chọn thư mục video')
    }
    if (stream.fileCount === 0) {
      return setError(streamId, 'Thư mục chưa được quét hoặc không có file video')
    }

    // Clear lỗi cũ
    clearErr(streamId)
    // Set state tạm để UI phản hồi ngay
    updateState(channelId, streamId, 'idle')

    try {
      await invoke('start_stream', {
        args: {
          id: streamId,
          key: stream.key.trim(),
          folder: stream.folder,
          startFrom: stream.startFrom,
          codec: stream.codec,
          videoBitrate: stream.videoBitrate,
          audioBitrate: stream.audioBitrate,
        }
      })
      updateState(channelId, streamId, 'live')

      // Setup scheduler nếu không phải manual
      if (stream.schedMode !== 'manual') {
        await invoke('set_schedule', {
          streamId,
          config: {
            mode: stream.schedMode,
            onTime: stream.schedOn,
            offTime: stream.schedOff,
            durationHours: stream.schedDuration,
          }
        })
      }
    } catch (e: any) {
      updateState(channelId, streamId, 'error')
      setError(streamId, String(e))
    }
  },

  stopStream: async (streamId) => {
    try {
      await invoke('stop_stream', { id: streamId })
    } catch (_) {}

    // Update state tất cả channel chứa streamId này
    const channels = get().channels.map(ch => ({
      ...ch,
      streams: ch.streams.map(s =>
        s.id === streamId ? { ...s, state: 'idle' as StreamState } : s
      )
    }))
    set({ channels })
  },

  startAll: async (channelId) => {
    const ch = get().getChannel(channelId)
    if (!ch) return
    for (const s of ch.streams) {
      if (s.state !== 'live') await get().startStream(channelId, s.id)
    }
  },

  stopAll: async (channelId) => {
    const ch = get().getChannel(channelId)
    if (!ch) return
    for (const s of ch.streams) await get().stopStream(s.id)
  },

  clearError: (streamId) => clearErr(streamId),

  getChannel: (id) => get().channels.find(c => c.id === id),
  getStream: (channelId, streamId) =>
    get().channels.find(c => c.id === channelId)?.streams.find(s => s.id === streamId),
}))

// ── Helpers (ngoài store để tránh circular) ───────────────
function setError(streamId: string, msg: string) {
  useStreamStore.setState(state => ({
    errors: { ...state.errors, [streamId]: msg }
  }))
}

function clearErr(streamId: string) {
  useStreamStore.setState(state => {
    const errors = { ...state.errors }
    delete errors[streamId]
    return { errors }
  })
}

function updateState(channelId: string, streamId: string, newState: StreamState) {
  useStreamStore.setState(state => ({
    channels: state.channels.map(ch =>
      ch.id === channelId
        ? { ...ch, streams: ch.streams.map(s => s.id === streamId ? { ...s, state: newState } : s) }
        : ch
    )
  }))
}

// ── Tauri event listeners ─────────────────────────────────
let listenersSetup = false
async function setupListeners() {
  if (listenersSetup) return
  listenersSetup = true

  // Stats realtime từ FFmpeg stderr
  await listen<any>(/stream-stats-(.+)/.source, (event) => {
    const streamId = (event.event as string).replace('stream-stats-', '')
    useStreamStore.setState(state => ({
      stats: { ...state.stats, [streamId]: event.payload }
    }))
  })

  // Lỗi FFmpeg
  await listen<string>(/stream-error-(.+)/.source, (event) => {
    const streamId = (event.event as string).replace('stream-error-', '')
    setError(streamId, event.payload)
    // Update state → error
    useStreamStore.setState(state => ({
      channels: state.channels.map(ch => ({
        ...ch,
        streams: ch.streams.map(s =>
          s.id === streamId ? { ...s, state: 'error' } : s
        )
      }))
    }))
  })

  // FFmpeg process thoát (hết playlist, mất mạng...)
  await listen(/stream-stopped-(.+)/.source, (event) => {
    const streamId = (event.event as string).replace('stream-stopped-', '')
    useStreamStore.setState(state => ({
      channels: state.channels.map(ch => ({
        ...ch,
        streams: ch.streams.map(s =>
          s.id === streamId && s.state === 'live' ? { ...s, state: 'idle' } : s
        )
      }))
    }))
  })

  // Scheduler trigger stop
  await listen(/sched-stop-(.+)/.source, (event) => {
    const streamId = (event.event as string).replace('sched-stop-', '')
    useStreamStore.getState().stopStream(streamId)
  })

  // Scheduler trigger start
  await listen<void>(/sched-start-(.+)/.source, async (event) => {
    const streamId = (event.event as string).replace('sched-start-', '')
    const { channels } = useStreamStore.getState()
    for (const ch of channels) {
      const s = ch.streams.find(s => s.id === streamId)
      if (s) {
        await useStreamStore.getState().startStream(ch.id, streamId)
        break
      }
    }
  })
}
