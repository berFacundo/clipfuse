# ClipFuse — Project Tasks (`TASKS.md`)

Live checklist updated at the end of every phase.

---

## Phase 1 — Scaffold, Icon, FFmpeg Sidecars & Repository
- [x] Initialize Tauri v2 + React + TypeScript + Vite + Tailwind CSS project
- [x] Install frontend deps (`lucide-react`, `@dnd-kit/core`, `@dnd-kit/sortable`, Tauri plugins)
- [x] Create centralized `APP_NAME` (`src/constants/app.ts`) and reusable `<AppLogo />` component
- [x] Create vector icon (`assets/icon.svg`) and render 1024×1024 PNG (`scripts/render-icon.mjs`)
- [x] Generate platform icons in `src-tauri/icons/` via `npx tauri icon`
- [x] Create `scripts/setup-ffmpeg.ps1` and reference it in `package.json` (`setup:ffmpeg`)
- [x] Run `scripts/setup-ffmpeg.ps1` and verify `ffmpeg`/`ffprobe` sidecars with `-version`
- [x] Configure `src-tauri/tauri.conf.json` (`externalBin`, `assetProtocol`, window defaults) and `src-tauri/capabilities/default.json`
- [x] Verify clean frontend build (`npm run build`) and Rust MSVC build (`cargo build`)
- [x] Create `.gitignore` (excluding `src-tauri/binaries/*.exe`, `target/`, `node_modules/`, `dist/`)
- [x] Create `GEMINI.md`, `TASKS.md`, `README.md`, and `LICENSE` (MIT)
- [x] Initialize Git, commit Phase 1 (Conventional Commits), create public GitHub repo `clipfuse`, and push

---

## Phase 2 — Rust Video Engine (`src-tauri/src/ffmpeg.rs`)
- [x] Implement `ffprobe` sidecar inspection (exact durations, resolution, validation)
- [x] Implement lightweight thumbnail generation into temp cache
- [x] Implement auto GPU encoder detection (`h264_nvenc`, `h264_qsv`, `h264_amf`, fallback `libx264 -preset veryfast`)
- [x] Implement clip normalization pipeline (`scale` + `pad`, `fps=30`, `setsar=1`, `format=yuv420p`, strip audio)
- [x] Implement transitions (`xfade`: fade, fadeblack, slideleft, none) and video loop/cut modes
- [x] Implement clean audio chaining (`acrossfade` 2s, optional `loudnorm`, 3s fade-out when cutting)
- [x] Write filter graph to temp file and invoke `-/filter_complex` (FFmpeg 7+/9+ replacement for `-filter_complex_script`, avoids Windows CLI limit)
- [x] Parse `-progress pipe:1`, emit Tauri progress/ETA events, and support clean child-process cancellation
- [x] Implement YouTube chapters `.txt` generator next to output file
- [x] Clean up temp files on completion, error, or cancellation
- [x] Register Tauri commands in `src-tauri/src/lib.rs` and verify with tests / `cargo check`

---

## Phase 3 — Frontend UI & UX (100% Spanish, Zero Jargon)
- [x] Build 3-column single-screen layout (`Videos` | `Música` | `Opciones`)
- [x] Implement Videos panel (drag-and-drop, add files/folder, thumbnails, duration, reorder, shuffle, delete, total duration)
- [x] Implement Music panel (drag-and-drop, add songs, index, duration, reorder, delete, total duration)
- [x] Implement Settings & Export sidebar (duration comparison, loop/cut mode, transitions, `0.5s`/`1s`/`1.5s`, quality, toggles, **"Exportar video"**)
- [x] Implement `localStorage` persistence with smart defaults
- [x] Implement WCAG AA contrast, light theme (+ optional dark mode toggle), font ≥ 14px, buttons ≥ 40–44px
- [x] Implement loading states, disabled button messaging, export progress modal with ETA + red **"Cancelar"**, and completion screen with **"Abrir carpeta del video"**

---

## Phase 4 — Integration, Edge Cases & Verification
- [x] Wire all React actions and drag-and-drop lists to Tauri commands & events (`plugin-dialog`, `plugin-opener`, `onDragDropEvent`, `convertFileSrc`)
- [x] Test single video + single track (`LoopVideos` & `CutMusic` + chapters `.txt`)
- [x] Test multiple clips (including looping mode, cut-with-fade mode, and mixed aspect ratios/FPS with embedded clip audio stripped)
- [x] Test mid-render cancellation (confirm FFmpeg terminates, partial `.mp4` deleted, temp files cleaned up, no `.txt` written)
- [x] Test missing/corrupt file handling (friendly Spanish errors, zero technical jargon) and YouTube chapters `.txt` formatting
- [x] Diagnose GPU encoder probe (`GTX 980` driver `560.94` / NVENC API `12.2` vs FFmpeg 9.1 requiring `13.1` / driver `610.00+`) and verify safe `libx264` fallback
- [x] Verify clean standalone Windows build (`npx tauri build` → `clipfuse.exe`, MSI & NSIS installers with bundled FFmpeg sidecars)

