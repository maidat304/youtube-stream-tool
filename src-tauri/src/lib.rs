mod stream;

use stream::manager::{self, StreamMap};
use stream::playlist;
use stream::scheduler::{self, SchedConfig, SchedulerMap};

use std::collections::HashMap;
use std::sync::{Arc, Mutex};
use serde::{Deserialize, Serialize};
use tauri::AppHandle;

// ── AppState ──────────────────────────────────────────────
pub struct AppState {
    pub stream_map: StreamMap,
    pub scheduler_map: SchedulerMap,
}

// ── DTOs ─────────────────────────────────────────────────
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ScanResult {
    files: Vec<String>,
    count: usize,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct StartStreamArgs {
    id: String,
    key: String,
    folder: String,
    start_from: usize,
    codec: String,
    video_bitrate: u32,
    audio_bitrate: u32,
}

// ── COMMANDS ─────────────────────────────────────────────

#[tauri::command]
async fn start_stream(
    app: AppHandle,
    state: tauri::State<'_, AppState>,
    args: StartStreamArgs,
) -> Result<(), String> {
    // Validate
    if args.key.trim().is_empty() {
        return Err("Stream Key không được để trống".into());
    }
    if args.folder.trim().is_empty() {
        return Err("Chưa chọn thư mục video".into());
    }

    // Generate playlist
    let playlist_path = playlist::generate(&args.folder, args.start_from)?;

    // Start FFmpeg
    manager::start(
        &app,
        &state.stream_map,
        &args.id,
        &playlist_path,
        &args.key,
        &args.codec,
        args.video_bitrate,
        args.audio_bitrate,
    )
}

#[tauri::command]
async fn stop_stream(
    state: tauri::State<'_, AppState>,
    id: String,
) -> Result<(), String> {
    // Stop scheduler nếu có
    scheduler::stop_scheduler(&state.scheduler_map, &id);
    manager::stop(&state.stream_map, &id)
}

#[tauri::command]
async fn is_stream_running(
    state: tauri::State<'_, AppState>,
    id: String,
) -> Result<bool, String> {
    Ok(manager::is_running(&state.stream_map, &id))
}

#[tauri::command]
async fn scan_folder(folder: String) -> Result<ScanResult, String> {
    if !std::path::Path::new(&folder).exists() {
        return Err(format!("Thư mục không tồn tại: {}", folder));
    }

    let mut files: Vec<String> = std::fs::read_dir(&folder)
        .map_err(|e| format!("Không thể đọc thư mục: {}", e))?
        .filter_map(|e| e.ok())
        .map(|e| e.file_name().to_string_lossy().to_string())
        .filter(|n| {
            let l = n.to_lowercase();
            l.ends_with(".mp4") || l.ends_with(".mkv") || l.ends_with(".avi")
                || l.ends_with(".mov") || l.ends_with(".flv")
        })
        .collect();

    files.sort_by(|a, b| natural_sort(a, b));
    let count = files.len();

    if count == 0 {
        return Err("Thư mục không chứa file video nào".into());
    }

    Ok(ScanResult { files, count })
}

#[tauri::command]
async fn auto_number_folder(folder: String) -> Result<ScanResult, String> {
    let mut entries: Vec<_> = std::fs::read_dir(&folder)
        .map_err(|e| format!("Không thể đọc thư mục: {}", e))?
        .filter_map(|e| e.ok())
        .filter(|e| {
            let name = e.file_name().to_string_lossy().to_lowercase();
            name.ends_with(".mp4") || name.ends_with(".mkv") || name.ends_with(".avi")
                || name.ends_with(".mov") || name.ends_with(".flv")
        })
        .collect();

    entries.sort_by(|a, b| {
        natural_sort(
            &a.file_name().to_string_lossy(),
            &b.file_name().to_string_lossy(),
        )
    });

    let mut renamed_files = Vec::new();

    for (i, entry) in entries.iter().enumerate() {
        let old_path = entry.path();
        let old_name = old_path.file_name().unwrap().to_string_lossy().to_string();
        let ext = old_path.extension().unwrap_or_default().to_string_lossy().to_string();

        // Bỏ prefix số cũ: "01_name.mp4" → "name.mp4"
        let bare = old_name
            .trim_start_matches(|c: char| c.is_ascii_digit())
            .trim_start_matches(['_', '.', '-', ' '])
            .to_string();

        let new_name = format!("{:02}_{}", i + 1, bare);
        let new_path = old_path.parent().unwrap().join(&new_name);

        if old_path != new_path {
            std::fs::rename(&old_path, &new_path)
                .map_err(|e| format!("Không thể đổi tên '{}': {}", old_name, e))?;
        }
        renamed_files.push(new_name);
    }

    let count = renamed_files.len();
    Ok(ScanResult { files: renamed_files, count })
}

#[tauri::command]
async fn set_schedule(
    app: AppHandle,
    state: tauri::State<'_, AppState>,
    stream_id: String,
    config: SchedConfig,
) -> Result<(), String> {
    scheduler::start_scheduler(app, &state.scheduler_map, stream_id, config);
    Ok(())
}

#[tauri::command]
async fn stop_schedule(
    state: tauri::State<'_, AppState>,
    stream_id: String,
) -> Result<(), String> {
    scheduler::stop_scheduler(&state.scheduler_map, &stream_id);
    Ok(())
}

// ── ENTRY ─────────────────────────────────────────────────

fn natural_sort(a: &str, b: &str) -> std::cmp::Ordering {
    fn leading_num(s: &str) -> Option<u64> {
        s.chars().take_while(|c| c.is_ascii_digit()).collect::<String>().parse().ok()
    }
    match (leading_num(a), leading_num(b)) {
        (Some(na), Some(nb)) => na.cmp(&nb).then(a.cmp(b)),
        _ => a.cmp(b),
    }
}

pub fn run() {
    let state = AppState {
        stream_map: Arc::new(Mutex::new(HashMap::new())),
        scheduler_map: Arc::new(Mutex::new(HashMap::new())),
    };

    tauri::Builder::default()
        .manage(state)
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_store::Builder::default().build())
        .invoke_handler(tauri::generate_handler![
            start_stream,
            stop_stream,
            is_stream_running,
            scan_folder,
            auto_number_folder,
            set_schedule,
            stop_schedule,
        ])
        .run(tauri::generate_context!())
        .expect("error running app");
}
