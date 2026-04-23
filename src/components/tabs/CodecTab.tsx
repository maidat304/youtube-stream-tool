import { Stream, Codec } from '../../types';

interface Props {
  stream: Stream;
  onChange: (s: Stream) => void;
}

const BITRATE_OPTIONS = [
  { label: "1500k (360p)", value: 1500 },
  { label: "2500k (720p)", value: 2500 },
  { label: "4000k (1080p)", value: 4000 },
  { label: "6000k (1080p 60fps)", value: 6000 },
];

export default function CodecTab({ stream, onChange }: Props) {
  const set = (patch: Partial<Stream>) => onChange({ ...stream, ...patch });

  const buildCmd = () => {
    const cv =
      stream.codec === "copy"
        ? "-c:v copy"
        : `-c:v ${stream.codec} -b:v ${stream.videoBitrate}k`;
    return `ffmpeg -re -f concat -safe 0 -i playlist.txt ${cv} -c:a aac -b:a ${stream.audioBitrate}k -f flv rtmp://a.rtmp.youtube.com/live2/${stream.key || "STREAM_KEY"}`;
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={rowStyle}>
        {/* Encoder */}
        <div style={{ flex: 1 }}>
          <div style={labelStyle}>Encoder</div>
          <select
            style={selectStyle}
            value={stream.codec}
            onChange={(e) => set({ codec: e.target.value as Codec })}
          >
            <option value="copy">Copy (không encode - khuyến nghị)</option>
            <option value="libx264">libx264 — H.264</option>
            <option value="libx265">libx265 — H.265</option>
          </select>
        </div>

        {/* Bitrate */}
        <div style={{ flex: 1 }}>
          <div style={labelStyle}>Bitrate</div>
          <select
            style={selectStyle}
            value={stream.videoBitrate}
            disabled={stream.codec === "copy"}
            onChange={(e) => set({ videoBitrate: Number(e.target.value) })}
          >
            {BITRATE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Audio bitrate */}
      <div>
        <div style={labelStyle}>Audio bitrate (kbps)</div>
        <select
          style={{ ...selectStyle, width: 160 }}
          value={stream.audioBitrate}
          onChange={(e) => set({ audioBitrate: Number(e.target.value) })}
        >
          <option value={64}>64k</option>
          <option value={128}>128k (khuyến nghị)</option>
          <option value={192}>192k</option>
          <option value={320}>320k</option>
        </select>
      </div>

      {stream.codec !== "copy" && (
        <div
          style={{
            fontSize: 12,
            padding: "6px 10px",
            borderRadius: 8,
            background: "rgba(239,159,39,.1)",
            color: "#c07a10",
            border: "0.5px solid rgba(239,159,39,.3)",
          }}
        >
          ⚠ Encode sẽ tốn CPU. Nên dùng <strong>Copy</strong> nếu video đã đúng
          định dạng.
        </div>
      )}

      {/* FFmpeg preview */}
      <div>
        <div style={labelStyle}>FFmpeg command preview</div>
        <div
          style={{
            fontFamily: "var(--font-mono)",
            fontSize: 10,
            color: "var(--color-text-secondary)",
            background: "var(--color-background-secondary)",
            borderRadius: 8,
            padding: "8px 10px",
            lineHeight: 1.6,
            wordBreak: "break-all",
          }}
        >
          {buildCmd()}
        </div>
      </div>
    </div>
  );
}

const labelStyle: React.CSSProperties = {
  fontSize: 10,
  color: "var(--color-text-tertiary)",
  textTransform: "uppercase",
  letterSpacing: "0.04em",
  marginBottom: 4,
};
const selectStyle: React.CSSProperties = {
  width: "100%",
  padding: "6px 9px",
  border: "0.5px solid var(--color-border-secondary)",
  borderRadius: 8,
  background: "var(--color-background-secondary)",
  color: "var(--color-text-primary)",
  fontSize: 12,
};
const rowStyle: React.CSSProperties = { display: "flex", gap: 10 };
