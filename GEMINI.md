# ClipFuse — Agent Context & Architecture Guide (`GEMINI.md`)

> Read this file at the start of every session working on **ClipFuse**.

## 1. Overview & Architecture

**ClipFuse** is an ultra-lightweight, standalone Windows desktop app built with **Tauri v2 + React + TypeScript + Vite + Tailwind CSS**. It lets a non-technical user combine multiple short AI video clips (10–15s) with smooth transitions and multiple background music tracks (3–4 min each) into a YouTube-ready video — with **zero external dependencies** for the end user.

- **Frontend:** React 19, TypeScript (strict), Vite 6, Tailwind CSS v4 (class-based dark mode via `@custom-variant dark`), `lucide-react`, `@dnd-kit/core` + `@dnd-kit/sortable`.
- **Backend:** Pure Rust in `src-tauri/` using Tauri v2 plugins (`shell`, `dialog`, `fs`, `opener`) and `tokio`.
- **Video Engine:** `ffmpeg` 9.1 and `ffprobe` 9.1 bundled as Tauri sidecars (`externalBin`).
- **Asset Protocol:** Enabled (`$TEMP/**`, `$APPCACHE/**`) so locally generated JPEG thumbnails in `%TEMP%/clipfuse_thumbs/` load fast via `convertFileSrc`.

## 2. Folder Structure

```text
clipfuse/
├── assets/
│   └── icon.svg                    # Source vector icon (no text, 1024x1024 viewBox)
├── scripts/
│   ├── render-icon.mjs             # Renders assets/icon.svg -> assets/icon.png (1024x1024)
│   └── setup-ffmpeg.ps1            # Downloads & extracts ffmpeg/ffprobe sidecars
├── src/
│   ├── components/
│   │   ├── AppLogo.tsx             # React SVG component matching assets/icon.svg (useId)
│   │   ├── ConfirmResetModal.tsx   # Lightweight confirmation dialog for "Nuevo proyecto"
│   │   ├── ExportModal.tsx         # Progress/ETA/cancel, done ("Abrir carpeta del video"), error
│   │   ├── Header.tsx              # App logo/title + "Nuevo proyecto" + "Ajustes" gear button
│   │   ├── MusicPanel.tsx          # Sortable music list, track index, durations, shuffle
│   │   ├── ProfilesDropdown.tsx    # Load/save/update/delete render profiles next to "Opciones"
│   │   ├── SettingsModal.tsx       # Appearance (Claro/Oscuro), Modo avanzado toggle, session mode
│   │   ├── SettingsPanel.tsx       # Duration comparison, profiles, Simple/Advanced render controls
│   │   └── VideoPanel.tsx          # Sortable video list, thumbnails, shuffle, add files/folder
│   ├── constants/
│   │   ├── app.ts                  # Single source of truth for APP_NAME & APP_SUBTITLE
│   │   └── profiles.ts             # Built-in profiles (Estándar/Alta 1080p, Rápido 720p) & helpers
│   ├── hooks/
│   │   ├── useProfiles.ts          # Custom profiles persisted in localStorage (clipfuse.profiles.v1)
│   │   └── useSettings.ts          # Settings persisted in localStorage (clipfuse.settings.v2)
│   ├── services/
│   │   └── tauriBridge.ts          # Typed wrappers for dialogs, opener, drag-drop, IPC, events
│   ├── types/
│   │   └── media.ts                # Frontend mirrors of Rust camelCase IPC & profile types
│   ├── utils/
│   │   ├── format.ts               # Duration/ETA formatting & transition/crossfade math
│   │   ├── list.ts                 # moveItemByIndex & Fisher-Yates shuffleArray
│   │   └── sessionStorage.ts       # Session media path persistence (clipfuse.session.v1)
│   ├── App.tsx                     # Single-screen 3-column UI + Tauri v2 integration + session restore
│   ├── index.css                   # Tailwind CSS v4 entry, dark variant, color-scheme, accessibility CSS
│   ├── main.tsx                    # React root mount
│   └── vite-env.d.ts               # Vite client types
├── src-tauri/
│   ├── binaries/
│   │   ├── .gitkeep                # Keeps folder tracked; *.exe is gitignored
│   │   ├── ffmpeg-x86_64-pc-windows-msvc.exe   (gitignored)
│   │   └── ffprobe-x86_64-pc-windows-msvc.exe  (gitignored)
│   ├── capabilities/
│   │   └── default.json            # Tauri v2 permissions (shell sidecars, dialog, fs, opener)
│   ├── icons/                      # Generated .ico, .icns, and PNG sizes via `tauri icon`
│   ├── src/
│   │   ├── ffmpeg.rs               # Complete FFmpeg/FFprobe video engine + 14 unit/integration tests
│   │   ├── lib.rs                  # Tauri builder, ExportManager state, plugins, 9 commands
│   │   └── main.rs                 # Windows entry point (windows_subsystem = "windows" in release)
│   ├── build.rs                    # tauri_build::build()
│   ├── Cargo.toml                  # Rust crate manifest
│   └── tauri.conf.json             # App config, externalBin, assetProtocol, icons, window defaults
├── .gitignore
├── GEMINI.md
├── LICENSE
├── README.md
├── TASKS.md
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

## 3. Common Commands

> **Windows PowerShell note:** If PowerShell blocks `npm.ps1` / `npx.ps1` due to `ExecutionPolicy`, use `npm.cmd` and `npx.cmd` instead (or run scripts via `powershell -ExecutionPolicy Bypass -File ...`).

| Task | Command |
| :--- | :--- |
| Install JS deps | `npm install` (or `npm.cmd install`) |
| Download FFmpeg sidecars | `npm run setup:ffmpeg` |
| Regenerate app icons | `npm run icon:generate` |
| Typecheck + build frontend | `npm run build` |
| Check Rust backend | `cargo check --manifest-path src-tauri/Cargo.toml` |
| Build Rust backend | `cargo build --manifest-path src-tauri/Cargo.toml` |
| Run all 14 Rust + FFmpeg tests | `cargo test --manifest-path src-tauri/Cargo.toml -- --nocapture` |
| Run desktop app in dev | `npm run tauri dev` |
| Build standalone `.exe`/installer | `npx tauri build` |

## 4. Tauri IPC Contract (`src-tauri/src/lib.rs` & `ffmpeg.rs`)

All structs serialize with `#[serde(rename_all = "camelCase")]`.

