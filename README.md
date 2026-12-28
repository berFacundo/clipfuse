# ClipFuse

[![Latest Release](https://img.shields.io/github/v/release/berFacundo/clipfuse?label=release)](https://github.com/berFacundo/clipfuse/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
[![Tauri v2](https://img.shields.io/badge/Tauri-v2-24C8DB?logo=tauri&logoColor=white)](https://tauri.app/)
[![Rust](https://img.shields.io/badge/Rust-stable-000000?logo=rust&logoColor=white)](https://www.rust-lang.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Platform](https://img.shields.io/badge/Platform-Windows%20x64-0078D6?logo=windows&logoColor=white)](https://github.com/berFacundo/clipfuse/releases/latest)

**ClipFuse** is an ultra-lightweight, fast Windows desktop app for combining multiple short AI video clips (10–15s) with smooth transitions and multiple background music tracks (3–4 min each) into a ready-to-upload YouTube video — with **zero external dependencies**.

Designed for **non-technical users by default** (jargon-free Simple Mode, one clean screen) while offering a toggleable **Advanced Mode** and custom render profiles for power users. Available in **Español** and **English**.

> **Español:** ClipFuse es una aplicación de escritorio liviana para Windows que une clips cortos con transiciones suaves y música de fondo en un solo paso, lista para YouTube y sin instalar programas extra.

---

## Download (Windows x64)

Download the latest standalone installer directly from [**GitHub Releases**](https://github.com/berFacundo/clipfuse/releases/latest):

- **Recommended:** `ClipFuse_0.2.0_x64-setup.exe` (NSIS installer — bundles FFmpeg & FFprobe inside, **zero external dependencies**).
- **Alternative:** `ClipFuse_0.2.0_x64_en-US.msi` (MSI installer).

Just run the installer and launch ClipFuse — no FFmpeg, codecs, or runtimes to install separately.

---

## Problem Statement

Creating long-form YouTube videos (ambient loops, lo-fi mixes, AI visual compilations) from dozens of short clips and several songs normally means opening heavy NLEs or maintaining brittle command-line scripts. ClipFuse turns the entire workflow into a single clean window: drag your videos, drag your music, click **Exportar video / Export video**.

---

## Features

- **Single-Screen 3-Column Workspace** — Videos, Music, and Options side by side with a quick **New project** reset button.
- **Simple Mode & Advanced Render Mode** — Stays completely jargon-free by default; flip **Advanced video quality mode** in Settings to unlock Resolution (`720p`/`1080p`/`1440p`/`4K`/Custom), FPS (`24`/`30`/`60`), Encoder (`Auto`/`x264`/`NVENC`/`QuickSync`/`AMF`), CRF slider (`14–30`), Encoding Preset (`ultrafast`–`slow`), Audio Bitrate (`128k`–`320k`), and Audio Crossfade (`0s`–`4s`).
- **Render Profiles Dropdown** — 3 protected built-in presets (*Standard 1080p*, *High Quality 1080p*, *Fast 720p*) plus save, update, and delete custom profiles persisted locally.
- **Full Bilingual UI (Español & English)** — Strictly typed ES/EN i18n layer (`src/i18n/`) with instant switching, localized dialogs/formatters/errors, and default Spanish UI.
- **Spacious Split-Pane Settings Overlay** — Floating glassmorphic modal with live cross-section search, Light & Dark themes (WCAG AA contrast), startup session preference, per-page reset, and a full **About** screen.
- **Native GitHub Releases Updater** — Built-in version check, release notes viewer, optional silent background auto-download, and one-click installer launch.
- **Startup Session Restore** — Choose *"Resume where I left off"* (restores previous video & song lists while gracefully skipping moved/deleted files) or *"Start fresh"*.
- **Drag & Drop + Reorder + Shuffle** — Drop files or folders directly onto panels, view real cached thumbnails, reorder via drag handles or arrow buttons, and **Shuffle** both videos and music.
- **Smart Duration Modes & Transitions** — Loop videos to match music length or trim music with a gentle 3s fade-out; choose *Smooth fade*, *Fade to black*, *Slide*, or *No transition* (`0.5s` / `1s` / `1.5s`).
- **Automatic YouTube Chapters `.txt`** — Optionally saves `00:00 Track name` timestamps alongside the exported `.mp4` (switches to `HH:MM:SS` at ≥ 1 hour).
- **Hardware Acceleration + Safe Fallback** — Probes `h264_nvenc` → `h264_qsv` → `h264_amf` with a real 1-frame encode test and safely falls back to `libx264 -preset veryfast` when a GPU/driver is incompatible.
- **FFmpeg 9.1 `-/filter_complex` Pipeline** — Writes complex filter graphs to temporary files (`-/filter_complex <file>`) to bypass Windows CLI length limits, with real-time progress %, ETA, instant cancellation, and automatic temp cleanup.

---

## Screenshots

> *Add screenshots under `docs/screenshots/` to populate the preview table below.*

| Main Workspace | Split-Pane Settings | Export Progress |
| :---: | :---: | :---: |
| ![Main Workspace placeholder](docs/screenshots/main.png) | ![Settings Overlay placeholder](docs/screenshots/settings.png) | ![Export Progress placeholder](docs/screenshots/progress.png) |

---

## Development & Build Guide

### Prerequisites (Windows x64)

- **Windows 10/11 (64-bit)** with **WebView2 Runtime** (preinstalled on modern Windows).
- **Node.js LTS** (`npm` / `npx`).
- **Rust** (`stable-x86_64-pc-windows-msvc` via [rustup](https://rustup.rs/)).
- **Visual Studio 2022 C++ Build Tools** (*Desktop development with C++* workload).

> **PowerShell tip:** If Windows blocks `npm.ps1` / `npx.ps1` due to `ExecutionPolicy`, use `npm.cmd` and `npx.cmd` instead.

### 1. Clone & install dependencies
```powershell
git clone https://github.com/berFacundo/clipfuse.git
cd clipfuse
npm.cmd install
```

### 2. Fetch FFmpeg & FFprobe sidecars
Heavy executables are excluded from Git. Run the automated setup script once:
```powershell
npm.cmd run setup:ffmpeg
```

[`scripts/setup-ffmpeg.ps1`](./scripts/setup-ffmpeg.ps1) downloads the official Windows *essentials* build from `gyan.dev`, extracts `ffmpeg.exe` and `ffprobe.exe`, renames them to Tauri's MSVC target triple (`ffmpeg-x86_64-pc-windows-msvc.exe` & `ffprobe-x86_64-pc-windows-msvc.exe`) inside `src-tauri/binaries/`, cleans up all temporary files, and verifies `-version`.

### 3. Run in development mode
```powershell
npm.cmd run tauri dev
```

### 4. Run checks & tests
```powershell
npm.cmd run build
cargo check --manifest-path src-tauri/Cargo.toml
cargo test --manifest-path src-tauri/Cargo.toml -- --nocapture
```
Includes **17 automated tests** (11 unit tests + 6 real end-to-end FFmpeg/FFprobe integration tests covering single clip/track, mixed aspect ratios & FPS, mid-render cancellation, corrupt/missing files, advanced render overrides, GPU fallback, and updater semver/asset selection).

### 5. Build standalone Windows installers
```powershell
npx.cmd tauri build
```
Build outputs are generated under:
- `src-tauri/target/release/clipfuse.exe` (+ bundled `ffmpeg.exe` & `ffprobe.exe`)
- `src-tauri/target/release/bundle/nsis/ClipFuse_0.2.0_x64-setup.exe`
- `src-tauri/target/release/bundle/msi/ClipFuse_0.2.0_x64_en-US.msi`

---

## Customizing App Name & Icon

- **App name:** Edit `APP_NAME` in `src/constants/app.ts`, `<title>` in `index.html`, and `productName`/`title` in `src-tauri/tauri.conf.json`.
- **App icon:** Replace `assets/icon.svg` and `src/components/AppLogo.tsx`, then run `npm.cmd run icon:generate`.

See [`GEMINI.md`](./GEMINI.md) for architecture notes, IPC contracts, and UX rules, and [`CHANGELOG.md`](./CHANGELOG.md) for release history.

---

## Contributing

Contributions are welcome!

1. Check [`TASKS.md`](./TASKS.md) and open issues.
2. Fork the repository and create a branch (`git checkout -b feat/your-feature`).
3. Keep all user-facing strings inside `src/i18n/es.ts` and `src/i18n/en.ts` (zero jargon in Simple Mode).
4. Ensure both Light and Dark themes maintain WCAG AA contrast across default, hover, focus, and selected states.
5. Use [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:`, `chore:`).
6. Verify `npm.cmd run build`, `cargo check --manifest-path src-tauri/Cargo.toml`, and `cargo test --manifest-path src-tauri/Cargo.toml` pass before opening a pull request.

---

## License

Released under the [MIT License](./LICENSE).
