import { useEffect } from 'react'
import { useStreamStore } from './store/useStreamStore'
import Sidebar from './components/Sidebar'
import StreamCard from './components/StreamCard'
import './App.css'

export default function App() {
  const { init, channels, activeChannelId, stats, errors, addStream, startAll, stopAll } = useStreamStore()

  useEffect(() => { init() }, [])

  const activeChannel = channels.find(c => c.id === activeChannelId)
  const liveCount = activeChannel?.streams.filter(s => s.state === 'live').length ?? 0

  return (
    <div style={{ display: 'flex', height: '100vh', fontFamily: 'var(--font-sans)', fontSize: 13, background: 'var(--color-background-tertiary)' }}>
      <Sidebar />

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        {/* Topbar */}
        <div style={{
          background: 'var(--color-background-primary)',
          borderBottom: '0.5px solid var(--color-border-tertiary)',
          padding: '9px 16px', display: 'flex', alignItems: 'center', gap: 10
        }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--color-text-primary)' }}>
              {activeChannel?.name ?? 'Chọn kênh'}
            </div>
            <div style={{ fontSize: 11, color: 'var(--color-text-tertiary)' }}>
              {activeChannel
                ? `${liveCount}/${activeChannel.streams.length} luồng đang live`
                : 'Chưa có kênh nào'}
            </div>
          </div>

          {activeChannel && (
            <>
              <button onClick={() => stopAll(activeChannel.id)} style={btnStyle}>
                ⏹ Dừng tất cả
              </button>
              <button onClick={() => startAll(activeChannel.id)} style={{ ...btnStyle, background: '#1D9E75', color: '#fff', borderColor: '#1D9E75' }}>
                ▶ Bật tất cả
              </button>
              <button onClick={() => addStream(activeChannel.id)} style={btnStyle}>
                + Luồng mới
              </button>
            </>
          )}
        </div>

        {/* Stream list */}
        <div style={{ flex: 1, overflowY: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {!activeChannel ? (
            <EmptyState type="no-channel" />
          ) : activeChannel.streams.length === 0 ? (
            <EmptyState type="no-stream" onAdd={() => addStream(activeChannel.id)} />
          ) : (
            activeChannel.streams.map(stream => (
              <StreamCard
                key={stream.id}
                channelId={activeChannel.id}
                stream={stream}
                stats={stats[stream.id]}
                error={errors[stream.id]}
              />
            ))
          )}
        </div>
      </div>

      {/* CSS cho pulse animation */}
      <style>{`
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:.3} }
      `}</style>
    </div>
  )
}

function EmptyState({ type, onAdd }: { type: 'no-channel' | 'no-stream'; onAdd?: () => void }) {
  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--color-text-tertiary)', gap: 10 }}>
      <div style={{ fontSize: 32 }}>{type === 'no-channel' ? '📁' : '📡'}</div>
      <div style={{ fontSize: 14 }}>
        {type === 'no-channel' ? 'Tạo kênh mới để bắt đầu' : 'Kênh này chưa có luồng stream nào'}
      </div>
      {onAdd && (
        <button onClick={onAdd} style={{ ...btnStyle, marginTop: 6 }}>
          + Thêm luồng đầu tiên
        </button>
      )}
    </div>
  )
}

const btnStyle: React.CSSProperties = {
  padding: '5px 12px', fontSize: 12, cursor: 'pointer',
  border: '0.5px solid var(--color-border-secondary)',
  borderRadius: 8, background: 'var(--color-background-primary)',
  color: 'var(--color-text-primary)'
}