---

## Phase 5 — Final Docs & Release Polish
- [x] Finalize `README.md` with badges, dev/build instructions, `-/filter_complex` & GPU fallback notes, and screenshot placeholders
- [x] Review and update `GEMINI.md` and `TASKS.md` (12 passing tests, exact bundle paths/sizes, `com.clipfuse.app` note)
- [x] Commit and push final changes to GitHub
- [x] Publish GitHub Release `v0.1.0` with `ClipFuse_0.1.0_x64-setup.exe`

---

## Post-v0.1.0 UX & Pro Render Upgrades
- [x] Fix Dark-Mode button hover/selected contrast bug across all interactive elements (`dark:hover:bg-slate-800`, `dark:bg-indigo-500/20`, `color-scheme: dark`)
- [x] Redesign Header with **Ajustes** gear button (`SettingsModal.tsx`) and **Nuevo proyecto** quick reset button (`ConfirmResetModal.tsx`)
- [x] Build Settings Modal: **Apariencia** (`Claro`/`Oscuro`), **Calidad de video avanzada** toggle (OFF by default), and **Sesión al cerrar** (`Continuar donde lo dejé` / `Empezar desde cero`)
- [x] Add session persistence (`clipfuse.session.v1`) with startup restore and graceful skipping of moved/deleted files
- [x] Add **Profiles dropdown** (`ProfilesDropdown.tsx`) next to **"Opciones"** with 3 protected built-in presets + custom profile save/update/delete (`clipfuse.profiles.v1`)
- [x] Add **"Mezclar orden"** (shuffle) button to `MusicPanel.tsx` matching `VideoPanel.tsx`
- [x] Extend Rust `ExportRequest` & engine (`src-tauri/src/ffmpeg.rs`) with custom resolution, FPS, encoder override (safe fallback to `libx264`), CRF/preset, audio bitrate, and crossfade duration + unit & real FFmpeg tests (14 passing)

---

## Split-Pane Settings Overlay, Full Bilingual i18n (ES/EN) & GitHub Updater
- [x] Build strictly typed bilingual i18n layer (`src/i18n/es.ts`, `src/i18n/en.ts`, `src/i18n/index.ts`, `src/i18n/errorCodes.ts`) with compile-time key parity
- [x] Convert all user-facing Rust errors in `ffmpeg.rs` to structured `ERR_*` codes translated by active language
- [x] Translate 100% of UI components, built-in profile labels, dialogs, notices, ETA/plural formatters, and settings search keywords
- [x] Redesign `SettingsModal.tsx` into spacious RustyFiles-style split-pane overlay (`backdrop-blur-md bg-black/50`, live search, left nav pill + accent bar, reset-page rows)
- [x] Create modular `src/components/settings/` architecture (`SettingRow.tsx`, `CollapsibleSettingRow.tsx`, `settingsConfig.ts`, `AboutSection.tsx`)
- [x] Implement About section (brand hero, version/OS copy card, GitHub Releases updater + auto-download toggle, What's new notes, Star/Report bug pre-filled, FFmpeg/Tauri/Lucide links, collapsible third-party libraries)
- [x] Implement native Rust updater (`src-tauri/src/updater.rs` using `reqwest` + `rustls-tls`), enable `opener:allow-open-url`, and add 3 updater unit tests (17 total passing)

---

## Release v0.2.0 Prep & Publishing
- [x] Fix React 19 `StrictMode` startup session-restore loading spinner bug (`src/App.tsx`)
- [x] Bump version to `0.2.0` across `package.json`, `package-lock.json`, `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock`, and `src-tauri/tauri.conf.json`
- [x] Polish `README.md`, create `CHANGELOG.md` (Keep a Changelog), and sync `GEMINI.md` & `TASKS.md`
- [x] Verify `npm run build`, `cargo check`, `cargo test` (17 tests), and `npx tauri build` (`v0.2.0` NSIS & MSI installers)
- [x] Commit release prep, tag `v0.2.0`, push `main` + tags, and publish GitHub Release `v0.2.0` with installers
