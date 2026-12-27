import { useCallback, useMemo, useState } from "react";
import { Info, X } from "lucide-react";
import { ExportModal } from "./components/ExportModal";
import { Header } from "./components/Header";
import { MusicPanel } from "./components/MusicPanel";
import { SettingsPanel } from "./components/SettingsPanel";
import { VideoPanel } from "./components/VideoPanel";
import { useSettings } from "./hooks/useSettings";
import {
  INITIAL_EXPORT_MODAL_STATE,
  type AudioItem,
  type ExportModalState,
  type VideoItem,
} from "./types/media";
import { computeTotalAudioDuration, computeTotalVideoDuration } from "./utils/format";
import { moveItemByIndex, shuffleArray } from "./utils/list";

export default function App() {
  const { settings, updateSetting, toggleDarkMode } = useSettings();

  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [audios, setAudios] = useState<AudioItem[]>([]);
  const [loadingVideos] = useState(false);
  const [loadingAudios] = useState(false);
  const [videoDragOver, setVideoDragOver] = useState(false);
  const [audioDragOver, setAudioDragOver] = useState(false);
  const [exportState, setExportState] = useState<ExportModalState>(INITIAL_EXPORT_MODAL_STATE);
  const [notice, setNotice] = useState<string | null>(null);

  const totalVideoSecs = useMemo(
    () =>
      computeTotalVideoDuration(videos, settings.transition, settings.transitionDuration),
    [videos, settings.transition, settings.transitionDuration]
  );

  const totalAudioSecs = useMemo(() => computeTotalAudioDuration(audios), [audios]);

  const isExporting =
    exportState.stage === "preparing" || exportState.stage === "encoding";

  // Wired to Tauri native dialogs and backend commands in Phase 4
  const showPendingIntegrationNotice = useCallback(() => {
    setNotice(
      "La conexión con el selector de archivos y la exportación se activará en la siguiente etapa."
    );
  }, []);

  const handleAddVideos = useCallback(() => {
    showPendingIntegrationNotice();
  }, [showPendingIntegrationNotice]);

  const handleAddVideoFolder = useCallback(() => {
    showPendingIntegrationNotice();
  }, [showPendingIntegrationNotice]);

  const handleAddAudios = useCallback(() => {
    showPendingIntegrationNotice();
  }, [showPendingIntegrationNotice]);

  const handleNativeFilesDrop = useCallback(
    (_files: FileList) => {
      showPendingIntegrationNotice();
    },
    [showPendingIntegrationNotice]
  );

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

  const handleClearAudios = useCallback(() => {
    setAudios([]);
  }, []);

  const handleMoveAudio = useCallback((fromIndex: number, toIndex: number) => {
    setAudios((prev) => moveItemByIndex(prev, fromIndex, toIndex));
  }, []);

  const handleRemoveAudio = useCallback((id: string) => {
    setAudios((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleExport = useCallback(() => {
    if (videos.length === 0 || audios.length === 0) {
      return;
    }
    showPendingIntegrationNotice();
  }, [videos.length, audios.length, showPendingIntegrationNotice]);

  const handleCancelExport = useCallback(() => {
    setExportState((prev) => ({ ...prev, isCancelling: true }));
  }, []);

  const handleOpenOutputFolder = useCallback(() => {
    showPendingIntegrationNotice();
  }, [showPendingIntegrationNotice]);

  const handleCloseExportModal = useCallback(() => {
    setExportState(INITIAL_EXPORT_MODAL_STATE);
  }, []);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-100 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      <Header darkMode={settings.darkMode} onToggleDarkMode={toggleDarkMode} />

      {notice && (
        <div
          role="status"
          className="mx-4 mt-3 flex shrink-0 items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm font-medium text-indigo-900 dark:border-indigo-800/80 dark:bg-indigo-950/60 dark:text-indigo-100"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <Info className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-300" aria-hidden="true" />
            <span className="truncate">{notice}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Cerrar aviso"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-indigo-700 hover:bg-indigo-100 dark:text-indigo-200 dark:hover:bg-indigo-900/60"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      <main className="grid min-h-0 flex-1 grid-cols-1 gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_370px]">
        <VideoPanel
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
          onFileDragOverChange={setVideoDragOver}
          onNativeFilesDrop={handleNativeFilesDrop}
        />

        <MusicPanel
          audios={audios}
          totalDurationSecs={totalAudioSecs}
          isLoading={loadingAudios}
          isDragOver={audioDragOver}
          onAddAudios={handleAddAudios}
          onClear={handleClearAudios}
          onMove={handleMoveAudio}
          onRemove={handleRemoveAudio}
          onFileDragOverChange={setAudioDragOver}
          onNativeFilesDrop={handleNativeFilesDrop}
        />

        <SettingsPanel
          settings={settings}
          videoCount={videos.length}
          audioCount={audios.length}
          totalVideoSecs={totalVideoSecs}
          totalAudioSecs={totalAudioSecs}
          isLoadingMedia={loadingVideos || loadingAudios}
          isExporting={isExporting}
          onUpdateSetting={updateSetting}
          onExport={handleExport}
        />
      </main>

      <ExportModal
        state={exportState}
        onCancel={handleCancelExport}
        onOpenFolder={handleOpenOutputFolder}
        onClose={handleCloseExportModal}
      />
    </div>
  );
}
