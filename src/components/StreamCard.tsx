import { useState } from 'react'
import { Stream, StreamStats } from '../types'
import { useStreamStore } from '../store/useStreamStore'
import VideoTab from './tabs/VideoTab'
import ScheduleTab from './tabs/ScheduleTab'
import CodecTab from './tabs/CodecTab'

interface Props {
  channelId: string
  stream: Stream
  stats?: StreamStats
  error?: string
}

type Tab = 'video' | 'sched' | 'codec'

export default function StreamCard({ channelId, stream, stats, error }: Props) {
  const { startStream, stopStream, updateStream, removeStream, clearError } = useStreamStore()
  const [tab, setTab] = useState<Tab>('video')
  const [expanded, setExpanded] = useState(false)
  const [saving, setSaving] = useState(false)

  const handleSave = async () => {
    setSaving(true)
    updateStream(channelId, stream)
    setTimeout(() => setSaving(false), 600)
  }

  const handleStart = () => startStream(channelId, stream.id)
  const handleStop = () => stopStream(stream.id)

  const accentColor = stream.state === 'live' ? '#E24B4A'
    : stream.state === 'error' ? '#EF9F27'
    : 'var(--color-border-tertiary)'

  const schedSummary = () => {
    if (stream.schedMode === 'clock') return `${stream.schedOn} → ${stream.schedOff}`
    if (stream.schedMode === 'duration') return `Tắt sau ${stream.schedDuration}g`
    return 'Thủ công'
  }

  return (
    <div style={{
      border: `0.5px solid ${stream.state === 'live' ? 'rgba(226,75,74,.35)' : stream.state === 'error' ? 'rgba(239,159,39,.4)' : 'var(--color-border-tertiary)'}`,
      borderRadius: 12, background: 'var(--color-background-primary)',
      overflow: 'hidden',
    }}>
      {/* TOP BAR */}
      <div style={{ display: 'flex', alignItems: 'stretch' }}>
        {/* Accent stripe */}
        <div style={{ width: 3, flexShrink: 0, background: accentColor }} />

        {/* Info */}
        <div style={{ flex: 1, padding: '10px 12px', minWidth: 0 }}>
          <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-text-primary)' }}>
            {stream.name}
          </div>
          <div style={{ fontSize: 11, color: 'var(--color-text-tertiary)', marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {stream.key
              ? <span style={{ fontFamily: 'var(--font-mono)' }}>🔑 {stream.key.slice(0, 18)}…</span>
              : <span style={{ color: '#E24B4A' }}>🔑 Chưa nhập stream key</span>}
            {' · '}
            {stream.folder
              ? <>📁 {stream.folder.split(/[\\/]/).pop()} ({stream.fileCount} file)</>
              : <span style={{ color: '#E24B4A' }}>📁 Chưa chọn folder</span>}
            {' · '}
            ⏱ {schedSummary()}
          </div>
        </div>

        {/* Badge + Actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '0 10px', flexShrink: 0 }}>
          <StateBadge state={stream.state} />
          <div style={{ display: 'flex', gap: 2 }}>
            {stream.state === 'live'
              ? <Ic label="⏹" color="#E24B4A" title="Dừng stream" onClick={handleStop} />
              : <Ic label="▶" color="#1D9E75" title="Bắt đầu" onClick={handleStart} />}
            <Ic label="⚙" title="Cài đặt" onClick={() => setExpanded(e => !e)}
              active={expanded} />
            <Ic label="✕" title="Xoá luồng" onClick={() => removeStream(channelId, stream.id)} />
          </div>
        </div>
      </div>

      {/* STATS ROW */}
      <div style={{ display: 'flex', borderTop: '0.5px solid var(--color-border-tertiary)' }}>
        {[
          { l: 'FPS', v: stream.state === 'live' ? stats?.fps ?? '…' : '—' },
          { l: 'Bitrate', v: stream.state === 'live' ? (stats?.bitrate ? stats.bitrate + 'k' : '…') : '—' },
          { l: 'Uptime', v: stream.state === 'live' ? stats?.time ?? '…' : '—' },
          { l: 'Codec', v: stream.codec },
          { l: 'Lịch', v: schedSummary() },
        ].map(({ l, v }) => (
          <div key={l} style={{ flex: 1, padding: '5px 8px', borderRight: '0.5px solid var(--color-border-tertiary)', textAlign: 'center' }}>
            <div style={{ fontSize: 9, color: 'var(--color-text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>{l}</div>
            <div style={{ fontSize: 12, fontWeight: 500, color: stream.state === 'live' ? 'var(--color-text-primary)' : 'var(--color-text-tertiary)', marginTop: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{v}</div>
          </div>
        ))}
        <div style={{ width: 1 }} /> {/* remove last border */}
      </div>

      {/* ERROR BAR */}
      {error && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8,
          padding: '7px 12px',
          background: 'rgba(226,75,74,.07)',
          borderTop: '0.5px solid rgba(226,75,74,.25)',
        }}>
          <span style={{ fontSize: 13 }}>⚠</span>
          <span style={{ flex: 1, fontSize: 12, color: '#E24B4A' }}>{error}</span>
          <button onClick={() => clearError(stream.id)} style={{
            border: 'none', background: 'none', cursor: 'pointer',
            color: '#E24B4A', fontSize: 14, padding: '0 4px'
          }}>✕</button>
        </div>
      )}

      {/* EXPAND */}
      {expanded && (
        <div style={{ borderTop: '0.5px solid var(--color-border-tertiary)' }}>
          {/* Tab bar */}
          <div style={{ display: 'flex', background: 'var(--color-background-secondary)', borderBottom: '0.5px solid var(--color-border-tertiary)' }}>
            {(['video', 'sched', 'codec'] as Tab[]).map(t => (
              <button key={t} onClick={() => setTab(t)} style={{
                padding: '7px 14px', fontSize: 12, border: 'none', cursor: 'pointer',
                background: tab === t ? 'var(--color-background-primary)' : 'none',
                color: tab === t ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
                fontWeight: tab === t ? 500 : 400,
                borderBottom: tab === t ? '2px solid var(--color-text-primary)' : '2px solid transparent',
                marginBottom: -0.5,
              }}>
                {t === 'video' ? 'Video & Folder' : t === 'sched' ? 'Hẹn giờ' : 'Codec'}
              </button>
            ))}
          </div>

          {/* Tab content */}
          <div style={{ padding: '12px 14px', background: 'var(--color-background-primary)' }}>
            {tab === 'video' && (
              <VideoTab stream={stream}
                onChange={s => updateStream(channelId, s)} />
            )}
            {tab === 'sched' && (
              <ScheduleTab stream={stream}
                onChange={s => updateStream(channelId, s)} />
            )}
            {tab === 'codec' && (
              <CodecTab stream={stream}
                onChange={s => updateStream(channelId, s)} />
            )}

            <button onClick={handleSave} style={{
              width: '100%', marginTop: 10, padding: 7,
              borderRadius: 8, border: 'none',
              background: '#E24B4A', color: '#fff',
              fontWeight: 500, fontSize: 12, cursor: 'pointer'
            }}>
              {saving ? 'Đã lưu ✓' : 'Lưu luồng'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

// ── Sub-components ────────────────────────────────────────
function StateBadge({ state }: { state: string }) {
  const cfg = {
    live: { bg: 'rgba(226,75,74,.1)', color: '#E24B4A', label: 'LIVE', pulse: true },
    idle: { bg: 'var(--color-background-secondary)', color: 'var(--color-text-tertiary)', label: 'Offline', pulse: false },
    error: { bg: 'rgba(239,159,39,.12)', color: '#c07a10', label: 'Lỗi', pulse: false },
  }[state] ?? { bg: 'var(--color-background-secondary)', color: 'var(--color-text-tertiary)', label: state, pulse: false }

  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 4,
      fontSize: 10, fontWeight: 500, padding: '2px 8px', borderRadius: 20,
      background: cfg.bg, color: cfg.color
    }}>
      {cfg.pulse && (
        <span style={{
          width: 5, height: 5, borderRadius: '50%', background: '#E24B4A',
          animation: 'pulse 1.2s infinite', display: 'inline-block'
        }} />
      )}
      {cfg.label}
    </span>
  )
}

function Ic({ label, color, title, onClick, active }: {
  label: string; color?: string; title?: string
  onClick: () => void; active?: boolean
}) {
  return (
    <button title={title} onClick={onClick} style={{
      width: 26, height: 26, border: 'none', borderRadius: 5, cursor: 'pointer',
      background: active ? 'var(--color-background-secondary)' : 'none',
      color: color ?? 'var(--color-text-secondary)', fontSize: 13,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}>
      {label}
    </button>
  )
}
