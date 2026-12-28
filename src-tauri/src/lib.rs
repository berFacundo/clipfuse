mod ffmpeg;
mod updater;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(ffmpeg::ExportManager::default())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            ffmpeg::inspect_video,
            ffmpeg::inspect_videos,
            ffmpeg::inspect_audio,
            ffmpeg::inspect_audios,
            ffmpeg::resolve_dropped_paths,
            ffmpeg::scan_media_folder,
            ffmpeg::detect_encoder,
            ffmpeg::export_video,
            ffmpeg::cancel_export,
            updater::get_app_info,
            updater::check_for_updates,
            updater::download_and_prepare_update,
            updater::install_downloaded_update,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
