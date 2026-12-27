# ClipFuse

[![Tauri v2](https://img.shields.io/badge/Tauri-v2-24C8DB?logo=tauri&logoColor=white)](https://tauri.app/)
[![Rust](https://img.shields.io/badge/Rust-stable-000000?logo=rust&logoColor=white)](https://www.rust-lang.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

**ClipFuse** is an ultra-lightweight, fast Windows desktop app for combining multiple short AI video clips (10–15s) with smooth transitions and multiple background music tracks (3–4 min each) into a ready-to-upload YouTube video.

Designed specifically for **non-technical users**: the interface is 100% in natural Spanish with zero technical jargon, and the standalone Windows build ships with FFmpeg bundled inside — **zero external dependencies required**.

---

## Problem Statement

Creating long-form YouTube videos (ambient loops, lo-fi compilations, AI visual mixes) from dozens of short clips and several songs normally requires heavy video editors or fragile command-line scripts. ClipFuse turns that workflow into a single, friendly screen: drag your clips, drag your music, click **Exportar video**.

---

## Features

- **Single-screen 3-column layout** — Videos, Music, and simple Options side by side.
- **Drag & drop + reordering** — Add clips, entire folders, or songs, reorder visually, or shuffle with one click.
- **Real thumbnails & exact durations** — Powered by bundled `ffprobe` / `ffmpeg`.
- **Smart loop & trim modes** — Loop videos until the music finishes, or smoothly fade out the music when the videos end.
- **Smooth transitions** — Fundido suave, Fundido a negro, Deslizar, or Sin transición (`0.5s`, `1s`, `1.5s`).
- **Balanced audio** — Smooth crossfade between songs and optional volume normalization.
- **YouTube Chapters `.txt`** — Optionally writes `00:00 Track name` next to your exported video.
- **Hardware acceleration** — Automatically picks GPU encoding when available, with a fast CPU fallback.
- **Real progress & instant cancel** — Shows live percentage, estimated time remaining, and cleanly stops rendering if cancelled.
- **Standalone portable Windows app** — FFmpeg and FFprobe are bundled as Tauri sidecars.

---

## Screenshots

> *Screenshots will be added once the UI phases are complete.*

| Main Window | Export Progress | Export Complete |
| :---: | :---: | :---: |
| ![Main Window placeholder](docs/screenshots/main.png) | ![Progress placeholder](docs/screenshots/progress.png) | ![Complete placeholder](docs/screenshots/complete.png) |

---

## Prerequisites (for building from source)

- **Windows 10/11 (64-bit)** with **WebView2 Runtime** (preinstalled on modern Windows).
- **Node.js LTS** (includes `npm` / `npx`).
- **Rust** (`stable-x86_64-pc-windows-msvc` via [rustup](https://rustup.rs/)).
- **Visual Studio 2022 C++ Build Tools** (Desktop development with C++ workload).

---

## Getting Started (Development)

> **PowerShell tip:** If Windows blocks `npm.ps1` / `npx.ps1`, use `npm.cmd` and `npx.cmd` instead.

### 1. Clone the repository
```powershell
git clone https://github.com/<your-username>/clipfuse.git
cd clipfuse
```

### 2. Install frontend dependencies
```powershell
npm install
```

### 3. Download FFmpeg & FFprobe sidecars
Because heavy executables are excluded from Git, run the automated setup script once:
```powershell
npm run setup:ffmpeg
```

What `scripts/setup-ffmpeg.ps1` does:
1. Downloads the official Windows *essentials* build from `https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip`.
2. Extracts the archive into a temporary directory.
3. Moves `ffmpeg.exe` and `ffprobe.exe` into `src-tauri/binaries/` with the exact target-triple names required by Tauri v2:
   - `ffmpeg-x86_64-pc-windows-msvc.exe`
   - `ffprobe-x86_64-pc-windows-msvc.exe`
4. Deletes the `.zip` and all temporary files.
5. Verifies both binaries respond cleanly to `-version`.

### 4. Run in development mode
```powershell
npm run tauri dev
```

---

## Building the Standalone Windows App

To compile the frontend, Rust backend, and bundle the standalone Windows executable / installers (with FFmpeg sidecars included):

```powershell
npm run tauri build
```

Output installers and binaries will be placed under `src-tauri/target/release/` and `src-tauri/target/release/bundle/`.

---

## Customizing App Name & Icon

- **App name:** Edit `APP_NAME` in `src/constants/app.ts`, `<title>` in `index.html`, and `productName`/`title` in `src-tauri/tauri.conf.json`.
- **App icon:** Replace `assets/icon.svg` (and `src/components/AppLogo.tsx`), then run:
  ```powershell
  npm run icon:generate
  ```

See [`GEMINI.md`](./GEMINI.md) for full architecture details and conventions.

---

## Contributing

Contributions are welcome!

1. Check [`TASKS.md`](./TASKS.md) to see what is in progress or planned.
2. Fork the repository and create a feature branch (`git checkout -b feat/your-feature`).
3. Keep the UI 100% in natural Spanish with zero technical jargon.
4. Use [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:`, `chore:`).
5. Make sure `npm run build` and `cargo check --manifest-path src-tauri/Cargo.toml` pass before opening a pull request.

---

## License

Released under the [MIT License](./LICENSE).
