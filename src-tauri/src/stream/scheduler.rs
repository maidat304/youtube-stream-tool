use std::collections::HashMap;
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Emitter};

#[derive(serde::Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub enum SchedMode {
    Clock,      // bật/tắt theo giờ cụ thể hàng ngày
    Duration,   // tắt sau N giờ
    Manual,     // không tự động
}

#[derive(serde::Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct SchedConfig {
    pub mode: SchedMode,
    pub on_time: Option<String>,   // "08:00"
    pub off_time: Option<String>,  // "23:00"
    pub duration_hours: Option<f64>,
}

// Map streamId → abort handle
pub type SchedulerMap = Arc<Mutex<HashMap<String, tokio::task::AbortHandle>>>;

pub fn start_scheduler(
    app: AppHandle,
    scheduler_map: &SchedulerMap,
    stream_id: String,
    config: SchedConfig,
) {
    // Cancel scheduler cũ nếu có
    stop_scheduler(scheduler_map, &stream_id);

    let handle = tokio::spawn(async move {
        run_scheduler(app, stream_id, config).await;
    });

    scheduler_map.lock().unwrap().insert(
        stream_id.clone(),
        handle.abort_handle(),
    );
}

pub fn stop_scheduler(scheduler_map: &SchedulerMap, stream_id: &str) {
    if let Some(handle) = scheduler_map.lock().unwrap().remove(stream_id) {
        handle.abort();
    }
}

async fn run_scheduler(app: AppHandle, stream_id: String, config: SchedConfig) {
    match config.mode {
        SchedMode::Manual => {}

        SchedMode::Duration => {
            let hours = config.duration_hours.unwrap_or(1.0);
            let secs = (hours * 3600.0) as u64;
            tokio::time::sleep(tokio::time::Duration::from_secs(secs)).await;
            let _ = app.emit(&format!("sched-stop-{}", stream_id), ());
        }

        SchedMode::Clock => {
            loop {
                let now = chrono::Local::now();

                if let (Some(off_str), Some(on_str)) = (&config.off_time, &config.on_time) {
                    // Parse giờ tắt
                    if let Some(off_secs) = time_str_to_secs_of_day(off_str) {
                        let now_secs = now.hour() * 3600 + now.minute() * 60 + now.second();

                        if now_secs >= off_secs {
                            // Đã qua giờ tắt hôm nay → emit stop
                            let _ = app.emit(&format!("sched-stop-{}", stream_id), ());
                            // Tính giờ bật ngày mai
                            if let Some(on_secs) = time_str_to_secs_of_day(on_str) {
                                let secs_until_on = 86400 - now_secs + on_secs;
                                tokio::time::sleep(tokio::time::Duration::from_secs(secs_until_on as u64)).await;
                                let _ = app.emit(&format!("sched-start-{}", stream_id), ());
                            }
                        } else {
                            // Chờ đến giờ tắt
                            let wait = off_secs - now_secs;
                            tokio::time::sleep(tokio::time::Duration::from_secs(wait as u64)).await;
                            let _ = app.emit(&format!("sched-stop-{}", stream_id), ());
                        }
                    }
                }

                // Check mỗi 30 giây
                tokio::time::sleep(tokio::time::Duration::from_secs(30)).await;
            }
        }
    }
}

fn time_str_to_secs_of_day(s: &str) -> Option<u32> {
    let parts: Vec<&str> = s.split(':').collect();
    if parts.len() < 2 { return None; }
    let h: u32 = parts[0].parse().ok()?;
    let m: u32 = parts[1].parse().ok()?;
    Some(h * 3600 + m * 60)
}

use chrono::Timelike;