**Registered commands (9):**
- `inspect_video(path)` → `MediaInfo`
- `inspect_videos(paths)` → `BatchInspectResult` (`{ items, errors }`, max 4 concurrent)
- `inspect_audio(path)` → `MediaInfo`
- `inspect_audios(paths)` → `BatchInspectResult` (`{ items, errors }`, max 4 concurrent)
- `resolve_dropped_paths(paths, preferredKind)` → `DroppedMediaPaths` (`{ videoPaths, audioPaths, unsupportedCount }`)
- `scan_media_folder(folderPath, kind)` → `string[]` (case-insensitive sorted)
- `detect_encoder()` → `string` (cached after first 1-frame real probe)
- `export_video(request)` → `ExportResult` (`{ outputPath, chaptersPath, encoderUsed, durationSecs, cancelled }`)
- `cancel_export()` → `boolean`

**Events emitted:**
- `"export-progress"` → `ExportProgressEvent` (`{ percent, currentSecs, totalSecs, etaSecs, stage }`), throttled ~150ms.

**Test coverage (`cargo test` — 14 passing, 0 failed):**
- 8 unit tests: chapter timestamps, chapters `.txt` builder, progress/speed parsers, render plans (single clip/track, loop + `xfade`, cut + `fadeblack` + 3s fade-out, `none`/`concat`, advanced resolution/FPS/crossfade/CRF/preset overrides), short-clip transition clamping.
- 6 real FFmpeg/FFprobe integration tests: full loop/cut + thumbnail + chapters pipeline, single video + single track, mixed aspect ratios/FPS with embedded clip audio stripped, mid-render cancellation (kills FFmpeg, removes partial `.mp4`, skips `.txt`), missing/corrupt file handling with friendly Spanish messages + `resolve_dropped_paths`, and real advanced export (`640x360`, 24 FPS, custom CRF/preset/bitrate/crossfade, forced GPU encoder safe fallback to `libx264`).

