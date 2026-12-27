# ClipFuse — Agent Context & Architecture Guide (`GEMINI.md`)

> Read this file at the start of every session working on **ClipFuse**.

## 1. Overview & Architecture

**ClipFuse** is an ultra-lightweight, standalone Windows desktop app built with **Tauri v2 + React + TypeScript + Vite + Tailwind CSS**. It lets a non-technical user combine multiple short AI video clips (10–15s) with smooth transitions and multiple background music tracks (3–4 min each) into a YouTube-ready video — with **zero external dependencies** for the end user.

- **Frontend:** React 19 (or compatible), TypeScript (strict), Vite 6, Tailwind CSS v4, `lucide-react`, `@dnd-kit/core` + `@dnd-kit/sortable`.
- **Backend:** Pure Rust in `src-tauri/` using Tauri v2 plugins (`shell`, `dialog`, `fs`, `opener`) and `tokio`.
- **Video Engine:** `ffmpeg` and `ffprobe` bundled as Tauri sidecars (`externalBin`).
- **Asset Protocol:** Enabled (`$TEMP/**`, `$APPCACHE/**`) so locally generated thumbnails load fast in the UI without copying heavy images into IPC JSON.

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
│   │   └── AppLogo.tsx             # React SVG component matching assets/icon.svg
│   ├── constants/
│   │   └── app.ts                  # Single source of truth for APP_NAME & APP_SUBTITLE
│   ├── App.tsx                     # Single-screen 3-column UI shell
│   ├── index.css                   # Tailwind CSS v4 entry & base typography
│   └── main.tsx                    # React root mount
├── src-tauri/
│   ├── binaries/
│   │   ├── .gitkeep                # Keeps folder tracked; *.exe is gitignored
│   │   ├── ffmpeg-x86_64-pc-windows-msvc.exe   (gitignored)
│   │   └── ffprobe-x86_64-pc-windows-msvc.exe  (gitignored)
│   ├── capabilities/
│   │   └── default.json            # Tauri v2 permissions (shell sidecars, dialog, fs, opener)
│   ├── icons/                      # Generated .ico, .icns, and PNG sizes via `tauri icon`
│   ├── src/
│   │   ├── ffmpeg.rs               # FFmpeg/FFprobe engine (Phase 2)
│   │   ├── lib.rs                  # Tauri builder, plugins, and command registration
│   │   └── main.rs                 # Windows entry point
│   ├── build.rs                    # tauri_build::build()
│   ├── Cargo.toml                  # Rust crate manifest
│   └── tauri.conf.json             # App config, externalBin, icons, window defaults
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
| Run desktop app in dev | `npm run tauri dev` |
| Build standalone `.exe`/installer | `npm run tauri build` |

## 4. FFmpeg Sidecar Setup

Tauri v2 requires `externalBin` binaries to include the exact Rust target triple suffix. On 64-bit Windows MSVC:

- `src-tauri/binaries/ffmpeg-x86_64-pc-windows-msvc.exe`
- `src-tauri/binaries/ffprobe-x86_64-pc-windows-msvc.exe`

Both are declared in `src-tauri/tauri.conf.json` as:
```json
"externalBin": ["binaries/ffmpeg", "binaries/ffprobe"]
```

And explicitly authorized in `src-tauri/capabilities/default.json` under `shell:allow-execute` and `shell:allow-spawn` with `"sidecar": true, "args": true`.

**Never commit `*.exe` binaries to Git.** They are excluded in `.gitignore` and fetched locally via:
```powershell
npm run setup:ffmpeg
```
which runs `scripts/setup-ffmpeg.ps1`: downloads `ffmpeg-release-essentials.zip` from `gyan.dev`, extracts into a temp directory, moves & renames both executables, deletes all temporary files, and verifies `-version`.

## 5. How to Rename the App or Swap the Icon Later

