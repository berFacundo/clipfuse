import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ChevronDown,
  ChevronUp,
  GripVertical,
  Loader2,
  Music,
  Plus,
  Shuffle,
  Trash2,
  Upload,
} from "lucide-react";
import type { RefObject } from "react";
import { useTranslation } from "../i18n";
import type { AudioItem } from "../types/media";
import { formatDuration } from "../utils/format";

interface MusicPanelProps {
  containerRef?: RefObject<HTMLElement | null>;
  audios: AudioItem[];
  totalDurationSecs: number;
  isLoading: boolean;
  isDragOver: boolean;
  onAddAudios: () => void;
  onShuffle: () => void;
  onClear: () => void;
  onMove: (fromIndex: number, toIndex: number) => void;
  onRemove: (id: string) => void;
  onFileDragOverChange?: (over: boolean) => void;
  onNativeFilesDrop?: (files: FileList) => void;
}

interface SortableAudioRowProps {
  item: AudioItem;
  index: number;
  total: number;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove: () => void;
}

function SortableAudioRow({
  item,
  index,
  total,
  onMoveUp,
  onMoveDown,
  onRemove,
}: SortableAudioRowProps) {
  const { t } = useTranslation();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={`flex items-center gap-2.5 rounded-xl border p-2.5 transition-shadow ${
        isDragging
          ? "z-10 border-pink-400 bg-pink-50 shadow-lg dark:border-pink-500 dark:bg-slate-800"
          : "border-slate-200 bg-slate-50/80 hover:border-slate-300 dark:border-slate-700/80 dark:bg-slate-800/70 dark:hover:border-slate-600"
      }`}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={t.musicPanel.dragHandleAria(item.displayName)}
        className="flex h-10 w-8 shrink-0 cursor-grab items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-700 active:cursor-grabbing dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-200"
      >
        <GripVertical className="h-4 w-4" aria-hidden="true" />
      </button>

      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-pink-100 text-sm font-bold tabular-nums text-pink-800 dark:bg-pink-950/70 dark:text-pink-200">
        {index + 1}
      </span>

      <div className="min-w-0 flex-1">
        <p
          title={item.fileName}
          className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100"
        >
          {item.displayName}
        </p>
        <p className="mt-0.5 text-sm font-medium tabular-nums text-slate-600 dark:text-slate-300">
          {formatDuration(item.durationSecs)}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-0.5">
        <button
          type="button"
          onClick={onMoveUp}
          disabled={index === 0}
          aria-label={t.musicPanel.moveUpAria(item.displayName)}
          className="flex h-10 w-9 cursor-pointer items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-200/80 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
        >
          <ChevronUp className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onMoveDown}
          disabled={index === total - 1}
          aria-label={t.musicPanel.moveDownAria(item.displayName)}
          className="flex h-10 w-9 cursor-pointer items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-200/80 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
        >
          <ChevronDown className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onRemove}
          aria-label={t.musicPanel.removeAria(item.displayName)}
          className="flex h-10 w-9 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-red-100 hover:text-red-700 dark:text-slate-400 dark:hover:bg-red-950/60 dark:hover:text-red-300"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </li>
  );
}

