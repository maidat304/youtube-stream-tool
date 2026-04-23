use std::collections::HashMap;
use std::io::{BufRead, BufReader};
use std::process::{Child, Command, Stdio};
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Emitter};

pub type StreamMap = Arc<Mutex<HashMap<String, Child>>>;

pub fn ffmpeg_path(app: &AppHandle) -> std::path::PathBuf {
    app.path()
        .resource_dir()
        .unwrap()
        .join("ffmpeg.exe")
}

pub fn start(
    app: &AppHandle,
    map: &StreamMap,
    id: &str,
    playlist: &str,
    key: &str,
    codec: &str,
    vbr: u32,
    abr: u32,
) -> Result<(), String> {
    // Kiểm tra ffmpeg tồn tại
    let ffmpeg = ffmpeg_path(app);
    if !ffmpeg.exists() {
        return Err("ffmpeg.exe không tìm thấy trong resources. Vui lòng kiểm tra cài đặt.".into());
    }

    // Nếu đang chạy rồi thì stop trước
    stop(map, id).ok();

    let rtmp = format!("rtmp://a.rtmp.youtube.com/live2/{}", key);
    let vbr_str = format!("{}k", vbr);
    let abr_str = format!("{}k", abr);

    let mut args: Vec<String> = vec![
        "-re".into(), "-f".into(), "concat".into(),
        "-safe".into(), "0".into(),
        "-i".into(), playlist.into(),
    ];

    match codec {
        "copy" => args.extend(["-c:v".into(), "copy".into()]),
        c => args.extend(["-c:v".into(), c.into(), "-b:v".into(), vbr_str.clone()]),
    }

    args.extend([
        "-c:a".into(), "aac".into(),
        "-b:a".into(), abr_str,
        "-f".into(), "flv".into(),
        rtmp,
    ]);

    let mut child = Command::new(&ffmpeg)
        .args(&args)
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| format!("Không thể khởi động FFmpeg: {}", e))?;

    // Spawn thread đọc stderr → emit event lên frontend
    let stderr = child.stderr.take().unwrap();
    let app_clone = app.clone();
    let id_clone = id.to_string();
    let map_clone = map.clone();

    std::thread::spawn(move || {
        let reader = BufReader::new(stderr);
        for line in reader.lines() {
            let Ok(line) = line else { break };

            // Parse stats từ FFmpeg stderr
            // VD: frame= 100 fps=29.9 q=-1.0 size=   1024kB time=00:00:03.33 bitrate=2519.3kbits/s speed=1x
            if line.contains("fps=") && line.contains("bitrate=") {
                let stats = parse_ffmpeg_line(&line);
                let _ = app_clone.emit(&format!("stream-stats-{}", id_clone), stats);
            }

            // Detect lỗi RTMP
            if line.contains("Connection refused")
                || line.contains("Failed to connect")
                || line.contains("Invalid data found")
                || line.contains("Error")
            {
                let _ = app_clone.emit(
                    &format!("stream-error-{}", id_clone),
                    line.trim().to_string(),
                );
                // Nếu lỗi fatal, remove khỏi map
                if line.contains("Connection refused") || line.contains("Failed to connect") {
                    map_clone.lock().unwrap().remove(&id_clone);
                    break;
                }
            }
        }
        // FFmpeg thoát → emit event
        let _ = app_clone.emit(&format!("stream-stopped-{}", id_clone), ());
        map_clone.lock().unwrap().remove(&id_clone);
    });

    map.lock().unwrap().insert(id.to_string(), child);
    Ok(())
}

pub fn stop(map: &StreamMap, id: &str) -> Result<(), String> {
    if let Some(mut child) = map.lock().unwrap().remove(id) {
        child.kill().map_err(|e| format!("Không thể dừng stream: {}", e))?;
        child.wait().ok();
    }
    Ok(())
}

pub fn is_running(map: &StreamMap, id: &str) -> bool {
    map.lock().unwrap().contains_key(id)
}

#[derive(serde::Serialize, Clone)]
pub struct FfmpegStats {
    pub fps: String,
    pub bitrate: String,
    pub time: String,
    pub size: String,
    pub speed: String,
}

fn parse_ffmpeg_line(line: &str) -> FfmpegStats {
    let get = |key: &str| -> String {
        line.split_whitespace()
            .find(|s| s.starts_with(key))
            .and_then(|s| s.split('=').nth(1))
            .unwrap_or("—")
            .trim_end_matches("kbits/s")
            .trim_end_matches("kB")
            .to_string()
    };

    FfmpegStats {
        fps: get("fps="),
        bitrate: get("bitrate="),
        time: get("time="),
        size: get("size="),
        speed: get("speed="),
    }
}
