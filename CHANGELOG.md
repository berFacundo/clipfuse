# Changelog

All notable changes to **ClipFuse** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.2.0] - 2026-12-28

### Added
- **Full Bilingual Support (Español & English):** Strictly typed i18n architecture (`src/i18n/`) with compile-time key parity, instant switching without reload, localized native dialogs, ETA/plural formatters, built-in profile names, settings search keywords, and structured Rust `ERR_*` backend error translation.
- **RustyFiles-Style Split-Pane Settings Overlay:** Floating glassmorphic settings modal with left category navigation (`General`, `Appearance`, `Rendering`, `About`), live cross-section search bar, modular `<SettingRow />` / `<CollapsibleSettingRow />` components, and per-page reset to defaults.
- **About Screen & Native GitHub Releases Updater (`src-tauri/src/updater.rs`):** Brand hero, version/OS diagnostics copy button, GitHub Releases update checker, download progress bar, optional silent background auto-download on startup, release notes preview, pre-filled bug report link, Star on GitHub link, and Open Source / Third-party library attributions.
- **Render Profiles Dropdown (`ProfilesDropdown.tsx`):** Compact selector right next to Options with 3 protected built-in presets (*Standard 1080p*, *High Quality 1080p*, *Fast 720p*) plus save, update, and delete custom profiles in `localStorage`.
- **Advanced Video Quality Mode:** Toggleable pro render controls (Resolution `720p`/`1080p`/`1440p`/`4K`/Custom, FPS `24`/`30`/`60`, Encoder `Auto`/`x264`/`NVENC`/`QuickSync`/`AMF`, CRF slider `14–30`, Encoding Preset, Audio Bitrate `128k`–`320k`, and Audio Crossfade `0s`–`4s`) backed by extended Rust `ExportRequest` overrides with safe `libx264` fallback.
- **Startup Session Persistence:** *"Resume where I left off"* vs *"Start fresh"* preference, automatically restoring previous video & music lists on launch while gracefully skipping moved or deleted files.
- **Header Quick Reset (`Nuevo proyecto` / `New project`):** One-click media list reset with lightweight confirmation dialog.
- **Music Shuffle:** Added **Shuffle** (`Mezclar orden`) button to the Music panel matching the Video panel.

### Changed
- Replaced the header Light/Dark toggle with the **Settings** gear button and **New project** button; Theme selection (`Light` / `Dark`) now lives inside **Settings → Appearance**.
- Converted all user-facing Rust errors in `src-tauri/src/ffmpeg.rs` to structured `ERR_*` codes so errors match the active UI language cleanly.
- Expanded automated test suite from 12 to **17 tests** (11 unit tests + 6 real FFmpeg/FFprobe integration tests).

### Fixed
- **Dark-Mode Button Contrast Bug:** Eliminated white hover backgrounds behind light text on unselected cards/buttons across `SettingsPanel` and all interactive components, enforcing consistent dark hover/selected surfaces and `color-scheme: dark` for native selects and range inputs.
- **React 19 `StrictMode` Stuck Loading Spinners:** Fixed startup session-restore and update-check effects so dev-mode double-mounts never leave `VideoPanel` or `MusicPanel` spinners stuck at `true`, never trigger spinners on empty sessions, and never overwrite saved sessions before restore completes.

## [0.1.0] - 2026-12-27

### Added
- Initial **ClipFuse** scaffold with Tauri v2, React 19, TypeScript, Vite 6, and Tailwind CSS v4.
- Vector brand icon (`assets/icon.svg`), reusable `<AppLogo />` component, centralized `APP_NAME`, and generated platform icons.
- Automated FFmpeg/FFprobe Windows sidecar download script (`scripts/setup-ffmpeg.ps1`).
- Pure Rust FFmpeg/FFprobe video engine (`src-tauri/src/ffmpeg.rs`) with thumbnail caching, clip normalization (`scale` + black `pad`, 30 fps, `setsar=1`, `yuv420p`, audio stripping), `xfade`/`concat` transitions, 2s `acrossfade`, optional `loudnorm`, 3s fade-out cut mode, FFmpeg 9.1 `-/filter_complex` temp script, auto GPU probe with `libx264` fallback, real-time progress/ETA events, clean cancellation, and YouTube chapters `.txt` generator.
- Single-screen 3-column Spanish UI with drag-and-drop file/folder ingestion, sortable lists (`@dnd-kit`), `localStorage` settings persistence, and standalone Windows installers (NSIS & MSI).

[0.2.0]: https://github.com/berFacundo/clipfuse/releases/tag/v0.2.0
[0.1.0]: https://github.com/berFacundo/clipfuse/releases/tag/v0.1.0
