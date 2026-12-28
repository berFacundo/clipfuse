//! Lightweight GitHub Releases updater and app build info for ClipFuse.
//!
//! Uses GitHub Releases API (`berFacundo/clipfuse`) with structured status/error codes
//! so the frontend can translate every state cleanly into any supported language.

use std::path::{Path, PathBuf};
use std::time::{Duration, Instant};

use futures_util::StreamExt;
use serde::{Deserialize, Serialize};
use tauri::Emitter;
use tokio::io::AsyncWriteExt;

const GITHUB_RELEASES_LATEST_URL: &str =
    "https://api.github.com/repos/berFacundo/clipfuse/releases/latest";
const APP_NAME: &str = "ClipFuse";
const CURRENT_VERSION: &str = env!("CARGO_PKG_VERSION");

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppBuildInfo {
    pub name: String,
    pub version: String,
    pub os: String,
    pub arch: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum UpdateStatus {
    UpToDate,
    UpdateAvailable,
    NoReleases,
    Offline,
    RateLimited,
    Error,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateCheckResult {
    pub status: UpdateStatus,
    pub current_version: String,
    pub latest_version: Option<String>,
    pub release_name: Option<String>,
    pub release_url: Option<String>,
    pub release_notes: Option<String>,
    pub asset_name: Option<String>,
    pub asset_url: Option<String>,
    pub asset_size: Option<u64>,
    pub downloaded_path: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateDownloadProgress {
    pub downloaded_bytes: u64,
    pub total_bytes: Option<u64>,
    pub percent: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DownloadedUpdate {
    pub file_path: String,
    pub file_name: String,
}

#[derive(Debug, Deserialize)]
struct GithubRelease {
    tag_name: String,
    name: Option<String>,
    html_url: String,
    body: Option<String>,
    #[serde(default)]
    assets: Vec<GithubAsset>,
}

#[derive(Debug, Clone, Deserialize)]
struct GithubAsset {
    name: String,
    browser_download_url: String,
    size: u64,
}

#[derive(Debug, Clone, PartialEq, Eq)]
struct SemVer {
    major: u64,
    minor: u64,
    patch: u64,
    pre: Option<String>,
}

fn parse_semver(raw: &str) -> Option<SemVer> {
    let trimmed = raw.trim().trim_start_matches(['v', 'V']);
    let without_build = trimmed.split('+').next()?;
    let (core, pre) = match without_build.split_once('-') {
        Some((c, p)) => (c, Some(p.to_string())),
        None => (without_build, None),
    };
    let mut parts = core.split('.');
    let major = parts.next()?.parse::<u64>().ok()?;
    let minor = parts.next().unwrap_or("0").parse::<u64>().ok()?;
    let patch = parts.next().unwrap_or("0").parse::<u64>().ok()?;
    Some(SemVer {
        major,
        minor,
        patch,
        pre,
    })
}

pub fn is_newer_version(current: &str, latest: &str) -> bool {
    let (Some(cur), Some(lat)) = (parse_semver(current), parse_semver(latest)) else {
        return false;
    };

    match (lat.major, lat.minor, lat.patch).cmp(&(cur.major, cur.minor, cur.patch)) {
        std::cmp::Ordering::Greater => true,
        std::cmp::Ordering::Less => false,
        std::cmp::Ordering::Equal => match (&cur.pre, &lat.pre) {
            (Some(_), None) => true,
            (None, Some(_)) => false,
            (Some(a), Some(b)) => b > a,
            (None, None) => false,
        },
    }
}

fn select_windows_installer_asset(assets: &[GithubAsset]) -> Option<&GithubAsset> {
    if let Some(nsis) = assets
        .iter()
        .find(|a| a.name.to_ascii_lowercase().ends_with("-setup.exe"))
    {
        return Some(nsis);
    }
    if let Some(msi) = assets
        .iter()
        .find(|a| a.name.to_ascii_lowercase().ends_with(".msi"))
    {
        return Some(msi);
    }
    assets
        .iter()
        .find(|a| a.name.to_ascii_lowercase().ends_with(".exe"))
}

fn sanitize_asset_name(name: &str) -> Option<String> {
    let file_name = Path::new(name).file_name()?.to_str()?.trim();
    if file_name.is_empty()
        || file_name.contains("..")
        || file_name.contains('/')
        || file_name.contains('\\')
    {
        return None;
    }
    Some(file_name.to_string())
}

fn is_allowed_download_url(url: &str) -> bool {
    url.starts_with("https://github.com/berFacundo/clipfuse/")
        || url.starts_with("https://objects.githubusercontent.com/")
        || url.starts_with("https://release-assets.githubusercontent.com/")
}

fn updates_dir() -> Result<PathBuf, String> {
    let dir = std::env::temp_dir().join("clipfuse_updates");
    std::fs::create_dir_all(&dir).map_err(|_| "ERR_UPDATE_DIR_FAILED".to_string())?;
    Ok(dir)
}

fn http_client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .user_agent(format!("{APP_NAME}/{CURRENT_VERSION}"))
        .connect_timeout(Duration::from_secs(10))
        .build()
        .map_err(|_| "ERR_UPDATE_CLIENT_FAILED".to_string())
}

fn empty_check_result(status: UpdateStatus) -> UpdateCheckResult {
    UpdateCheckResult {
        status,
        current_version: CURRENT_VERSION.to_string(),
        latest_version: None,
        release_name: None,
        release_url: None,
        release_notes: None,
        asset_name: None,
        asset_url: None,
        asset_size: None,
        downloaded_path: None,
    }
}

#[tauri::command]
pub fn get_app_info() -> AppBuildInfo {
    let os = match std::env::consts::OS {
        "windows" => "Windows",
        "macos" => "macOS",
        "linux" => "Linux",
        other => other,
    };
    AppBuildInfo {
        name: APP_NAME.to_string(),
        version: CURRENT_VERSION.to_string(),
        os: os.to_string(),
        arch: std::env::consts::ARCH.to_string(),
    }
}

#[tauri::command]
pub async fn check_for_updates() -> Result<UpdateCheckResult, String> {
    let client = http_client()?;
    let response = match client
        .get(GITHUB_RELEASES_LATEST_URL)
        .header("Accept", "application/vnd.github+json")
        .timeout(Duration::from_secs(12))
        .send()
        .await
    {
        Ok(resp) => resp,
        Err(err) => {
            #[cfg(debug_assertions)]
            eprintln!("[clipfuse] update check request failed: {err}");
            let _ = err;
            return Ok(empty_check_result(UpdateStatus::Offline));
        }
    };

    let code = response.status().as_u16();
    if code == 404 {
        return Ok(empty_check_result(UpdateStatus::NoReleases));
    }
    if code == 403 || code == 429 {
        return Ok(empty_check_result(UpdateStatus::RateLimited));
    }
    if !response.status().is_success() {
        return Ok(empty_check_result(UpdateStatus::Error));
    }

    let release = match response.json::<GithubRelease>().await {
        Ok(rel) => rel,
        Err(_) => return Ok(empty_check_result(UpdateStatus::Error)),
    };

    let latest_clean = release
        .tag_name
        .trim()
        .trim_start_matches(['v', 'V'])
        .to_string();

    let asset = select_windows_installer_asset(&release.assets);
    let has_update = is_newer_version(CURRENT_VERSION, &latest_clean);

    let downloaded_path = asset.and_then(|a| {
        let safe_name = sanitize_asset_name(&a.name)?;
        let candidate = updates_dir().ok()?.join(safe_name);
        let meta = std::fs::metadata(&candidate).ok()?;
        if meta.is_file() && meta.len() > 0 && (a.size == 0 || meta.len() == a.size) {
            Some(candidate.to_string_lossy().to_string())
        } else {
            None
        }
    });

    Ok(UpdateCheckResult {
        status: if has_update {
            UpdateStatus::UpdateAvailable
        } else {
            UpdateStatus::UpToDate
        },
        current_version: CURRENT_VERSION.to_string(),
        latest_version: Some(latest_clean),
        release_name: release.name.filter(|s| !s.trim().is_empty()),
        release_url: Some(release.html_url),
        release_notes: release.body.filter(|s| !s.trim().is_empty()),
        asset_name: asset.map(|a| a.name.clone()),
        asset_url: asset.map(|a| a.browser_download_url.clone()),
        asset_size: asset.map(|a| a.size),
        downloaded_path,
    })
}

#[tauri::command]
pub async fn download_and_prepare_update(
    app: tauri::AppHandle,
    asset_url: String,
    asset_name: String,
    emit_progress: bool,
) -> Result<DownloadedUpdate, String> {
    if !is_allowed_download_url(&asset_url) {
        return Err("ERR_UPDATE_INVALID_URL".to_string());
    }
    let safe_name =
        sanitize_asset_name(&asset_name).ok_or_else(|| "ERR_UPDATE_INVALID_FILE".to_string())?;
    let dir = updates_dir()?;
    let final_path = dir.join(&safe_name);
    let part_path = dir.join(format!("{safe_name}.part"));

    let client = http_client()?;
    let response = client
        .get(&asset_url)
        .timeout(Duration::from_secs(600))
        .send()
        .await
        .map_err(|_| "ERR_UPDATE_DOWNLOAD_FAILED".to_string())?;

    if !response.status().is_success() {
        return Err("ERR_UPDATE_DOWNLOAD_FAILED".to_string());
    }

    let total_bytes = response.content_length();
    let mut file = tokio::fs::File::create(&part_path)
        .await
        .map_err(|_| "ERR_UPDATE_DOWNLOAD_FAILED".to_string())?;

    let mut stream = response.bytes_stream();
    let mut downloaded: u64 = 0;
    let mut last_emit = Instant::now() - Duration::from_millis(200);

    while let Some(chunk_res) = stream.next().await {
        let chunk = match chunk_res {
            Ok(bytes) => bytes,
            Err(_) => {
                let _ = tokio::fs::remove_file(&part_path).await;
                return Err("ERR_UPDATE_DOWNLOAD_FAILED".to_string());
            }
        };

        if file.write_all(&chunk).await.is_err() {
            let _ = tokio::fs::remove_file(&part_path).await;
            return Err("ERR_UPDATE_DOWNLOAD_FAILED".to_string());
        }

        downloaded = downloaded.saturating_add(chunk.len() as u64);
        if emit_progress && last_emit.elapsed() >= Duration::from_millis(120) {
            let percent = total_bytes
                .filter(|&t| t > 0)
                .map(|t| ((downloaded as f64 / t as f64) * 100.0).min(99.5));
            let _ = app.emit(
                "update-download-progress",
                UpdateDownloadProgress {
                    downloaded_bytes: downloaded,
                    total_bytes,
                    percent,
                },
            );
            last_emit = Instant::now();
        }
    }

    if file.flush().await.is_err() {
        let _ = tokio::fs::remove_file(&part_path).await;
        return Err("ERR_UPDATE_DOWNLOAD_FAILED".to_string());
    }
    drop(file);

    if final_path.exists() {
        let _ = std::fs::remove_file(&final_path);
    }
    std::fs::rename(&part_path, &final_path).map_err(|_| {
        let _ = std::fs::remove_file(&part_path);
        "ERR_UPDATE_DOWNLOAD_FAILED".to_string()
    })?;

    if emit_progress {
        let _ = app.emit(
            "update-download-progress",
            UpdateDownloadProgress {
                downloaded_bytes: downloaded,
                total_bytes: total_bytes.or(Some(downloaded)),
                percent: Some(100.0),
            },
        );
    }

    Ok(DownloadedUpdate {
        file_path: final_path.to_string_lossy().to_string(),
        file_name: safe_name,
    })
}

#[tauri::command]
pub fn install_downloaded_update(file_path: String) -> Result<(), String> {
    let dir = updates_dir()?;
    let canonical_dir =
        std::fs::canonicalize(&dir).map_err(|_| "ERR_UPDATE_INSTALL_FAILED".to_string())?;
    let candidate = std::fs::canonicalize(Path::new(&file_path))
        .map_err(|_| "ERR_UPDATE_INSTALL_FAILED".to_string())?;

    if !candidate.starts_with(&canonical_dir) || !candidate.is_file() {
        return Err("ERR_UPDATE_INSTALL_FAILED".to_string());
    }

    let lower = candidate.to_string_lossy().to_ascii_lowercase();
    let spawn_res = if lower.ends_with(".msi") {
        std::process::Command::new("msiexec")
            .args(["/i", &candidate.to_string_lossy()])
            .spawn()
    } else if lower.ends_with(".exe") {
        std::process::Command::new(&candidate).spawn()
    } else {
        return Err("ERR_UPDATE_INSTALL_FAILED".to_string());
    };

    spawn_res.map_err(|_| "ERR_UPDATE_INSTALL_FAILED".to_string())?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_semver_comparison() {
        assert!(is_newer_version("0.1.0", "0.2.0"));
        assert!(is_newer_version("0.1.0", "v0.1.1"));
        assert!(is_newer_version("0.1.0", "1.0.0"));
        assert!(is_newer_version("0.1.0-beta.1", "0.1.0"));
        assert!(!is_newer_version("0.1.0", "0.1.0"));
        assert!(!is_newer_version("0.2.0", "0.1.9"));
        assert!(!is_newer_version("1.0.0", "1.0.0-rc.1"));
        assert!(!is_newer_version("0.1.0", "not-a-version"));
    }

    #[test]
    fn test_select_windows_installer_asset() {
        let assets = vec![
            GithubAsset {
                name: "ClipFuse_0.2.0_aarch64.dmg".to_string(),
                browser_download_url: "https://example.com/mac.dmg".to_string(),
                size: 100,
            },
            GithubAsset {
                name: "ClipFuse_0.2.0_x64_en-US.msi".to_string(),
                browser_download_url: "https://example.com/win.msi".to_string(),
                size: 200,
            },
            GithubAsset {
                name: "ClipFuse_0.2.0_x64-setup.exe".to_string(),
                browser_download_url: "https://example.com/win-setup.exe".to_string(),
                size: 150,
            },
        ];

        let picked = select_windows_installer_asset(&assets).unwrap();
        assert_eq!(picked.name, "ClipFuse_0.2.0_x64-setup.exe");

        let msi_only = &assets[0..2];
        let picked_msi = select_windows_installer_asset(msi_only).unwrap();
        assert_eq!(picked_msi.name, "ClipFuse_0.2.0_x64_en-US.msi");

        let mac_only = &assets[0..1];
        assert!(select_windows_installer_asset(mac_only).is_none());
    }

    #[test]
    fn test_sanitize_asset_name_and_url_guard() {
        assert_eq!(
            sanitize_asset_name("ClipFuse_0.2.0_x64-setup.exe"),
            Some("ClipFuse_0.2.0_x64-setup.exe".to_string())
        );
        assert_eq!(sanitize_asset_name("../evil.exe"), Some("evil.exe".to_string()));
        assert_eq!(sanitize_asset_name(".."), None);
        assert!(is_allowed_download_url(
            "https://github.com/berFacundo/clipfuse/releases/download/v0.2.0/ClipFuse.exe"
        ));
        assert!(!is_allowed_download_url("https://evil.example.com/malware.exe"));
    }
}
