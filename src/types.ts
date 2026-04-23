export type StreamState = 'idle' | 'live' | 'error'
export type SchedMode = 'clock' | 'duration' | 'manual'
export type Codec = 'copy' | 'libx264' | 'libx265'

export interface Stream {
  id: string
  name: string
  key: string
  state: StreamState
  // Video
  folder: string
  files: string[]        // danh sách file sau khi scan
  fileCount: number
  startFrom: number      // index video bắt đầu
  // Schedule
  schedMode: SchedMode
  schedOn: string        // "08:00"
  schedOff: string       // "23:00"
  schedDuration: number  // giờ
  // Codec
  codec: Codec
  videoBitrate: number
  audioBitrate: number
}

export interface Channel {
  id: string
  name: string
  streams: Stream[]
}

export interface StreamStats {
  fps: string
  bitrate: string
  time: string
  size: string
  speed: string
}

export function defaultStream(): Stream {
  return {
    id: crypto.randomUUID(),
    name: 'Luồng mới',
    key: '',
    state: 'idle',
    folder: '',
    files: [],
    fileCount: 0,
    startFrom: 0,
    schedMode: 'manual',
    schedOn: '08:00',
    schedOff: '23:00',
    schedDuration: 5,
    codec: 'copy',
    videoBitrate: 4000,
    audioBitrate: 128,
  }
}

export function defaultChannel(name: string): Channel {
  return {
    id: crypto.randomUUID(),
    name,
    streams: [],
  }
}
