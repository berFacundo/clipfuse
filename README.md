# ClipFuse

[![Tauri v2](https://img.shields.io/badge/Tauri-v2-24C8DB?logo=tauri&logoColor=white)](https://tauri.app/)
[![Rust](https://img.shields.io/badge/Rust-stable-000000?logo=rust&logoColor=white)](https://www.rust-lang.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-v4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Platform](https://img.shields.io/badge/Platform-Windows%20x64-0078D6?logo=windows&logoColor=white)](https://github.com/berFacundo/clipfuse/releases)
[![Release](https://img.shields.io/github/v/release/berFacundo/clipfuse)](https://github.com/berFacundo/clipfuse/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

**ClipFuse** is an ultra-lightweight, fast Windows desktop app for combining multiple short AI video clips (10–15s) with smooth transitions and multiple background music tracks (3–4 min each) into a ready-to-upload YouTube video.

Designed specifically for **non-technical users**: the app interface is **100% in natural Spanish with zero technical jargon**, and the standalone Windows build ships with FFmpeg & FFprobe bundled inside — **zero external dependencies required**.

> **Español:** ClipFuse es una app de escritorio liviana para Windows pensada para unir varios clips cortos con transiciones suaves y música de fondo en un solo paso, lista para subir a YouTube y sin instalar nada extra.

---

## Download (Windows)

Grab the latest standalone installer from [**GitHub Releases**](https://github.com/berFacundo/clipfuse/releases):

- **Installer (NSIS):** `ClipFuse_0.1.0_x64-setup.exe` (~59.4 MiB — includes FFmpeg & FFprobe, zero external dependencies).

---

## Problem Statement

Creating long-form YouTube videos (ambient loops, lo-fi compilations, AI visual mixes) from dozens of short clips and several songs normally requires heavy video editors or fragile command-line scripts. ClipFuse turns that workflow into one clean, friendly screen: drag your clips, drag your music, click **Exportar video**.

---

## Features

- **Single-screen 3-column layout** — Videos, Música, and Opciones side by side with zero hidden menus.
- **Drag & drop + easy reordering** — Drop files or entire folders, drag items to reorder, move with up/down arrows, or shuffle clips with one click.
- **Real thumbnails & exact durations** — Extracted fast and cached locally via bundled `ffprobe` / `ffmpeg`.
- **Smart loop & trim modes** — Repeat videos automatically until the music ends (*Repetir videos en bucle hasta terminar la música*), or smoothly fade out the music when the videos finish (*Cortar música con bajada suave al terminar los videos*).
- **Smooth transitions** — *Fundido suave*, *Fundido a negro*, *Deslizar*, or *Sin transición* (`0.5s`, `1s`, `1.5s`).
- **Balanced audio** — Automatic 2s crossfade between tracks, optional volume normalization, and automatic stripping of original clip audio.
- **YouTube Chapters `.txt`** — Optionally writes `00:00 Track name` timestamps right next to the exported video (switches to `HH:MM:SS` at ≥ 1 hour).
- **Accessible Spanish UI** — WCAG AA contrast, light theme with optional **Modo oscuro** toggle, font size ≥ 14px, buttons ≥ 40–44px, smart defaults persisted in `localStorage`.
- **Real progress & instant cancel** — Shows live percentage, processed duration, estimated time remaining, and cleanly terminates rendering with partial-file cleanup on **Cancelar**.
- **Standalone Windows app** — FFmpeg & FFprobe are bundled directly inside the app via Tauri v2 sidecars.

---

## Screenshots

> *Add screenshots under `docs/screenshots/` to populate the preview table below.*

| Main Window | Export Progress | Export Complete |
| :---: | :---: | :---: |
| ![Main Window placeholder](docs/screenshots/main.png) | ![Progress placeholder](docs/screenshots/progress.png) | ![Complete placeholder](docs/screenshots/complete.png) |

---

## Prerequisites (Building from Source)

- **Windows 10/11 (64-bit)** with **WebView2 Runtime** (preinstalled on modern Windows).
- **Node.js LTS** (includes `npm` / `npx`).
- **Rust** (`stable-x86_64-pc-windows-msvc` via [rustup](https://rustup.rs/)).
- **Visual Studio 2022 C++ Build Tools** (*Desktop development with C++* workload).

---

## Getting Started (Development)

> **PowerShell tip:** If Windows blocks `npm.ps1` / `npx.ps1` due to `ExecutionPolicy`, use `npm.cmd` and `npx.cmd` instead.

### 1. Clone the repository
```powershell
git clone https://github.com/berFacundo/clipfuse.git
cd clipfuse
```

### 2. Install frontend dependencies
```powershell
npm install
```

### 3. Download FFmpeg & FFprobe sidecars
Heavy executables are intentionally excluded from Git. Run the automated setup script once:
```powershell
npm run setup:ffmpeg
```

What [`scripts/setup-ffmpeg.ps1`](./scripts/setup-ffmpeg.ps1) does:
1. Downloads the official Windows *essentials* build from `https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip`.
2. Extracts the archive into a unique temporary directory.
3. Moves `ffmpeg.exe` and `ffprobe.exe` into `src-tauri/binaries/` with the exact target-triple names required by Tauri v2:
   - `ffmpeg-x86_64-pc-windows-msvc.exe`
   - `ffprobe-x86_64-pc-windows-msvc.exe`
4. Deletes the `.zip` and all temporary files.
5. Verifies both executables respond cleanly to `-version`.

### 4. Run in development mode
```powershell
npm run tauri dev
```

---

## Engine & Hardware Notes

- **FFmpeg 9.1 `-/filter_complex`:** FFmpeg 7+/9+ removed the legacy `-filter_complex_script` option. ClipFuse writes each render's complex filter graph to a temporary file and passes **`-/filter_complex <file>`**, avoiding Windows command-line length limits even with large clip counts. Temporary scripts are automatically deleted on completion, error, or cancellation.
- **Automatic GPU Encoding & Safe Fallback:** On startup ClipFuse probes `h264_nvenc` → `h264_qsv` → `h264_amf` using a real 1-frame encode test. If no compatible hardware encoder is available (for example, older GPUs/drivers exposing NVENC API `< 13.1` with FFmpeg 9.1, such as GTX 980 on driver 560.94), ClipFuse automatically falls back to **`libx264 -preset veryfast`** with zero errors or user configuration needed.
- **Normalization Pipeline:** Every clip is automatically scaled (preserving aspect ratio) with black padding, standardized to 30 fps, square pixels (`setsar=1`), and `yuv420p`, with original clip audio stripped before chaining transitions.

---

## Testing & Building the Standalone Windows App

### Run frontend check & Rust/FFmpeg tests
```powershell
npm run build
cargo check --manifest-path src-tauri/Cargo.toml
cargo test --manifest-path src-tauri/Cargo.toml -- --nocapture
```
The test suite includes **12 tests** (7 unit tests + 5 real end-to-end FFmpeg/FFprobe integration and edge-case tests covering single clip/track, mixed aspect ratios & FPS, mid-render cancellation, and missing/corrupt files).

### Build standalone Windows executable & installers
```powershell
npx tauri build
```
Verified v0.1.0 build outputs:
- Standalone executable: `src-tauri/target/release/clipfuse.exe` (~13.5 MB)
- Bundled sidecars: `src-tauri/target/release/ffmpeg.exe` & `ffprobe.exe`
- NSIS installer: `src-tauri/target/release/bundle/nsis/ClipFuse_0.1.0_x64-setup.exe` (**59.41 MiB**)
- MSI installer: `src-tauri/target/release/bundle/msi/ClipFuse_0.1.0_x64_en-US.msi` (**81.31 MiB**)

---

## Customizing App Name & Icon

- **App name:** Edit `APP_NAME` (and `APP_SUBTITLE`) in `src/constants/app.ts`, `<title>` in `index.html`, and `productName`/`title` in `src-tauri/tauri.conf.json`.
- **App icon:** Replace `assets/icon.svg` and `src/components/AppLogo.tsx`, then run:
  ```powershell
  npm run icon:generate
  ```

See [`GEMINI.md`](./GEMINI.md) for architecture details, IPC contracts, and UX rules.

---

## Contributing

Contributions are welcome!

1. Check [`TASKS.md`](./TASKS.md) to see what has been completed and what ideas fit next.
2. Fork the repository and create a branch (`git checkout -b feat/your-feature`).
3. Keep the UI 100% in natural Spanish with zero technical jargon.
4. Use [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:`, `chore:`).
5. Ensure `npm run build`, `cargo check --manifest-path src-tauri/Cargo.toml`, and `cargo test --manifest-path src-tauri/Cargo.toml` pass before opening a pull request.

---

## License

Released under the [MIT License](./LICENSE).
