import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, X } from "lucide-react";
import { ConfirmResetModal } from "./components/ConfirmResetModal";
import { ExportModal } from "./components/ExportModal";
import { Header } from "./components/Header";
import { MusicPanel } from "./components/MusicPanel";
import { SettingsModal } from "./components/SettingsModal";
import { SettingsPanel } from "./components/SettingsPanel";
import { VideoPanel } from "./components/VideoPanel";
import {
  extractProfileConfig,
  resolveDimensionsFromSettings,
} from "./constants/profiles";
import { useProfiles } from "./hooks/useProfiles";
import { useSettings } from "./hooks/useSettings";
import { I18nProvider, useTranslation } from "./i18n";
import { translateBackendError } from "./i18n/errorCodes";
import {
  cancelExport,
  checkForUpdates,
  downloadAndPrepareUpdate,
  inspectAudios,
  inspectVideos,
  isTauriRuntime,
  listenDragDrop,
  listenExportProgress,
  pickAudioFiles,
  pickOutputFilePath,
  pickVideoFiles,
  pickVideoFolder,
  resolveDroppedPaths,
  revealInExplorer,
  scanMediaFolder,
  startExport,
  toAssetUrl,
  warmUpEncoder,
} from "./services/tauriBridge";
import {
  INITIAL_EXPORT_MODAL_STATE,
  type AppSettings,
  type AudioItem,
  type ExportModalState,
  type MediaInfo,
  type QualityPreset,
  type RenderProfile,
  type UpdateCheckResult,
  type VideoItem,
} from "./types/media";
import {
  computeTotalAudioDuration,
  computeTotalVideoDuration,
  stripFileExtension,
} from "./utils/format";
import { moveItemByIndex, shuffleArray } from "./utils/list";
import {
  clearSavedSession,
  loadSavedSession,
  saveSession,
} from "./utils/sessionStorage";

function makeItemId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function toVideoItem(info: MediaInfo): VideoItem {
  return {
    id: makeItemId(),
    path: info.path,
    fileName: info.fileName,
    durationSecs: info.durationSecs,
    width: info.width ?? null,
    height: info.height ?? null,
    thumbnailUrl: toAssetUrl(info.thumbnailPath),
  };
}

function toAudioItem(info: MediaInfo): AudioItem {
  return {
    id: makeItemId(),
    path: info.path,
    fileName: info.fileName,
    displayName: stripFileExtension(info.fileName) || info.fileName,
    durationSecs: info.durationSecs,
  };
}

function pointInsideElement(
  el: HTMLElement | null,
  cssX: number,
  cssY: number
): boolean {
  if (!el) {
    return false;
  }
  const rect = el.getBoundingClientRect();
  return cssX >= rect.left && cssX <= rect.right && cssY >= rect.top && cssY <= rect.bottom;
}

interface ClipFuseWorkspaceProps {
  settings: AppSettings;
  updateSetting: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
  selectSimpleQuality: (quality: QualityPreset) => void;
  applyProfileConfig: (profileId: string, config: RenderProfile["config"]) => void;
  resetGeneralSettings: () => void;
  resetAppearanceSettings: () => void;
  resetRenderingSettings: () => void;
}

