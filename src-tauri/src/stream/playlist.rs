use std::fs;
use std::path::Path;

pub fn generate(folder: &str, start_from: usize) -> Result<String, String> {
    if !Path::new(folder).exists() {
        return Err(format!("Thư mục không tồn tại: {}", folder));
    }

    let mut files: Vec<_> = fs::read_dir(folder)
        .map_err(|e| format!("Không thể đọc thư mục: {}", e))?
        .filter_map(|e| e.ok())
        .filter(|e| {
            let name = e.file_name().to_string_lossy().to_lowercase();
            name.ends_with(".mp4") || name.ends_with(".mkv") || name.ends_with(".avi")
                || name.ends_with(".mov") || name.ends_with(".flv")
        })
        .collect();

    if files.is_empty() {
        return Err("Thư mục không chứa file video nào (.mp4, .mkv, .avi, .mov, .flv)".into());
    }

    // Sort theo tên file (numeric-aware)
    files.sort_by(|a, b| {
        natural_sort(&a.file_name().to_string_lossy(), &b.file_name().to_string_lossy())
    });

    // Xoay playlist bắt đầu từ start_from
    let start = start_from.min(files.len() - 1);
    files.rotate_left(start);

    // Build nội dung concat file — escape single quotes trong path
    let content = files
        .iter()
        .map(|f| {
            let path = f.path().display().to_string().replace('\'', "'\\''");
            format!("file '{}'", path)
        })
        .collect::<Vec<_>>()
        .join("\n");

    // Ghi ra temp dir với unique name
    let tmp_path = std::env::temp_dir().join(format!(
        "streamflow_playlist_{}.txt",
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_millis()
    ));

    fs::write(&tmp_path, content)
        .map_err(|e| format!("Không thể tạo playlist file: {}", e))?;

    Ok(tmp_path.to_string_lossy().to_string())
}

/// Sort theo số tự nhiên: "2_abc" < "10_abc"
fn natural_sort(a: &str, b: &str) -> std::cmp::Ordering {
    let num_a = leading_number(a);
    let num_b = leading_number(b);
    match (num_a, num_b) {
        (Some(na), Some(nb)) => na.cmp(&nb).then(a.cmp(b)),
        _ => a.cmp(b),
    }
}

fn leading_number(s: &str) -> Option<u64> {
    s.chars()
        .take_while(|c| c.is_ascii_digit())
        .collect::<String>()
        .parse()
        .ok()
}