## 5. FFmpeg Sidecar Setup & Build Notes

Tauri v2 requires `externalBin` binaries to include the exact Rust target triple suffix. On 64-bit Windows MSVC:

- `src-tauri/binaries/ffmpeg-x86_64-pc-windows-msvc.exe`
- `src-tauri/binaries/ffprobe-x86_64-pc-windows-msvc.exe`

Both are declared in `src-tauri/tauri.conf.json` (`"externalBin": ["binaries/ffmpeg", "binaries/ffprobe"]`) and authorized in `src-tauri/capabilities/default.json` under `shell:allow-execute` and `shell:allow-spawn` with `"sidecar": true, "args": true`.

**Never commit `*.exe` binaries to Git.** They are excluded in `.gitignore` and fetched locally via `npm run setup:ffmpeg` (`scripts/setup-ffmpeg.ps1`).

### Key FFmpeg 9.1 & Hardware Notes
- **Use `-/filter_complex <file>`:** FFmpeg 7+/9+ removed the legacy `-filter_complex_script` option. `ffmpeg.rs` writes the filter graph to a temp file wrapped in an RAII `TempFileGuard` and passes `-/filter_complex <file>` to avoid Windows CLI length limits.
- **GPU encoder fallback:** `detect_video_encoder()` probes `h264_nvenc`, `h264_qsv`, and `h264_amf` with a real 1-frame encode and caches the winner. Older GPUs/drivers (e.g., GTX 980 on driver 560.94 exposing NVENC API 12.2 while FFmpeg 9.1 requires 13.1 / driver 610.00+) safely fall back to `libx264 -preset veryfast`.
- **Non-blocking `com.clipfuse.app` identifier warning:** `tauri build` emits a warning that `com.clipfuse.app` ends with `.app` (conflicts with macOS bundle extension). Harmless on Windows; rename to e.g. `com.clipfuse.desktop` if targeting macOS or changing identifiers in a future release.

### Verified Release Artifacts (v0.1.0)
- `src-tauri/target/release/clipfuse.exe` (~13.54 MB)
- `src-tauri/target/release/ffmpeg.exe` (~105.47 MB) & `ffprobe.exe` (~105.26 MB)
- `src-tauri/target/release/bundle/nsis/ClipFuse_0.1.0_x64-setup.exe` (**59.41 MiB**)
- `src-tauri/target/release/bundle/msi/ClipFuse_0.1.0_x64_en-US.msi` (**81.31 MiB**)

## 6. How to Rename the App or Swap the Icon Later

### Rename the app
1. `src/constants/app.ts` → `APP_NAME` (and `APP_SUBTITLE` if desired)
2. `index.html` → `<title>`
3. `src-tauri/tauri.conf.json` → `productName`, `identifier` (prefer not ending in `.app`, e.g., `com.example.desktop`), and `app.windows[0].title`
4. `package.json` → `name` (optional)
5. `src-tauri/Cargo.toml` → `package.name` / `lib.name` (optional; keep `clipfuse_lib` matching `main.rs` if changed)

### Swap the icon
1. Replace `assets/icon.svg` (square `viewBox="0 0 1024 1024"`, bold shapes, no text, legible at 16×16 and 32×32).
2. Update `src/components/AppLogo.tsx` to match (keep `useId()` for gradient/clipPath IDs).
3. Regenerate all platform icons:
   ```powershell
   npm run icon:generate
   ```

## 7. Coding Rules (Rust + React/TypeScript)

