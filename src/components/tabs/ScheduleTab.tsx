import { Stream, SchedMode } from '../../types'

interface Props {
  stream: Stream
  onChange: (s: Stream) => void
}

export default function ScheduleTab({ stream, onChange }: Props) {
  const set = (patch: Partial<Stream>) => onChange({ ...stream, ...patch })

  const durationInfo = () => {
    const h = stream.schedDuration
    return `Tự động dừng sau ${h} giờ kể từ khi bắt đầu`
  }

  const clockInfo = () => {
    const [h1, m1] = stream.schedOn.split(':').map(Number)
    const [h2, m2] = stream.schedOff.split(':').map(Number)
    let diff = (h2 * 60 + m2) - (h1 * 60 + m1)
    if (diff < 0) diff += 1440
    return `Mỗi ngày stream ${Math.floor(diff / 60)} giờ ${diff % 60 ? diff % 60 + ' phút' : ''}`
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {/* Mode selector */}
      <div>
        <div style={labelStyle}>Chế độ hẹn giờ</div>
        <div style={segStyle}>
          {(['manual', 'clock', 'duration'] as SchedMode[]).map(m => (
            <button
              key={m}
              style={{
                ...segBtnStyle,
                ...(stream.schedMode === m ? segBtnOnStyle : {})
              }}
              onClick={() => set({ schedMode: m })}
            >
              {m === 'manual' ? 'Thủ công' : m === 'clock' ? 'Giờ cụ thể' : 'Giới hạn giờ'}
            </button>
          ))}
        </div>
      </div>

      {/* Clock mode */}
      {stream.schedMode === 'clock' && (
        <>
          <div style={rowStyle}>
            <div style={{ flex: 1 }}>
              <div style={labelStyle}>Bật lúc</div>
              <input style={inputStyle} type="time" value={stream.schedOn}
                onChange={e => set({ schedOn: e.target.value })} />
            </div>
            <div style={{ flex: 1 }}>
              <div style={labelStyle}>Tắt lúc</div>
              <input style={inputStyle} type="time" value={stream.schedOff}
                onChange={e => set({ schedOff: e.target.value })} />
            </div>
          </div>
          <div style={infoStyle}>{clockInfo()}</div>
        </>
      )}

      {/* Duration mode */}
      {stream.schedMode === 'duration' && (
        <>
          <div>
            <div style={labelStyle}>Giới hạn (giờ)</div>
            <input
              style={{ ...inputStyle, width: 120 }}
              type="number" min={1} max={24}
              value={stream.schedDuration}
              onChange={e => set({ schedDuration: Number(e.target.value) })}
            />
          </div>
          <div style={infoStyle}>{durationInfo()}</div>
        </>
      )}

      {/* Manual mode */}
      {stream.schedMode === 'manual' && (
        <div style={infoStyle}>
          Bật / tắt thủ công bằng nút <strong>▶</strong> và <strong>⏹</strong> trên card.
        </div>
      )}
    </div>
  )
}

const labelStyle: React.CSSProperties = {
  fontSize: 10, color: 'var(--color-text-tertiary)',
  textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 4
}
const inputStyle: React.CSSProperties = {
  width: '100%', padding: '6px 9px',
  border: '0.5px solid var(--color-border-secondary)',
  borderRadius: 8, background: 'var(--color-background-secondary)',
  color: 'var(--color-text-primary)', fontSize: 13,
  fontFamily: 'var(--font-mono)',
}
const rowStyle: React.CSSProperties = { display: 'flex', gap: 10 }
const segStyle: React.CSSProperties = {
  display: 'flex', border: '0.5px solid var(--color-border-secondary)', borderRadius: 8, overflow: 'hidden'
}
const segBtnStyle: React.CSSProperties = {
  flex: 1, padding: '5px 4px', border: 'none', background: 'none',
  cursor: 'pointer', fontSize: 12, color: 'var(--color-text-secondary)'
}
const segBtnOnStyle: React.CSSProperties = {
  background: 'var(--color-background-secondary)',
  color: 'var(--color-text-primary)', fontWeight: 500
}
const infoStyle: React.CSSProperties = {
  fontSize: 12, color: 'var(--color-text-secondary)',
  background: 'var(--color-background-secondary)',
  borderRadius: 8, padding: '6px 10px'
}
