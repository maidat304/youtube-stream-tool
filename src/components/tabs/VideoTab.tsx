import { useState } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { open } from '@tauri-apps/plugin-dialog'
import { Stream } from '../../types'

interface Props {
  stream: Stream
  onChange: (s: Stream) => void
}

export default function VideoTab({ stream, onChange }: Props) {
  const [scanning, setScanning] = useState(false)
  const [numbering, setNumbering] = useState(false)
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  const showMsg = (type: 'ok' | 'err', text: string) => {
    setMsg({ type, text })
    setTimeout(() => setMsg(null), 3000)
  }

  const chooseFolder = async () => {
    try {
      const selected = await open({ directory: true, multiple: false })
      if (selected && typeof selected === 'string') {
        onChange({ ...stream, folder: selected, files: [], fileCount: 0, startFrom: 0 })
      }
    } catch (e) {
      showMsg('err', 'Không thể mở hộp thoại chọn thư mục')
    }
  }

  const scanFolder = async () => {
    if (!stream.folder) return showMsg('err', 'Chưa chọn thư mục')
    setScanning(true)
    try {
      const result = await invoke<{ files: string[]; count: number }>('scan_folder', {
        folder: stream.folder,
      })
      onChange({ ...stream, files: result.files, fileCount: result.count, startFrom: 0 })
      showMsg('ok', `Tìm thấy ${result.count} file video`)
    } catch (e: any) {
      showMsg('err', String(e))
    } finally {
      setScanning(false)
    }
  }

  const autoNumber = async () => {
    if (!stream.folder) return showMsg('err', 'Chưa chọn thư mục')
    setNumbering(true)
    try {
      const result = await invoke<{ files: string[]; count: number }>('auto_number_folder', {
        folder: stream.folder,
      })
      onChange({ ...stream, files: result.files, fileCount: result.count, startFrom: 0 })
      showMsg('ok', `Đã đánh số ${result.count} file`)
    } catch (e: any) {
      showMsg('err', String(e))
    } finally {
      setNumbering(false)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {/* Stream Key */}
      <div>
        <div style={labelStyle}>Stream Key hoặc RTMP URL</div>
        <input
          style={inputStyle}
          value={stream.key}
          placeholder="xxxx-xxxx-xxxx-xxxx"
          onChange={e => onChange({ ...stream, key: e.target.value })}
        />
      </div>

      {/* Folder */}
      <div>
        <div style={labelStyle}>Folder video (chứa 1.mp4, 2.mp4...)</div>
        <div style={{ display: 'flex', gap: 6 }}>
          <input
            style={{ ...inputStyle, flex: 1, fontFamily: 'var(--font-mono)', fontSize: 11 }}
            value={stream.folder}
            placeholder="Chưa chọn thư mục..."
            readOnly
          />
          <button style={btnStyle} onClick={chooseFolder}>Chọn</button>
          <button style={btnStyle} onClick={scanFolder} disabled={scanning}>
            {scanning ? '...' : 'Quét'}
          </button>
          <button style={{ ...btnStyle, background: '#EF9F27', color: '#fff', borderColor: '#EF9F27' }}
            onClick={autoNumber} disabled={numbering}>
            {numbering ? '...' : '🔢 Đánh số'}
          </button>
        </div>
        {stream.fileCount > 0 && (
          <div style={{ fontSize: 11, color: 'var(--color-text-tertiary)', marginTop: 3 }}>
            {stream.fileCount} file video
          </div>
        )}
      </div>

      {/* Msg */}
      {msg && (
        <div style={{
          fontSize: 12, padding: '5px 10px', borderRadius: 6,
          background: msg.type === 'ok' ? 'rgba(29,158,117,.1)' : 'rgba(226,75,74,.1)',
          color: msg.type === 'ok' ? '#1D9E75' : '#E24B4A',
          border: `0.5px solid ${msg.type === 'ok' ? 'rgba(29,158,117,.3)' : 'rgba(226,75,74,.3)'}`,
        }}>
          {msg.text}
        </div>
      )}

      {/* Video start selector */}
      {stream.files.length > 0 && (
        <div>
          <div style={labelStyle}>Bắt đầu stream lặp từ video</div>
          <div style={{
            border: '0.5px solid var(--color-border-secondary)',
            borderRadius: 8, overflow: 'hidden', maxHeight: 180, overflowY: 'auto'
          }}>
            {stream.files.map((f, i) => (
              <div
                key={i}
                onClick={() => onChange({ ...stream, startFrom: i })}
                style={{
                  display: 'flex', alignItems: 'center', gap: 8,
                  padding: '6px 10px', cursor: 'pointer',
                  borderBottom: '0.5px solid var(--color-border-tertiary)',
                  background: i === stream.startFrom ? 'rgba(226,75,74,.06)' : 'transparent',
                  borderLeft: i === stream.startFrom ? '2px solid #E24B4A' : '2px solid transparent',
                }}
              >
                <span style={{ fontSize: 10, color: 'var(--color-text-tertiary)', fontFamily: 'var(--font-mono)', width: 22, textAlign: 'right', flexShrink: 0 }}>
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span style={{ flex: 1, fontSize: 12, color: 'var(--color-text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {f}
                </span>
                {i === stream.startFrom && (
                  <span style={{ fontSize: 10, color: '#E24B4A', flexShrink: 0 }}>▶ Bắt đầu</span>
                )}
              </div>
            ))}
          </div>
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
  color: 'var(--color-text-primary)', fontSize: 12,
}
const btnStyle: React.CSSProperties = {
  padding: '5px 10px', fontSize: 11, cursor: 'pointer',
  border: '0.5px solid var(--color-border-secondary)',
  borderRadius: 8, background: 'var(--color-background-primary)',
  color: 'var(--color-text-primary)', whiteSpace: 'nowrap',
}