function ClipFuseWorkspace({
  settings,
  updateSetting,
  selectSimpleQuality,
  applyProfileConfig,
  resetGeneralSettings,
  resetAppearanceSettings,
  resetRenderingSettings,
}: ClipFuseWorkspaceProps) {
  const { t } = useTranslation();
  const tRef = useRef(t);
  tRef.current = t;

  const { profiles, saveNewProfile, updateCustomProfile, deleteCustomProfile } =
    useProfiles();

  const videoPanelRef = useRef<HTMLElement | null>(null);
  const musicPanelRef = useRef<HTMLElement | null>(null);

  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [audios, setAudios] = useState<AudioItem[]>([]);
  const [loadingVideos, setLoadingVideos] = useState(false);
  const [loadingAudios, setLoadingAudios] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);
  const [videoDragOver, setVideoDragOver] = useState(false);
  const [audioDragOver, setAudioDragOver] = useState(false);
  const [exportState, setExportState] = useState<ExportModalState>(
    INITIAL_EXPORT_MODAL_STATE
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [backgroundUpdate, setBackgroundUpdate] = useState<UpdateCheckResult | null>(
    null
  );

  const totalVideoSecs = useMemo(
    () =>
      computeTotalVideoDuration(videos, settings.transition, settings.transitionDuration),
    [videos, settings.transition, settings.transitionDuration]
  );

  const totalAudioSecs = useMemo(
    () => computeTotalAudioDuration(audios, settings.audioCrossfadeSecs),
    [audios, settings.audioCrossfadeSecs]
  );

  const isExporting =
    exportState.stage === "preparing" || exportState.stage === "encoding";
  const hasMedia = videos.length > 0 || audios.length > 0;

  const showNotice = useCallback((message: string) => {
    setNotice(message);
  }, []);

  const ingestVideoPaths = useCallback(
    async (paths: string[]) => {
      if (paths.length === 0 || !isTauriRuntime()) {
        return;
      }

      setLoadingVideos(true);
      try {
        const result = await inspectVideos(paths);
        if (result.items.length > 0) {
          setVideos((prev) => [...prev, ...result.items.map(toVideoItem)]);
        }
        if (result.errors.length > 0) {
          const curT = tRef.current;
          showNotice(
            result.errors.length === 1
              ? translateBackendError(
                  result.errors[0].message,
                  curT,
                  curT.errors.exportFailed
                )
              : curT.notices.failedVideosCount(result.errors.length)
          );
        }
      } catch (err) {
        const curT = tRef.current;
        showNotice(translateBackendError(err, curT, curT.errors.exportFailed));
      } finally {
        setLoadingVideos(false);
      }
    },
    [showNotice]
  );

  const ingestAudioPaths = useCallback(
    async (paths: string[]) => {
      if (paths.length === 0 || !isTauriRuntime()) {
        return;
      }

      setLoadingAudios(true);
      try {
        const result = await inspectAudios(paths);
        if (result.items.length > 0) {
          setAudios((prev) => [...prev, ...result.items.map(toAudioItem)]);
        }
        if (result.errors.length > 0) {
          const curT = tRef.current;
          showNotice(
            result.errors.length === 1
              ? translateBackendError(
                  result.errors[0].message,
                  curT,
                  curT.errors.exportFailed
                )
              : curT.notices.failedAudiosCount(result.errors.length)
          );
        }
      } catch (err) {
        const curT = tRef.current;
        showNotice(translateBackendError(err, curT, curT.errors.exportFailed));
      } finally {
        setLoadingAudios(false);
      }
    },
    [showNotice]
  );

  // Restore saved session on launch if startupBehavior is "resume" (React 19 StrictMode-safe)
  useEffect(() => {
    if (settings.startupBehavior !== "resume") {
      clearSavedSession();
      setLoadingVideos(false);
      setLoadingAudios(false);
      setSessionReady(true);
      return;
    }
    if (!isTauriRuntime()) {
      setLoadingVideos(false);
      setLoadingAudios(false);
      setSessionReady(true);
      return;
    }

    const saved = loadSavedSession();
    const hasSavedVideos = saved.videoPaths.length > 0;
    const hasSavedAudios = saved.audioPaths.length > 0;

    if (!hasSavedVideos && !hasSavedAudios) {
      setLoadingVideos(false);
      setLoadingAudios(false);
      setSessionReady(true);
      return;
    }

    let cancelled = false;
    void (async () => {
      let skippedCount = 0;

      const restoreVideos = async () => {
        if (!hasSavedVideos) {
          return;
        }
        setLoadingVideos(true);
        try {
          const res = await inspectVideos(saved.videoPaths);
          if (!cancelled) {
            setVideos(res.items.map(toVideoItem));
            skippedCount += res.errors.length;
          }
        } catch {
          if (!cancelled) {
            skippedCount += saved.videoPaths.length;
          }
        } finally {
          setLoadingVideos(false);
        }
      };

      const restoreAudios = async () => {
        if (!hasSavedAudios) {
          return;
        }
        setLoadingAudios(true);
        try {
          const res = await inspectAudios(saved.audioPaths);
          if (!cancelled) {
            setAudios(res.items.map(toAudioItem));
            skippedCount += res.errors.length;
          }
        } catch {
          if (!cancelled) {
            skippedCount += saved.audioPaths.length;
          }
        } finally {
          setLoadingAudios(false);
        }
      };

      try {
        await Promise.all([restoreVideos(), restoreAudios()]);
        if (!cancelled && skippedCount > 0) {
          showNotice(tRef.current.notices.sessionRestoredSkipped(skippedCount));
        }
      } finally {
        if (!cancelled) {
          setLoadingVideos(false);
          setLoadingAudios(false);
          setSessionReady(true);
        }
      }
    })();

    return () => {
      cancelled = true;
      setLoadingVideos(false);
      setLoadingAudios(false);
    };
    // Run on mount using initial startupBehavior
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Silent background update check & auto-download on startup (React 19 StrictMode-safe)
  useEffect(() => {
    if (!settings.autoDownloadUpdates || !isTauriRuntime()) {
      return;
    }

    let cancelled = false;
    void (async () => {
      try {
        const result = await checkForUpdates();
        if (cancelled) return;
        setBackgroundUpdate(result);

        if (
          result.status === "updateAvailable" &&
          !result.downloadedPath &&
          result.assetUrl &&
          result.assetName
        ) {
          const downloaded = await downloadAndPrepareUpdate(
            result.assetUrl,
            result.assetName,
            false
          );
          if (!cancelled) {
            setBackgroundUpdate({
              ...result,
              downloadedPath: downloaded.filePath,
            });
          }
        }
      } catch {
        // Silent background check never disrupts the user
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [settings.autoDownloadUpdates]);

  // Persist current session whenever lists or startupBehavior change (only after startup restore)
  useEffect(() => {
    if (!sessionReady || loadingVideos || loadingAudios) {
      return;
    }
    if (settings.startupBehavior === "resume") {
      saveSession(
        videos.map((v) => v.path),
        audios.map((a) => a.path)
      );
    } else {
      clearSavedSession();
    }
  }, [audios, loadingAudios, loadingVideos, sessionReady, settings.startupBehavior, videos]);

  // Silent encoder warm-up + progress & native drag-drop listeners
  useEffect(() => {
    if (!isTauriRuntime()) {
      return;
    }

    warmUpEncoder().catch(() => {});

    let disposed = false;
    let unlistenProgress: (() => void) | undefined;
    let unlistenDrop: (() => void) | undefined;

    listenExportProgress((evt) => {
      if (disposed) {
        return;
      }
      if (evt.stage === "preparing") {
        setExportState((prev) => ({
          ...prev,
          stage: "preparing",
          percent: 0,
          currentSecs: 0,
          totalSecs: evt.totalSecs,
          etaSecs: null,
        }));
      } else if (evt.stage === "encoding") {
        setExportState((prev) => ({
          ...prev,
          stage: "encoding",
          percent: evt.percent,
          currentSecs: evt.currentSecs,
          totalSecs: evt.totalSecs,
          etaSecs: evt.etaSecs ?? null,
        }));
      }
    })
      .then((fn) => {
        if (disposed) {
          fn();
        } else {
          unlistenProgress = fn;
        }
      })
      .catch(() => {});

    listenDragDrop((payload) => {
      if (disposed) {
        return;
      }

      if (payload.type === "leave") {
        setVideoDragOver(false);
        setAudioDragOver(false);
        return;
      }

      const dpr = window.devicePixelRatio || 1;
      const cssX = payload.position.x / dpr;
      const cssY = payload.position.y / dpr;
      const overVideo = pointInsideElement(videoPanelRef.current, cssX, cssY);
      const overAudio = pointInsideElement(musicPanelRef.current, cssX, cssY);

      if (payload.type === "enter" || payload.type === "over") {
        setVideoDragOver(overVideo || !overAudio);
        setAudioDragOver(overAudio);
        return;
      }

      if (payload.type === "drop") {
        setVideoDragOver(false);
        setAudioDragOver(false);

        const preferredKind = overVideo ? "video" : overAudio ? "audio" : null;
        void (async () => {
          try {
            const resolved = await resolveDroppedPaths(payload.paths, preferredKind);
            const tasks: Promise<void>[] = [];
            if (resolved.videoPaths.length > 0) {
              tasks.push(ingestVideoPaths(resolved.videoPaths));
            }
            if (resolved.audioPaths.length > 0) {
              tasks.push(ingestAudioPaths(resolved.audioPaths));
            }
            await Promise.all(tasks);

            const curT = tRef.current;
            if (resolved.videoPaths.length === 0 && resolved.audioPaths.length === 0) {
              showNotice(curT.notices.noCompatibleDropped);
            } else if (resolved.unsupportedCount > 0) {
              showNotice(curT.notices.unsupportedSkipped(resolved.unsupportedCount));
            }
          } catch (err) {
            const curT = tRef.current;
            showNotice(translateBackendError(err, curT, curT.errors.exportFailed));
          }
        })();
      }
    })
      .then((fn) => {
        if (disposed) {
          fn();
        } else {
          unlistenDrop = fn;
        }
      })
      .catch(() => {});

    return () => {
      disposed = true;
      unlistenProgress?.();
      unlistenDrop?.();
    };
  }, [ingestAudioPaths, ingestVideoPaths, showNotice]);

  const handleAddVideos = useCallback(async () => {
    if (!isTauriRuntime()) {
      showNotice(t.notices.desktopRequiredFiles);
      return;
    }
    try {
      const paths = await pickVideoFiles(t.dialogs.selectVideos, t.dialogs.videosFilter);
      await ingestVideoPaths(paths);
    } catch (err) {
      showNotice(translateBackendError(err, t, t.errors.folderOpenFailed));
    }
  }, [ingestVideoPaths, showNotice, t]);

  const handleAddVideoFolder = useCallback(async () => {
    if (!isTauriRuntime()) {
      showNotice(t.notices.desktopRequiredFolder);
      return;
    }
    try {
      const folder = await pickVideoFolder(t.dialogs.selectVideoFolder);
      if (!folder) {
        return;
      }
      const paths = await scanMediaFolder(folder, "video");
      if (paths.length === 0) {
        showNotice(t.notices.noVideosInFolder);
        return;
      }
      await ingestVideoPaths(paths);
    } catch (err) {
      showNotice(translateBackendError(err, t, t.errors.folderOpenFailed));
    }
  }, [ingestVideoPaths, showNotice, t]);

  const handleAddAudios = useCallback(async () => {
    if (!isTauriRuntime()) {
      showNotice(t.notices.desktopRequiredSongs);
      return;
    }
    try {
      const paths = await pickAudioFiles(t.dialogs.selectSongs, t.dialogs.songsFilter);
      await ingestAudioPaths(paths);
    } catch (err) {
      showNotice(translateBackendError(err, t, t.errors.folderOpenFailed));
    }
  }, [ingestAudioPaths, showNotice, t]);

  const handleShuffleVideos = useCallback(() => {
    setVideos((prev) => shuffleArray(prev));
  }, []);

  const handleClearVideos = useCallback(() => {
    setVideos([]);
  }, []);

  const handleMoveVideo = useCallback((fromIndex: number, toIndex: number) => {
    setVideos((prev) => moveItemByIndex(prev, fromIndex, toIndex));
  }, []);

  const handleRemoveVideo = useCallback((id: string) => {
    setVideos((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleShuffleAudios = useCallback(() => {
    setAudios((prev) => shuffleArray(prev));
  }, []);

  const handleClearAudios = useCallback(() => {
    setAudios([]);
  }, []);

  const handleMoveAudio = useCallback((fromIndex: number, toIndex: number) => {
    setAudios((prev) => moveItemByIndex(prev, fromIndex, toIndex));
  }, []);

  const handleRemoveAudio = useCallback((id: string) => {
    setAudios((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleRequestResetProject = useCallback(() => {
    if (!hasMedia || isExporting) {
      return;
    }
    setConfirmResetOpen(true);
  }, [hasMedia, isExporting]);

  const handleConfirmResetProject = useCallback(() => {
    setVideos([]);
    setAudios([]);
    setNotice(null);
    clearSavedSession();
    setConfirmResetOpen(false);
  }, []);

  const handleSelectProfile = useCallback(
    (profile: RenderProfile) => {
      applyProfileConfig(profile.id, profile.config);
    },
    [applyProfileConfig]
  );

  const handleSaveNewProfile = useCallback(
    (name: string) => {
      const created = saveNewProfile(name, extractProfileConfig(settings));
      if (created) {
        updateSetting("activeProfileId", created.id);
      }
    },
    [saveNewProfile, settings, updateSetting]
  );

  const handleUpdateCustomProfile = useCallback(
    (id: string) => {
      updateCustomProfile(id, extractProfileConfig(settings));
      updateSetting("activeProfileId", id);
    },
    [settings, updateCustomProfile, updateSetting]
  );

  const handleDeleteProfile = useCallback(
    (id: string) => {
      deleteCustomProfile(id);
      if (settings.activeProfileId === id) {
        updateSetting("activeProfileId", null);
      }
    },
    [deleteCustomProfile, settings.activeProfileId, updateSetting]
  );

  const handleExport = useCallback(async () => {
    if (videos.length === 0 || audios.length === 0 || isExporting) {
      return;
    }
    if (!isTauriRuntime()) {
      showNotice(t.notices.desktopRequiredExport);
      return;
    }

    try {
      const outputPath = await pickOutputFilePath(
        t.dialogs.saveVideoTitle,
        t.dialogs.mp4Filter,
        t.dialogs.defaultOutputName
      );
      if (!outputPath) {
        return;
      }

      const estimatedTotal =
        settings.durationMode === "loopVideos" ? totalAudioSecs : totalVideoSecs;

      setExportState({
        stage: "preparing",
        percent: 0,
        currentSecs: 0,
        totalSecs: estimatedTotal,
        etaSecs: null,
        isCancelling: false,
        outputPath,
        chaptersPath: null,
        errorMessage: null,
      });

      const dims = resolveDimensionsFromSettings(settings);

      const result = await startExport({
        videos: videos.map((v) => ({
          path: v.path,
          durationSecs: v.durationSecs,
        })),
        audios: audios.map((a) => ({
          path: a.path,
          name: a.displayName,
          durationSecs: a.durationSecs,
        })),
        outputPath,
        durationMode: settings.durationMode,
        transition: settings.transition,
        transitionDuration: settings.transitionDuration,
        quality: settings.quality,
        normalizeAudio: settings.normalizeAudio,
        generateChapters: settings.generateChapters,
        customWidth: dims.width,
        customHeight: dims.height,
        fps: settings.fps,
        encoderOverride: settings.encoder,
        crf: settings.crf,
        encodingPreset: settings.encodingPreset,
        audioBitrateKbps: settings.audioBitrateKbps,
        audioCrossfadeSecs: settings.audioCrossfadeSecs,
      });

      if (result.cancelled) {
        setExportState({
          ...INITIAL_EXPORT_MODAL_STATE,
          stage: "cancelled",
        });
      } else {
        setExportState({
          stage: "done",
          percent: 100,
          currentSecs: result.durationSecs,
          totalSecs: result.durationSecs,
          etaSecs: 0,
          isCancelling: false,
          outputPath: result.outputPath,
          chaptersPath: result.chaptersPath ?? null,
          errorMessage: null,
        });
      }
    } catch (err) {
      setExportState((prev) => ({
        ...prev,
        stage: "error",
        isCancelling: false,
        errorMessage: translateBackendError(err, t, t.exportModal.errorFallback),
      }));
    }
  }, [
    audios,
    isExporting,
    settings,
    showNotice,
    t,
    totalAudioSecs,
    totalVideoSecs,
    videos,
  ]);

  const handleCancelExport = useCallback(async () => {
    setExportState((prev) => ({ ...prev, isCancelling: true }));
    try {
      await cancelExport();
    } catch {
      // If cancellation raced with completion, the export promise resolves cleanly
    }
  }, []);

  const handleOpenOutputFolder = useCallback(async () => {
    if (!exportState.outputPath) {
      return;
    }
    try {
      await revealInExplorer(exportState.outputPath);
    } catch (err) {
      showNotice(translateBackendError(err, t, t.notices.openFolderFailed));
    }
  }, [exportState.outputPath, showNotice, t]);

  const handleCloseExportModal = useCallback(() => {
    setExportState(INITIAL_EXPORT_MODAL_STATE);
  }, []);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-100 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      <Header
        hasMedia={hasMedia}
        isExporting={isExporting}
        onResetProject={handleRequestResetProject}
        onOpenSettings={() => setSettingsModalOpen(true)}
      />

      {notice && (
        <div
          role="status"
          className="mx-4 mt-3 flex shrink-0 items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm font-medium text-amber-950 dark:border-amber-700/80 dark:bg-amber-950/60 dark:text-amber-100"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <AlertCircle
              className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300"
              aria-hidden="true"
            />
            <span>{notice}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label={t.notices.closeNoticeAria}
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-amber-800 hover:bg-amber-100 dark:text-amber-200 dark:hover:bg-amber-900/60"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      <main className="grid min-h-0 flex-1 grid-cols-1 gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_390px]">
        <VideoPanel
          containerRef={videoPanelRef}
          videos={videos}
          totalDurationSecs={totalVideoSecs}
          isLoading={loadingVideos}
          isDragOver={videoDragOver}
          onAddVideos={handleAddVideos}
          onAddFolder={handleAddVideoFolder}
          onShuffle={handleShuffleVideos}
          onClear={handleClearVideos}
          onMove={handleMoveVideo}
          onRemove={handleRemoveVideo}
        />

        <MusicPanel
          containerRef={musicPanelRef}
          audios={audios}
          totalDurationSecs={totalAudioSecs}
          isLoading={loadingAudios}
          isDragOver={audioDragOver}
          onAddAudios={handleAddAudios}
          onShuffle={handleShuffleAudios}
          onClear={handleClearAudios}
          onMove={handleMoveAudio}
          onRemove={handleRemoveAudio}
        />

        <SettingsPanel
          settings={settings}
          profiles={profiles}
          videoCount={videos.length}
          audioCount={audios.length}
          totalVideoSecs={totalVideoSecs}
          totalAudioSecs={totalAudioSecs}
          isLoadingMedia={loadingVideos || loadingAudios}
          isExporting={isExporting}
          onUpdateSetting={updateSetting}
          onSelectSimpleQuality={selectSimpleQuality}
          onSelectProfile={handleSelectProfile}
          onSaveNewProfile={handleSaveNewProfile}
          onUpdateCustomProfile={handleUpdateCustomProfile}
          onDeleteProfile={handleDeleteProfile}
          onExport={handleExport}
        />
      </main>

      <SettingsModal
        open={settingsModalOpen}
        settings={settings}
        onUpdateSetting={updateSetting}
        onResetGeneral={resetGeneralSettings}
        onResetAppearance={resetAppearanceSettings}
        onResetRendering={resetRenderingSettings}
        onNotify={showNotice}
        initialUpdateCheck={backgroundUpdate}
        onClose={() => setSettingsModalOpen(false)}
      />

      <ConfirmResetModal
        open={confirmResetOpen}
        videoCount={videos.length}
        audioCount={audios.length}
        onConfirm={handleConfirmResetProject}
        onCancel={() => setConfirmResetOpen(false)}
      />

      <ExportModal
        state={exportState}
        onCancel={handleCancelExport}
        onOpenFolder={handleOpenOutputFolder}
        onClose={handleCloseExportModal}
      />
    </div>
  );
}

export default function App() {
  const {
    settings,
    updateSetting,
    selectSimpleQuality,
    applyProfileConfig,
    resetGeneralSettings,
    resetAppearanceSettings,
    resetRenderingSettings,
  } = useSettings();

  return (
    <I18nProvider language={settings.language}>
      <ClipFuseWorkspace
        settings={settings}
        updateSetting={updateSetting}
        selectSimpleQuality={selectSimpleQuality}
        applyProfileConfig={applyProfileConfig}
        resetGeneralSettings={resetGeneralSettings}
        resetAppearanceSettings={resetAppearanceSettings}
        resetRenderingSettings={resetRenderingSettings}
      />
    </I18nProvider>
  );
}