### Rename the app
Update these exact files:
1. `src/constants/app.ts` → `APP_NAME` (and `APP_SUBTITLE` if desired)
2. `index.html` → `<title>`
3. `src-tauri/tauri.conf.json` → `productName`, `identifier`, and `app.windows[0].title`
4. `package.json` → `name` (optional, package slug)
5. `src-tauri/Cargo.toml` → `package.name` / `lib.name` (optional, keep `clipfuse_lib` matching `main.rs` if changed)

### Swap the icon
1. Replace `assets/icon.svg` (keep square `viewBox="0 0 1024 1024"`, bold shapes, no text, legible at 16×16 and 32×32).
2. Update `src/components/AppLogo.tsx` so the in-app logo matches (keep `useId()` for gradient/clipPath IDs to avoid collisions).
3. Regenerate all platform icons:
   ```powershell
   npm run icon:generate
   ```
   (Runs `node scripts/render-icon.mjs` to produce `assets/icon.png` at 1024×1024, then `npx tauri icon assets/icon.png` to rebuild `src-tauri/icons/`.)

## 6. Coding Rules (Rust + React/TypeScript)

### Rust (`src-tauri/src/`)
- Keep video logic modular inside `src-tauri/src/ffmpeg.rs`.
- Always probe encoders before use (`h264_nvenc`, `h264_qsv`, `h264_amf`, falling back to `libx264 -preset veryfast`).
- Always normalize video clips before `xfade`: `scale` (preserve aspect ratio) + black `pad` to target size, `fps=30`, `setsar=1`, `format=yuv420p`, and strip original clip audio.
- Chain music tracks with `acrossfade` (2s), apply `loudnorm` if enabled, and add a 3s fade-out when trimming music at video end.
- Write complex filter graphs to a temp file and pass `-/filter_complex <file>` (FFmpeg 7+/9+ replacement for the removed `-filter_complex_script`) to avoid Windows CLI length limits.
- Parse `-progress pipe:1` (or `stderr`) and emit Tauri events for real progress (%) and ETA.
- Store active child process handle cleanly so cancellation kills FFmpeg immediately without leaving orphaned processes.
- Always clean up temporary filter scripts and scratch files on completion, error, or cancel.
- Use `serde` structs with clear `camelCase` serialization (`#[serde(rename_all = "camelCase")]`) for frontend/backend IPC.

### React / TypeScript (`src/`)
- Strict TypeScript (`noUnusedLocals`, `noUnusedParameters`, `strict: true`).
- Functional components, clean hooks, centralized constants in `src/constants/`.
- Persist user settings in `localStorage` with smart defaults.
- Never hardcode the app name — always import `APP_NAME` from `src/constants/app.ts`.

## 7. Strict UI/UX Rules

1. **100% natural Spanish, zero technical jargon:** Never show `xfade`, `NVENC`, `bitrate`, `yuv420p`, `loudnorm`, `ffprobe`, or `codec`. Use plain labels (e.g., *"Fundido suave"*, *"Igualar volumen de canciones"*, *"Repetir videos en bucle hasta terminar la música"*).
2. **Single screen, no hidden menus:** Clean 3-column layout (`Videos` | `Música` | `Opciones y exportación`).
3. **Visual hierarchy:** One dominant primary CTA button (**"Exportar video"**); secondary actions stay subtle.
4. **Accessibility:** Clean light theme (optional dark mode toggle), WCAG AA contrast, base font size ≥ 14px, interactive button height ≥ 40–44px.
5. **Smart defaults (persisted):**
   - Transition: *"Fundido suave"*
   - Duration: `1s`
   - Quality: *"1080p Estándar"*
   - Volume normalization & smooth song crossfade: **ON**
   - YouTube chapters `.txt`: **ON**
   - Duration mode: *"Repetir videos en bucle hasta terminar la música"*
6. **Error prevention & clear feedback:**
   - Disable **"Exportar video"** with a clear explanation underneath when videos or music are missing.
   - Show loading indicators while reading thumbnails and durations.
   - During export, show a modal/panel with **real progress (%)**, estimated time remaining, and a red **"Cancelar"** button.
   - On completion, show a clear confirmation with a prominent **"Abrir carpeta del video"** button.