### Rust (`src-tauri/src/`)
- Keep video logic modular inside `src-tauri/src/ffmpeg.rs`.
- Always probe encoders before use (`h264_nvenc`, `h264_qsv`, `h264_amf`, fallback `libx264 -preset veryfast`).
- Normalize every clip before `xfade`: `scale` (preserve aspect ratio) + black `pad` to target size, `fps=30`, `settb=AVTB`, `setsar=1`, `format=yuv420p`, `setpts=PTS-STARTPTS`, strip original clip audio.
- Chain music tracks with `acrossfade` (2s), apply `loudnorm` if enabled, and add a 3s fade-out when cutting music at video end.
- Write complex filter graphs to a temp file and pass `-/filter_complex <file>`.
- Log raw FFmpeg/FFprobe stderr only under `#[cfg(debug_assertions)]`; always return friendly Spanish errors with zero technical jargon to the frontend.
- Clean up temp filter scripts and partial outputs on completion, error, or cancel.

### React / TypeScript (`src/`)
- Strict TypeScript (`noUnusedLocals`, `noUnusedParameters`, `strict: true`).
- Functional components, typed Tauri wrappers in `src/services/tauriBridge.ts`, centralized constants in `src/constants/`.
- Persist user settings in `localStorage` with smart defaults (`src/hooks/useSettings.ts`).
- Never hardcode the app name — always import `APP_NAME` from `src/constants/app.ts`.

## 8. Strict UI/UX Rules

1. **100% natural Spanish, zero technical jargon in Simple Mode:** Never show `xfade`, `NVENC`, `bitrate`, `yuv420p`, `loudnorm`, `ffprobe`, `ffmpeg`, `codec`, or `moov atom` in Simple Mode UI or error strings. Technical render controls (Resolución, FPS, Codificador, CRF/Preset, Audio bitrate/crossfade) are ONLY revealed when the user explicitly turns on **Mostrar ajustes avanzados de renderizado** inside the **Ajustes** modal.
2. **Single screen, no hidden menus:** Clean 3-column layout (`Videos` | `Música` | `Opciones`), with a clean **Ajustes** modal (Apariencia, Modo avanzado, Sesión al cerrar), a quick **Nuevo proyecto** reset action in the header, and a **Profiles** dropdown right next to **Opciones**.
3. **Visual hierarchy:** One dominant primary CTA button (**"Exportar video"**); secondary actions (shuffle in Videos & Música, clear, reset, profiles) stay subtle.
4. **Accessibility & Dark-Mode Contrast Rules:** Clean light theme default (`Claro`) + `Oscuro` theme in Ajustes, WCAG AA contrast across default, hover, focus-visible, active, and selected states. **Never** use `hover:bg-slate-50` or `hover:bg-white` without an explicit `dark:hover:bg-slate-800` (or equivalent dark surface) override; use `dark:bg-indigo-500/20 dark:border-indigo-400 dark:text-white` for selected cards and `color-scheme: dark` on `html.dark` for native selects/ranges. Base font size ≥ 14px, interactive button height ≥ 40–44px.
5. **Smart defaults & persistence (`localStorage`):**
   - `clipfuse.settings.v2`: *"Fundido suave"*, `1s`, *"1080p Estándar"*, volume normalization & crossfade **ON**, YouTube chapters `.txt` **ON**, loop videos **ON**, theme `light`, `advancedMode: false`, `startupBehavior: "resume"`.
   - `clipfuse.profiles.v1`: Custom user profiles alongside 3 protected built-in presets (*Estándar 1080p*, *Alta calidad 1080p*, *Rápido 720p*).
   - `clipfuse.session.v1`: Saves active video/audio paths when `"Continuar donde lo dejé"` is enabled and restores them on startup, skipping missing/deleted files gracefully.
6. **Error prevention & feedback:** Disabled **"Exportar video"** with explanation underneath when media is missing; loading banners + skeletons; progress modal with real %, ETA, and red **"Cancelar"**; completion view with prominent **"Abrir carpeta del video"**.
