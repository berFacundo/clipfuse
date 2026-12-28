export const es = {
  app: {
    subtitle: "Uní tus videos y música en un solo paso",
  },
  header: {
    newProject: "Nuevo proyecto",
    newProjectAria: "Empezar un nuevo proyecto",
    settings: "Ajustes",
    settingsAria: "Abrir ajustes",
  },
  videoPanel: {
    title: "Videos",
    count: (n: number) => (n === 1 ? "1 video" : `${n} videos`),
    total: (dur: string) => `Total: ${dur}`,
    addVideos: "Agregar videos",
    addFolder: "Agregar carpeta",
    shuffle: "Mezclar orden",
    shuffleAria: "Mezclar orden de videos",
    clear: "Limpiar",
    clearAria: "Quitar todos los videos",
    loading: "Cargando videos y miniaturas...",
    emptyTitle: "Arrastrá tus videos acá",
    emptySubtitle:
      "O usá los botones de arriba para elegir archivos sueltos o una carpeta completa.",
    dropOverlay: "Soltá los videos para agregarlos",
    dragHandleAria: (name: string) => `Arrastrar para reordenar ${name}`,
    previewAlt: (name: string) => `Vista previa de ${name}`,
    moveUpAria: (name: string) => `Subir ${name}`,
    moveDownAria: (name: string) => `Bajar ${name}`,
    removeAria: (name: string) => `Quitar ${name}`,
    listAria: "Lista de videos",
  },
  musicPanel: {
    title: "Música",
    count: (n: number) => (n === 1 ? "1 canción" : `${n} canciones`),
    total: (dur: string) => `Total: ${dur}`,
    addSongs: "Agregar canciones",
    shuffle: "Mezclar orden",
    shuffleAria: "Mezclar orden de canciones",
    clear: "Limpiar",
    clearAria: "Quitar todas las canciones",
    loading: "Cargando canciones y duraciones...",
    emptyTitle: "Arrastrá tus canciones acá",
    emptySubtitle: "O hacé clic en Agregar canciones para elegir la música de fondo.",
    dropOverlay: "Soltá las canciones para agregarlas",
    dragHandleAria: (name: string) => `Arrastrar para reordenar ${name}`,
    moveUpAria: (name: string) => `Subir ${name}`,
    moveDownAria: (name: string) => `Bajar ${name}`,
    removeAria: (name: string) => `Quitar ${name}`,
    listAria: "Lista de canciones",
  },
  settingsPanel: {
    asideAria: "Opciones y exportación",
    optionsTitle: "Opciones",
    videosDurationLabel: (dur: string) => `Videos: ${dur}`,
    musicDurationLabel: (dur: string) => `Música: ${dur}`,
    hintLoopVideos:
      "Los videos se repetirán automáticamente hasta cubrir toda la música.",
    hintCutMusic: "La música bajará suavemente al finalizar el último video.",
    finalDurationTitle: "Duración del video final",
    durationLoopOption: "Repetir videos en bucle hasta terminar la música",
    durationCutOption: "Cortar música con bajada suave al terminar los videos",
    transitionTitle: "Transición entre videos",
    transitionFade: "Fundido suave",
    transitionFadeBlack: "Fundido a negro",
    transitionSlide: "Deslizar",
    transitionNone: "Sin transición",
    transitionDurationTitle: "Duración de la transición",
    qualityTitle: "Calidad del video",
    qualityStandardTitle: "1080p Estándar",
    qualityStandardHint: "Equilibrio ideal para YouTube",
    qualityHighTitle: "1080p Alta",
    qualityHighHint: "Máxima nitidez de imagen",
    qualityFastTitle: "720p Rápido",
    qualityFastHint: "Archivo más liviano y rápido",
    advancedTitle: "Ajustes avanzados de renderizado",
    advancedBadge: "Avanzado",
    resolutionLabel: "Resolución",
    resolutionCustom: "Personalizada (Ancho × Alto)",
    widthLabel: "Ancho (px)",
    heightLabel: "Alto (px)",
    fpsLabel: "FPS",
    fpsOption: (fps: number) => `${fps} FPS`,
    encoderLabel: "Codificador / Método",
    encoderAuto: "Automático (GPU/CPU)",
    encoderCpu: "CPU (x264)",
    encoderNvenc: "NVENC (NVIDIA)",
    encoderQsv: "QuickSync (Intel)",
    encoderAmf: "AMF (AMD)",
    crfLabel: "Compresión (CRF)",
    crfValueLabel: (crf: number, quality: string) => `CRF ${crf} · ${quality}`,
    crfVeryHigh: "Muy alta",
    crfHigh: "Alta",
    crfStandard: "Estándar",
    crfLight: "Liviana",
    crfMinHint: "Mayor calidad (14)",
    crfMaxHint: "Más liviano (30)",
    presetLabel: "Preset de codificación",
    presetUltrafast: "ultrafast (más rápido)",
    presetVeryfast: "veryfast (recomendado)",
    presetFast: "fast (equilibrado)",
    presetMedium: "medium (mejor compresión)",
    presetSlow: "slow (máxima compresión)",
    audioBitrateLabel: "Audio (bitrate)",
    audioCrossfadeLabel: "Crossfade entre canciones",
    extraTitle: "Ajustes extra",
    normalizeToggle: "Igualar volumen y unir canciones suavemente",
    chaptersToggle: "Crear archivo de capítulos para YouTube (.txt)",
    exportButton: "Exportar video",
    disabledLoading: "Esperá un momento mientras se cargan los archivos...",
    disabledBoth: "Agregá videos y al menos una canción para exportar.",
    disabledNoVideos: "Agregá al menos un video para poder exportar.",
    disabledNoAudios: "Agregá al menos una canción para poder exportar.",
  },
  profiles: {
    triggerAria: "Seleccionar o guardar perfil",
    customLabel: "Personalizado",
    builtInHeader: "Perfiles integrados",
    myProfilesHeader: "Mis perfiles",
    builtInStandard1080p: "Estándar 1080p",
    builtInHigh1080p: "Alta calidad 1080p",
    builtInFast720p: "Rápido 720p",
    updateNamed: (name: string) => `Actualizar «${name}»`,
    saveCurrent: "Guardar perfil actual",
    namePlaceholder: "Nombre del perfil...",
    nameAria: "Nombre del nuevo perfil",
    cancel: "Cancelar",
    save: "Guardar",
    deleteAria: (name: string) => `Eliminar perfil ${name}`,
  },
  exportModal: {
    preparingTitle: "Preparando todo...",
    encodingTitle: "Creando tu video...",
    doNotClose: "No cierres la aplicación hasta que termine.",
    timeLeft: (eta: string) => `Tiempo restante: ${eta}`,
    cancel: "Cancelar",
    cancelling: "Cancelando...",
    doneTitle: "¡Tu video está listo!",
    chaptersSavedNote:
      "También se guardó el archivo de capítulos para YouTube (.txt) en la misma carpeta.",
    openFolder: "Abrir carpeta del video",
    close: "Cerrar",
    cancelledTitle: "Exportación cancelada",
    cancelledBody: "Se detuvo el proceso y no quedó ningún archivo incompleto.",
    back: "Volver",
    errorTitle: "No se pudo crear el video",
    errorFallback: "Ocurrió un problema inesperado. Probá nuevamente.",
  },
  resetModal: {
    title: "¿Empezar un proyecto nuevo?",
    body: (videos: number, audios: number) =>
      `Se van a quitar ${videos === 1 ? "1 video" : `${videos} videos`} y ${
        audios === 1 ? "1 canción" : `${audios} canciones`
      } de las listas. Tus archivos originales no se borran.`,
    cancel: "Cancelar",
    confirm: "Empezar de cero",
  },
  settingsModal: {
    title: "Ajustes",
    closeAria: "Cerrar ajustes",
    searchPlaceholder: "Buscar en la configuración",
    clearSearchAria: "Limpiar búsqueda",
    searchResultsTitle: (query: string) => `Resultados para «${query}»`,
    noResultsTitle: "No se encontraron ajustes",
    noResultsSubtitle: "Probá con otra palabra clave.",
    categories: {
      general: "General",
      appearance: "Apariencia",
      rendering: "Renderizado",
      about: "Acerca de",
    },
    resetPageTitle: "Restablecer esta página a los valores predeterminados",
    resetPageDescription: "Tus perfiles guardados no se modifican.",
    resetPageButton: "Restablecer",
    resetPageDone: "Se restablecieron los ajustes de esta página.",
    general: {
      languageSection: "Idioma",
      languageTitle: "Idioma de la aplicación",
      languageDescription:
        "Se aplica al instante en toda la interfaz sin reiniciar ClipFuse.",
      languageKeywords: "idioma lenguaje español inglés language",
      startupSection: "Sesión",
      startupTitle: "Sesión al abrir ClipFuse",
      startupDescription:
        "Elegí si querés recuperar tu lista de videos y canciones al volver a abrir la app.",
      startupResume: "Continuar donde lo dejé",
      startupFresh: "Empezar desde cero",
      startupKeywords: "sesión cerrar abrir continuar recordar reiniciar",
    },
    appearance: {
      themeSection: "Tema visual",
      themeTitle: "Tema",
      themeDescription: "Elegí el estilo visual que te resulte más cómodo.",
      themeLight: "Claro",
      themeDark: "Oscuro",
      themeKeywords: "apariencia tema claro oscuro color modo",
    },
    rendering: {
      advancedSection: "Calidad de video avanzada",
      advancedTitle: "Modo avanzado de calidad de video",
      advancedDescriptionOn:
        "Mostrando controles detallados de resolución, fluidez, codificador, compresión y audio en el panel principal.",
      advancedDescriptionOff:
        "Modo simple activo: elegí perfiles listos sin configuraciones técnicas.",
      advancedKeywords:
        "avanzado renderizado calidad resolución fps codificador crf preset bitrate audio",
    },
    about: {
      versionSection: "Información",
      versionLabel: (version: string) => `Versión ${version}`,
      copyButton: "Copiar",
      copiedButton: "Copiado",
      copyAria: "Copiar información de versión y sistema",
      copyKeywords: "versión sistema compilación copiar",
      updatesSection: "Actualizaciones",
      updatesTitle: "Buscar actualizaciones",
      statusIdle: "Comprobá si hay una nueva versión en GitHub Releases.",
      statusChecking: "Buscando actualizaciones...",
      statusUpToDate: (version: string) =>
        `Tenés la última versión instalada (v${version}).`,
      statusAvailable: (version: string) => `Nueva versión disponible: v${version}`,
      statusNoReleases: "Todavía no hay versiones publicadas en GitHub.",
      statusOffline: "No se pudo conectar. Verificá tu conexión a internet.",
      statusRateLimited:
        "Demasiadas consultas seguidas. Probá nuevamente en unos minutos.",
      statusError: "No se pudo comprobar si hay actualizaciones.",
      statusDownloading: (percent: number | null) =>
        percent === null
          ? "Descargando actualización..."
          : `Descargando actualización (${Math.round(percent)}%)...`,
      statusReadyToInstall: (version: string) =>
        `Versión v${version} descargada y lista para instalar.`,
      checkButton: "Buscar actualizaciones",
      downloadInstallButton: "Descargar e instalar",
      installNowButton: "Instalar ahora",
      viewReleaseButton: "Ver versión",
      autoUpdateTitle: "Descargar actualizaciones automáticamente",
      autoUpdateDescription:
        "Se comprueban y descargan en segundo plano; se aplican al reiniciar.",
      whatsNewTitle: "Novedades",
      whatsNewDescription: "Ver las notas de la última versión publicada en GitHub.",
      whatsNewButton: "Ver notas",
      releaseNotesClose: "Cerrar",
      releaseNotesTitle: (version: string) => `Novedades de v${version}`,
      githubSection: "GitHub",
      starTitle: "Dar una estrella en GitHub",
      starDescription: "Apoyá el proyecto en github.com/berFacundo/clipfuse.",
      bugTitle: "Informar un error",
      bugDescription: "Abrí un reporte con tu versión y sistema precompletados.",
      bugIssueTitle: (version: string) => `[Bug] v${version}: `,
      bugIssueBody: (name: string, version: string, os: string, arch: string) =>
        `### Descripción del problema\nContanos qué pasó y cómo reproducirlo.\n\n### Información del sistema\n- **App:** ${name} v${version}\n- **Sistema:** ${os} (${arch})\n`,
      openSourceSection: "Código abierto",
      ffmpegDesc: "Motor de video y audio (compilaciones de gyan.dev)",
      tauriDesc: "Framework de escritorio liviano y seguro",
      lucideDesc: "Íconos vectoriales de código abierto",
      thirdPartyTitle: "Bibliotecas de terceros",
      thirdPartyDescription: "Dependencias principales de interfaz y backend",
      openLinkAria: (name: string) => `Abrir ${name} en el navegador`,
      aboutKeywords:
        "acerca versión actualizaciones github error bug ffmpeg tauri lucide licencias código abierto",
      libReactDesc: "Biblioteca de interfaz de usuario",
      libViteDesc: "Herramienta de compilación y desarrollo",
      libTailwindDesc: "Sistema de estilos utilitarios",
      libDndKitDesc: "Reordenamiento por arrastrar y soltar",
      libTypeScriptDesc: "Tipado estático para JavaScript",
      libSerdeDesc: "Serialización y deserialización en Rust",
      libTokioDesc: "Motor asíncrono para Rust",
      libReqwestDesc: "Cliente HTTP para comprobar actualizaciones",
      libResvgDesc: "Renderizado vectorial de íconos",
    },
  },
  dialogs: {
    selectVideos: "Seleccionar videos",
    videosFilter: "Videos",
    selectVideoFolder: "Seleccionar carpeta con videos",
    selectSongs: "Seleccionar canciones",
    songsFilter: "Canciones",
    saveVideoTitle: "Guardar video final",
    mp4Filter: "Video MP4",
    defaultOutputName: "ClipFuse_video.mp4",
  },
  notices: {
    desktopRequiredFiles:
      "Abrí ClipFuse como aplicación de escritorio para elegir archivos.",
    desktopRequiredFolder:
      "Abrí ClipFuse como aplicación de escritorio para elegir una carpeta.",
    desktopRequiredSongs:
      "Abrí ClipFuse como aplicación de escritorio para elegir canciones.",
    desktopRequiredExport:
      "Abrí ClipFuse como aplicación de escritorio para exportar el video.",
    noVideosInFolder:
      "No se encontraron videos compatibles en la carpeta seleccionada.",
    noCompatibleDropped:
      "No se encontraron videos ni canciones compatibles en lo que arrastraste.",
    unsupportedSkipped: (n: number) =>
      n === 1
        ? "Se omitió 1 archivo que no es compatible."
        : `Se omitieron ${n} archivos que no son compatibles.`,
    failedVideosCount: (n: number) =>
      `No se pudieron agregar ${n} videos porque están dañados o no son compatibles.`,
    failedAudiosCount: (n: number) =>
      `No se pudieron agregar ${n} canciones porque están dañadas o no son compatibles.`,
    sessionRestoredSkipped: (n: number) =>
      n === 1
        ? "Se restauró tu sesión anterior (se omitió 1 archivo que ya no estaba disponible)."
        : `Se restauró tu sesión anterior (se omitieron ${n} archivos que ya no estaban disponibles).`,
    closeNoticeAria: "Cerrar aviso",
    openFolderFailed: "No se pudo abrir la carpeta del video.",
  },
  eta: {
    calculating: "Calculando tiempo restante...",
    lessThanFive: "Menos de 5 segundos",
    seconds: (n: number) => `Quedan ~${n} s`,
    minutes: (m: number, s: number) =>
      s > 0 ? `Quedan ~${m} min ${s} s` : `Quedan ~${m} min`,
    hours: (h: number, m: number) =>
      m > 0 ? `Quedan ~${h} h ${m} min` : `Quedan ~${h} h`,
  },
  errors: {
    exportInProgress: "Ya hay una exportación en curso.",
    sidecarMissing:
      "Falta un componente necesario de la aplicación. Reinstalá ClipFuse.",
    videoNotFound: (name: string) => `No se encontró el video «${name}».`,
    audioNotFound: (name: string) => `No se encontró la canción «${name}».`,
    fileCorrupt: (name: string) =>
      `No se pudo abrir «${name}». Es posible que el archivo esté dañado o no sea compatible.`,
    noVideoStream: (name: string) =>
      `El archivo «${name}» no contiene imagen de video.`,
    noAudioStream: (name: string) =>
      `El archivo «${name}» no contiene sonido.`,
    invalidDuration: (name: string) =>
      `No se pudo obtener la duración de «${name}». Es posible que esté dañado.`,
    noVideos: "Agregá al menos un video para exportar.",
    noAudios: "Agregá al menos una canción para exportar.",
    folderOpenFailed: "No se pudo abrir la carpeta seleccionada.",
    exportFailed:
      "No se pudo terminar de crear el video. Verificá que los archivos sigan disponibles y que haya espacio libre en el disco.",
    chaptersWriteFailed: "No se pudo guardar el archivo de capítulos.",
    processInterrupted: "El proceso fue interrumpido.",
    updateDownloadFailed:
      "No se pudo descargar la actualización. Probá nuevamente.",
    updateInstallFailed:
      "No se pudo iniciar el instalador de la actualización.",
    updateInvalidSource: "El origen de la actualización no es válido.",
    openLinkFailed: "No se pudo abrir el enlace en el navegador.",
  },
};

type DeepWiden<T> = T extends (...args: infer A) => infer R
  ? (...args: A) => R extends string ? string : R
  : T extends string
    ? string
    : T extends object
      ? { [K in keyof T]: DeepWiden<T[K]> }
      : T;

export type TranslationDictionary = DeepWiden<typeof es>;
