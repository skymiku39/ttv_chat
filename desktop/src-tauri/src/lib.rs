use std::net::TcpStream;
use std::path::PathBuf;
use std::process::{Child, Command};
use std::sync::Mutex;
use std::time::Duration;
use tauri::{Manager, RunEvent};

struct BackendProcess(Mutex<Option<Child>>);

fn project_root() -> PathBuf {
    std::env::current_dir()
        .ok()
        .and_then(|cwd| {
            if cwd.file_name().is_some_and(|name| name == "desktop") {
                cwd.parent().map(|parent| parent.to_path_buf())
            } else {
                Some(cwd)
            }
        })
        .unwrap_or_else(|| PathBuf::from(".."))
}

fn is_server_running() -> bool {
    TcpStream::connect_timeout(
        &"127.0.0.1:8766".parse().expect("valid socket address"),
        Duration::from_millis(300),
    )
    .is_ok()
}

fn spawn_backend() -> Option<Child> {
    if std::env::var("TTVCHAT_LENS_SERVER_MANAGED").is_ok() {
        return None;
    }
    if is_server_running() {
        return None;
    }

    let root = project_root();
    Command::new("uv")
        .args(["run", "ttvchat-lens-server", "--host", "127.0.0.1", "--port", "8766"])
        .current_dir(root)
        .spawn()
        .ok()
}

fn stop_backend(process: &BackendProcess) {
    if let Ok(mut guard) = process.0.lock() {
        if let Some(mut child) = guard.take() {
            let _ = child.kill();
            let _ = child.wait();
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let backend = BackendProcess(Mutex::new(spawn_backend()));

    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .manage(backend)
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app_handle, event| {
            if let RunEvent::Exit = event {
                if let Some(state) = app_handle.try_state::<BackendProcess>() {
                    stop_backend(state.inner());
                }
            }
        });
}
