import { useState } from 'react'
import { useStreamStore } from '../store/useStreamStore'

export default function Sidebar() {
  const { channels, activeChannelId, setActiveChannel, addChannel, removeChannel, renameChannel } = useStreamStore()
  const [adding, setAdding] = useState(false)
  const [newName, setNewName] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')

  const handleAdd = () => {
    if (!newName.trim()) return
    addChannel(newName.trim())
    setNewName('')
    setAdding(false)
  }

  const startEdit = (id: string, name: string) => {
    setEditingId(id)
    setEditName(name)
  }

  const confirmEdit = (id: string) => {
    if (editName.trim()) renameChannel(id, editName.trim())
    setEditingId(null)
  }

  return (
    <div style={{
      width: 175, minWidth: 175,
      background: 'var(--color-background-primary)',
      borderRight: '0.5px solid var(--color-border-tertiary)',
      display: 'flex', flexDirection: 'column'
    }}>
      {/* Logo */}
      <div style={{ padding: '12px 14px', borderBottom: '0.5px solid var(--color-border-tertiary)', display: 'flex', alignItems: 'center', gap: 8, fontWeight: 500, fontSize: 13 }}>
        <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#E24B4A', display: 'inline-block' }} />
        StreamFlow
      </div>

      {/* Channel list */}
      <div style={{ flex: 1, overflowY: 'auto', padding: 8 }}>
        <div style={{ fontSize: 10, color: 'var(--color-text-tertiary)', padding: '0 6px', margin: '8px 0 4px', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
          Kênh
        </div>

        {channels.map(ch => {
          const liveCount = ch.streams.filter(s => s.state === 'live').length
          const isActive = ch.id === activeChannelId

          return (
            <div key={ch.id}
              onClick={() => setActiveChannel(ch.id)}
              style={{
                display: 'flex', alignItems: 'center', gap: 7,
                padding: '6px 8px', borderRadius: 8, cursor: 'pointer',
                marginBottom: 1,
                background: isActive ? 'var(--color-background-secondary)' : 'transparent',
              }}
            >
              <span style={{ fontSize: 11, opacity: 0.5 }}>📁</span>

              {editingId === ch.id ? (
                <input
                  autoFocus
                  value={editName}
                  onChange={e => setEditName(e.target.value)}
                  onBlur={() => confirmEdit(ch.id)}
                  onKeyDown={e => { if (e.key === 'Enter') confirmEdit(ch.id); if (e.key === 'Escape') setEditingId(null) }}
                  style={{ flex: 1, fontSize: 12, border: '0.5px solid var(--color-border-secondary)', borderRadius: 4, padding: '1px 4px', background: 'var(--color-background-primary)', color: 'var(--color-text-primary)' }}
                  onClick={e => e.stopPropagation()}
                />
              ) : (
                <span
                  style={{ flex: 1, fontSize: 12, color: 'var(--color-text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
                  onDoubleClick={e => { e.stopPropagation(); startEdit(ch.id, ch.name) }}
                >
                  {ch.name}
                </span>
              )}

              <span style={{ fontSize: 10, color: liveCount > 0 ? '#E24B4A' : 'var(--color-text-tertiary)', flexShrink: 0 }}>
                {liveCount > 0 ? `${liveCount}🔴` : ch.streams.length}
              </span>
            </div>
          )
        })}

        {/* Add channel form */}
        {adding ? (
          <div style={{ padding: '4px 0', display: 'flex', gap: 4 }}>
            <input
              autoFocus
              value={newName}
              onChange={e => setNewName(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') handleAdd(); if (e.key === 'Escape') setAdding(false) }}
              placeholder="Tên kênh..."
              style={{ flex: 1, fontSize: 12, padding: '4px 6px', border: '0.5px solid var(--color-border-secondary)', borderRadius: 6, background: 'var(--color-background-secondary)', color: 'var(--color-text-primary)' }}
            />
            <button onClick={handleAdd} style={{ fontSize: 12, padding: '3px 8px', border: 'none', borderRadius: 6, background: '#E24B4A', color: '#fff', cursor: 'pointer' }}>✓</button>
          </div>
        ) : (
          <button onClick={() => setAdding(true)} style={{
            width: '100%', padding: 6, marginTop: 4,
            border: '0.5px dashed var(--color-border-secondary)',
            borderRadius: 8, background: 'none', color: 'var(--color-text-secondary)',
            cursor: 'pointer', fontSize: 12, textAlign: 'center'
          }}>
            + Kênh mới
          </button>
        )}
      </div>

      {/* Version */}
      <div style={{ padding: '8px 14px', fontSize: 10, color: 'var(--color-text-tertiary)', borderTop: '0.5px solid var(--color-border-tertiary)' }}>
        StreamFlow v1.0
      </div>
    </div>
  )
}
