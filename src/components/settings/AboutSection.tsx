import { useCallback, useEffect, useState } from "react";
import {
  BookOpen,
  Bug,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Film,
  Layers,
  Loader2,
  RefreshCw,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import { APP_NAME } from "../../constants/app";
import { useTranslation } from "../../i18n";
import { translateBackendError } from "../../i18n/errorCodes";
import {
  checkForUpdates,
  downloadAndPrepareUpdate,
  getAppInfo,
  installDownloadedUpdate,
  isTauriRuntime,
  listenUpdateDownloadProgress,
  openExternalUrl,
} from "../../services/tauriBridge";
import type {
  AppBuildInfo,
  AppSettings,
  UpdateCheckResult,
} from "../../types/media";
import { AppLogo } from "../AppLogo";
import { CollapsibleSettingRow } from "./CollapsibleSettingRow";
import { SettingGroup, SettingRow, SwitchControl } from "./SettingRow";

const REPO_URL = "https://github.com/berFacundo/clipfuse";
const RELEASES_LATEST_URL = "https://github.com/berFacundo/clipfuse/releases/latest";

const FALLBACK_APP_INFO: AppBuildInfo = {
  name: APP_NAME,
  version: "0.1.0",
  os: "Windows",
  arch: "x86_64",
};

interface AboutSectionProps {
  settings: AppSettings;
  onUpdateSetting: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
  onNotify: (message: string) => void;
  initialUpdateCheck?: UpdateCheckResult | null;
  filterIds?: Set<string>;
}

export function AboutSection({
  settings,
  onUpdateSetting,
  onNotify,
  initialUpdateCheck,
  filterIds,
}: AboutSectionProps) {
  const { t } = useTranslation();

  const [appInfo, setAppInfo] = useState<AppBuildInfo>(FALLBACK_APP_INFO);
  const [copied, setCopied] = useState(false);
  const [updateResult, setUpdateResult] = useState<UpdateCheckResult | null>(
    initialUpdateCheck ?? null
  );
  const [checking, setChecking] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadPercent, setDownloadPercent] = useState<number | null>(null);
  const [downloadedPath, setDownloadedPath] = useState<string | null>(
    initialUpdateCheck?.downloadedPath ?? null
  );
  const [notesModalOpen, setNotesModalOpen] = useState(false);

  const showAll = !filterIds;
  const showInfo = showAll || filterIds.has("aboutInfo");
  const showUpdates = showAll || filterIds.has("aboutUpdates");
  const showGithub = showAll || filterIds.has("aboutGithub");
  const showOpenSource = showAll || filterIds.has("aboutOpenSource");

  useEffect(() => {
    if (!isTauriRuntime()) {
      return;
    }
    let cancelled = false;
    getAppInfo()
      .then((info) => {
        if (!cancelled) {
          setAppInfo(info);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (initialUpdateCheck) {
      setUpdateResult(initialUpdateCheck);
      if (initialUpdateCheck.downloadedPath) {
        setDownloadedPath(initialUpdateCheck.downloadedPath);
      }
    }
  }, [initialUpdateCheck]);

  useEffect(() => {
    if (!isTauriRuntime()) {
      return;
    }
    let unlisten: (() => void) | undefined;
    let disposed = false;
    listenUpdateDownloadProgress((progress) => {
      if (!disposed) {
        setDownloadPercent(progress.percent ?? null);
      }
    })
      .then((fn) => {
        if (disposed) {
          fn();
        } else {
          unlisten = fn;
        }
      })
      .catch(() => {});

    return () => {
      disposed = true;
      unlisten?.();
    };
  }, []);

  const handleOpenLink = useCallback(
    async (url: string) => {
      try {
        await openExternalUrl(url);
      } catch (err) {
        onNotify(translateBackendError(err, t, t.errors.openLinkFailed));
      }
    },
    [onNotify, t]
  );

  const handleCopyInfo = useCallback(async () => {
    const text = `${appInfo.name} v${appInfo.version}\n${appInfo.os} (${appInfo.arch})`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify(text);
    }
  }, [appInfo, onNotify]);

  const handleCheckUpdates = useCallback(async () => {
    if (!isTauriRuntime()) {
      setUpdateResult({
        status: "offline",
        currentVersion: appInfo.version,
      });
      return;
    }
    setChecking(true);
    try {
      const result = await checkForUpdates();
      setUpdateResult(result);
      setDownloadedPath(result.downloadedPath ?? null);
    } catch {
      setUpdateResult({
        status: "error",
        currentVersion: appInfo.version,
      });
    } finally {
      setChecking(false);
    }
  }, [appInfo.version]);

  const handleDownloadAndInstall = useCallback(async () => {
    if (!updateResult?.assetUrl || !updateResult?.assetName) {
      await handleOpenLink(updateResult?.releaseUrl ?? RELEASES_LATEST_URL);
      return;
    }

    setDownloading(true);
    setDownloadPercent(0);
    try {
      const downloaded = await downloadAndPrepareUpdate(
        updateResult.assetUrl,
        updateResult.assetName,
        true
      );
      setDownloadedPath(downloaded.filePath);
      await installDownloadedUpdate(downloaded.filePath);
    } catch (err) {
      onNotify(translateBackendError(err, t, t.errors.updateDownloadFailed));
    } finally {
      setDownloading(false);
    }
  }, [handleOpenLink, onNotify, t, updateResult]);

  const handleInstallReady = useCallback(async () => {
    if (!downloadedPath) {
      return;
    }
    try {
      await installDownloadedUpdate(downloadedPath);
    } catch (err) {
      onNotify(translateBackendError(err, t, t.errors.updateInstallFailed));
    }
  }, [downloadedPath, onNotify, t]);

  const handleWhatsNew = useCallback(() => {
    if (updateResult?.releaseNotes) {
      setNotesModalOpen(true);
      return;
    }
    void handleOpenLink(updateResult?.releaseUrl ?? RELEASES_LATEST_URL);
  }, [handleOpenLink, updateResult]);

  const handleReportBug = useCallback(() => {
    const title = encodeURIComponent(t.settingsModal.about.bugIssueTitle(appInfo.version));
    const body = encodeURIComponent(
      t.settingsModal.about.bugIssueBody(
        appInfo.name,
        appInfo.version,
        appInfo.os,
        appInfo.arch
      )
    );
    void handleOpenLink(`${REPO_URL}/issues/new?title=${title}&body=${body}`);
  }, [appInfo, handleOpenLink, t]);

  const updateStatusText = (() => {
    if (checking) return t.settingsModal.about.statusChecking;
    if (downloading) return t.settingsModal.about.statusDownloading(downloadPercent);
    if (!updateResult) return t.settingsModal.about.statusIdle;
    if (
      downloadedPath &&
      updateResult.status === "updateAvailable" &&
      updateResult.latestVersion
    ) {
      return t.settingsModal.about.statusReadyToInstall(updateResult.latestVersion);
    }
    switch (updateResult.status) {
      case "upToDate":
        return t.settingsModal.about.statusUpToDate(
          updateResult.latestVersion ?? appInfo.version
        );
      case "updateAvailable":
        return t.settingsModal.about.statusAvailable(
          updateResult.latestVersion ?? ""
        );
      case "noReleases":
        return t.settingsModal.about.statusNoReleases;
      case "offline":
        return t.settingsModal.about.statusOffline;
      case "rateLimited":
        return t.settingsModal.about.statusRateLimited;
      case "error":
      default:
        return t.settingsModal.about.statusError;
    }
  })();

  const thirdPartyLibs = [
    { name: "React", license: "MIT", desc: t.settingsModal.about.libReactDesc },
    { name: "Vite", license: "MIT", desc: t.settingsModal.about.libViteDesc },
    { name: "Tailwind CSS", license: "MIT", desc: t.settingsModal.about.libTailwindDesc },
    { name: "@dnd-kit", license: "MIT", desc: t.settingsModal.about.libDndKitDesc },
    { name: "TypeScript", license: "Apache-2.0", desc: t.settingsModal.about.libTypeScriptDesc },
    { name: "Serde", license: "MIT / Apache-2.0", desc: t.settingsModal.about.libSerdeDesc },
    { name: "Tokio", license: "MIT", desc: t.settingsModal.about.libTokioDesc },
    { name: "Reqwest", license: "MIT / Apache-2.0", desc: t.settingsModal.about.libReqwestDesc },
    { name: "@resvg/resvg-js", license: "MPL-2.0", desc: t.settingsModal.about.libResvgDesc },
  ];

  return (
    <div className="space-y-6">
      {showInfo && (
        <>
          {/* Brand Hero */}
          <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-gradient-to-b from-indigo-50/70 to-white px-6 py-7 text-center dark:border-slate-700/80 dark:from-indigo-950/40 dark:to-slate-900">
            <AppLogo size={60} className="mb-3 drop-shadow-sm" />
            <h3 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              {APP_NAME}
            </h3>
            <p className="mt-1 max-w-md text-sm text-slate-600 dark:text-slate-300">
              {t.app.subtitle}
            </p>
          </div>

          {/* Version Card */}
          <SettingGroup title={t.settingsModal.about.versionSection}>
            <SettingRow
              icon={<AppLogo size={24} />}
              accent="indigo"
              title={`${appInfo.name} · ${t.settingsModal.about.versionLabel(appInfo.version)}`}
              description={`${appInfo.os} · ${appInfo.arch}`}
              control={
                <button
                  type="button"
                  onClick={handleCopyInfo}
                  aria-label={t.settingsModal.about.copyAria}
                  className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-800 transition-colors hover:border-slate-400 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-slate-500 dark:hover:bg-slate-700 dark:hover:text-white"
                >
                  {copied ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                      <span>{t.settingsModal.about.copiedButton}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" aria-hidden="true" />
                      <span>{t.settingsModal.about.copyButton}</span>
                    </>
                  )}
                </button>
              }
            />
          </SettingGroup>
        </>
      )}

      {showUpdates && (
        <SettingGroup title={t.settingsModal.about.updatesSection}>
          <div className="space-y-2.5">
            <SettingRow
              icon={
                checking || downloading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : updateResult?.status === "updateAvailable" ? (
                  <Download className="h-5 w-5" />
                ) : (
                  <RefreshCw className="h-5 w-5" />
                )
              }
              accent={
                updateResult?.status === "updateAvailable" ? "emerald" : "indigo"
              }
              title={t.settingsModal.about.updatesTitle}
              description={updateStatusText}
              control={
                <div className="flex flex-wrap items-center justify-end gap-2">
                  {updateResult?.status === "updateAvailable" && downloadedPath ? (
                    <button
                      type="button"
                      onClick={handleInstallReady}
                      className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white transition-colors hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-600"
                    >
                      <Download className="h-4 w-4" aria-hidden="true" />
                      <span>{t.settingsModal.about.installNowButton}</span>
                    </button>
                  ) : updateResult?.status === "updateAvailable" ? (
                    <>
                      <button
                        type="button"
                        onClick={handleDownloadAndInstall}
                        disabled={downloading}
                        className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-indigo-500 dark:hover:bg-indigo-600"
                      >
                        <Download className="h-4 w-4" aria-hidden="true" />
                        <span>{t.settingsModal.about.downloadInstallButton}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void handleOpenLink(
                            updateResult.releaseUrl ?? RELEASES_LATEST_URL
                          )
                        }
                        className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                      >
                        <span>{t.settingsModal.about.viewReleaseButton}</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={handleCheckUpdates}
                      disabled={checking || downloading}
                      className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-800 transition-colors hover:border-slate-400 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-slate-500 dark:hover:bg-slate-700 dark:hover:text-white"
                    >
                      <RefreshCw
                        className={`h-4 w-4 ${checking ? "animate-spin" : ""}`}
                        aria-hidden="true"
                      />
                      <span>{t.settingsModal.about.checkButton}</span>
                    </button>
                  )}
                </div>
              }
            />

            {downloading && (
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-2.5 dark:border-indigo-500/30 dark:bg-indigo-950/30">
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-indigo-200 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-indigo-600 transition-all duration-200 dark:bg-indigo-400"
                    style={{ width: `${Math.min(100, Math.max(5, downloadPercent ?? 5))}%` }}
                  />
                </div>
              </div>
            )}

            <SettingRow
              icon={<Download className="h-5 w-5" />}
              accent="slate"
              title={t.settingsModal.about.autoUpdateTitle}
              description={t.settingsModal.about.autoUpdateDescription}
              control={
                <SwitchControl
                  checked={settings.autoDownloadUpdates}
                  onChange={() =>
                    onUpdateSetting(
                      "autoDownloadUpdates",
                      !settings.autoDownloadUpdates
                    )
                  }
                  ariaLabel={t.settingsModal.about.autoUpdateTitle}
                />
              }
            />

            <SettingRow
              icon={<FileText className="h-5 w-5" />}
              accent="amber"
              title={t.settingsModal.about.whatsNewTitle}
              description={t.settingsModal.about.whatsNewDescription}
              onClick={handleWhatsNew}
              ariaLabel={t.settingsModal.about.whatsNewTitle}
              control={
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-700 dark:text-indigo-300">
                  <span>{t.settingsModal.about.whatsNewButton}</span>
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </span>
              }
            />
          </div>
        </SettingGroup>
      )}

      {showGithub && (
        <SettingGroup title={t.settingsModal.about.githubSection}>
          <SettingRow
            icon={<Star className="h-5 w-5" />}
            accent="amber"
            title={t.settingsModal.about.starTitle}
            description={t.settingsModal.about.starDescription}
            onClick={() => void handleOpenLink(REPO_URL)}
            ariaLabel={t.settingsModal.about.openLinkAria("GitHub")}
            control={
              <ExternalLink
                className="h-4 w-4 text-slate-500 dark:text-slate-300"
                aria-hidden="true"
              />
            }
          />
          <SettingRow
            icon={<Bug className="h-5 w-5" />}
            accent="red"
            title={t.settingsModal.about.bugTitle}
            description={t.settingsModal.about.bugDescription}
            onClick={handleReportBug}
            ariaLabel={t.settingsModal.about.bugTitle}
            control={
              <ExternalLink
                className="h-4 w-4 text-slate-500 dark:text-slate-300"
                aria-hidden="true"
              />
            }
          />
        </SettingGroup>
      )}

      {showOpenSource && (
        <SettingGroup title={t.settingsModal.about.openSourceSection}>
          <SettingRow
            icon={<Film className="h-5 w-5" />}
            accent="emerald"
            title="FFmpeg"
            description={t.settingsModal.about.ffmpegDesc}
            onClick={() => void handleOpenLink("https://ffmpeg.org")}
            ariaLabel={t.settingsModal.about.openLinkAria("FFmpeg")}
            control={
              <ExternalLink
                className="h-4 w-4 text-slate-500 dark:text-slate-300"
                aria-hidden="true"
              />
            }
          />
          <SettingRow
            icon={<Layers className="h-5 w-5" />}
            accent="indigo"
            title="Tauri"
            description={t.settingsModal.about.tauriDesc}
            onClick={() => void handleOpenLink("https://tauri.app")}
            ariaLabel={t.settingsModal.about.openLinkAria("Tauri")}
            control={
              <ExternalLink
                className="h-4 w-4 text-slate-500 dark:text-slate-300"
                aria-hidden="true"
              />
            }
          />
          <SettingRow
            icon={<Sparkles className="h-5 w-5" />}
            accent="pink"
            title="Lucide Icons"
            description={t.settingsModal.about.lucideDesc}
            onClick={() => void handleOpenLink("https://lucide.dev")}
            ariaLabel={t.settingsModal.about.openLinkAria("Lucide Icons")}
            control={
              <ExternalLink
                className="h-4 w-4 text-slate-500 dark:text-slate-300"
                aria-hidden="true"
              />
            }
          />

          <CollapsibleSettingRow
            icon={<BookOpen className="h-5 w-5" />}
            title={t.settingsModal.about.thirdPartyTitle}
            description={t.settingsModal.about.thirdPartyDescription}
          >
            <ul className="divide-y divide-slate-200 dark:divide-slate-700/70">
              {thirdPartyLibs.map((lib) => (
                <li
                  key={lib.name}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {lib.name}
                    </p>
                    <p className="text-sm text-slate-600 dark:text-slate-300">
                      {lib.desc}
                    </p>
                  </div>
                  <span className="rounded-lg bg-slate-200/80 px-2.5 py-0.5 text-sm font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    {lib.license}
                  </span>
                </li>
              ))}
            </ul>
          </CollapsibleSettingRow>
        </SettingGroup>
      )}

      {notesModalOpen && updateResult?.releaseNotes && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setNotesModalOpen(false);
            }
          }}
        >
          <div className="flex max-h-[80vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
              <h4 className="text-base font-bold text-slate-900 dark:text-slate-50">
                {t.settingsModal.about.releaseNotesTitle(
                  updateResult.latestVersion ?? appInfo.version
                )}
              </h4>
              <button
                type="button"
                onClick={() => setNotesModalOpen(false)}
                aria-label={t.settingsModal.about.releaseNotesClose}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto px-5 py-4">
              <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                {updateResult.releaseNotes}
              </pre>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3 dark:border-slate-800">
              <button
                type="button"
                onClick={() =>
                  void handleOpenLink(
                    updateResult.releaseUrl ?? RELEASES_LATEST_URL
                  )
                }
                className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 text-sm font-medium text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                <span>{t.settingsModal.about.viewReleaseButton}</span>
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setNotesModalOpen(false)}
                className="inline-flex h-10 cursor-pointer items-center justify-center rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600"
              >
                {t.settingsModal.about.releaseNotesClose}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