export function MusicPanel({
  containerRef,
  audios,
  totalDurationSecs,
  isLoading,
  isDragOver,
  onAddAudios,
  onShuffle,
  onClear,
  onMove,
  onRemove,
  onFileDragOverChange,
  onNativeFilesDrop,
}: MusicPanelProps) {
  const { t } = useTranslation();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) {
      return;
    }
    const oldIndex = audios.findIndex((a) => a.id === active.id);
    const newIndex = audios.findIndex((a) => a.id === over.id);
    if (oldIndex !== -1 && newIndex !== -1) {
      onMove(oldIndex, newIndex);
    }
  };

  return (
    <section
      ref={containerRef}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) {
          e.preventDefault();
          onFileDragOverChange?.(true);
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          onFileDragOverChange?.(false);
        }
      }}
      onDrop={(e) => {
        if (e.dataTransfer.files.length > 0) {
          e.preventDefault();
          onFileDragOverChange?.(false);
          onNativeFilesDrop?.(e.dataTransfer.files);
        }
      }}
      aria-label={t.musicPanel.listAria}
      className={`relative flex min-h-0 flex-col rounded-2xl border bg-white p-4 shadow-sm transition-all dark:bg-slate-900 ${
        isDragOver
          ? "border-pink-500 ring-2 ring-pink-500/30 dark:border-pink-400"
          : "border-slate-200 dark:border-slate-800"
      }`}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-pink-100 text-pink-700 dark:bg-pink-950/70 dark:text-pink-300">
            <Music className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-bold leading-tight text-slate-900 dark:text-slate-50">
              {t.musicPanel.title}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {t.musicPanel.count(audios.length)}
            </p>
          </div>
        </div>

        <span className="rounded-full bg-slate-100 px-3 py-1 text-sm font-semibold tabular-nums text-slate-800 dark:bg-slate-800 dark:text-slate-200">
          {t.musicPanel.total(formatDuration(totalDurationSecs))}
        </span>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onAddAudios}
          disabled={isLoading}
          className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-pink-200 bg-pink-50 px-3.5 text-sm font-semibold text-pink-800 transition-colors hover:bg-pink-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-pink-800/80 dark:bg-pink-950/50 dark:text-pink-200 dark:hover:bg-pink-900/60"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{t.musicPanel.addSongs}</span>
        </button>

        {audios.length > 0 && (
          <div className="ml-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={onShuffle}
              disabled={audios.length < 2 || isLoading}
              aria-label={t.musicPanel.shuffleAria}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <Shuffle className="h-4 w-4" aria-hidden="true" />
              <span>{t.musicPanel.shuffle}</span>
            </button>
            <button
              type="button"
              onClick={onClear}
              disabled={isLoading}
              aria-label={t.musicPanel.clearAria}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl px-2.5 text-sm font-medium text-slate-600 transition-colors hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-300 dark:hover:bg-red-950/60 dark:hover:text-red-300"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>{t.musicPanel.clear}</span>
            </button>
          </div>
        )}
      </div>

      {isLoading && (
        <div
          role="status"
          className="mb-3 flex items-center gap-2.5 rounded-xl border border-pink-200 bg-pink-50 px-3.5 py-2.5 text-sm font-medium text-pink-800 dark:border-pink-800/70 dark:bg-pink-950/40 dark:text-pink-200"
        >
          <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
          <span>{t.musicPanel.loading}</span>
        </div>
      )}

      {audios.length === 0 ? (
        <div className="flex min-h-[220px] flex-1 flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center transition-colors dark:border-slate-700 dark:bg-slate-800/40">
          {isLoading ? (
            <div className="w-full max-w-sm space-y-2.5">
              {[0, 1, 2].map((row) => (
                <div
                  key={row}
                  className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-800"
                >
                  <div className="h-9 w-9 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-700" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3.5 w-2/3 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
                    <div className="h-3 w-1/4 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <>
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-pink-100 text-pink-600 dark:bg-pink-950/60 dark:text-pink-300">
                <Upload className="h-6 w-6" aria-hidden="true" />
              </div>
              <p className="text-base font-semibold text-slate-800 dark:text-slate-100">
                {t.musicPanel.emptyTitle}
              </p>
              <p className="mt-1 max-w-xs text-sm text-slate-600 dark:text-slate-300">
                {t.musicPanel.emptySubtitle}
              </p>
            </>
          )}
        </div>
      ) : (
        <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto pr-1">
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={audios.map((a) => a.id)}
              strategy={verticalListSortingStrategy}
            >
              <ul className="space-y-2">
                {audios.map((item, idx) => (
                  <SortableAudioRow
                    key={item.id}
                    item={item}
                    index={idx}
                    total={audios.length}
                    onMoveUp={() => onMove(idx, idx - 1)}
                    onMoveDown={() => onMove(idx, idx + 1)}
                    onRemove={() => onRemove(item.id)}
                  />
                ))}
              </ul>
            </SortableContext>
          </DndContext>
        </div>
      )}

      {isDragOver && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center rounded-2xl bg-pink-50/90 backdrop-blur-[1px] dark:bg-pink-950/85">
          <Upload className="mb-2 h-8 w-8 text-pink-600 dark:text-pink-300" aria-hidden="true" />
          <p className="text-base font-bold text-pink-900 dark:text-pink-100">
            {t.musicPanel.dropOverlay}
          </p>
        </div>
      )}
    </section>
  );
}
