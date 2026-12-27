import { Film, Music, SlidersHorizontal } from "lucide-react";
import { AppLogo } from "./components/AppLogo";
import { APP_NAME, APP_SUBTITLE } from "./constants/app";

export default function App() {
  return (
    <div className="flex h-screen flex-col bg-slate-50 text-slate-900">
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-3.5">
        <div className="flex items-center gap-3">
          <AppLogo size={36} className="shrink-0 drop-shadow-sm" />
          <div>
            <h1 className="text-lg font-bold leading-tight tracking-tight text-slate-900">
              {APP_NAME}
            </h1>
            <p className="text-sm text-slate-600">{APP_SUBTITLE}</p>
          </div>
        </div>
        <span className="rounded-full bg-indigo-50 px-3 py-1 text-sm font-medium text-indigo-700">
          Fase 1 lista
        </span>
      </header>

      <main className="grid min-h-0 flex-1 grid-cols-1 gap-4 p-4 lg:grid-cols-[1fr_1fr_340px]">
        <section className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2.5">
            <Film className="h-5 w-5 text-indigo-600" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-900">Videos</h2>
          </div>
          <div className="flex flex-1 flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center">
            <p className="text-sm font-medium text-slate-700">
              Acá vas a poder arrastrar tus videos cortos.
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Disponible en la siguiente etapa.
            </p>
          </div>
        </section>

        <section className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2.5">
            <Music className="h-5 w-5 text-pink-600" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-900">Música</h2>
          </div>
          <div className="flex flex-1 flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center">
            <p className="text-sm font-medium text-slate-700">
              Acá vas a poder agregar las canciones de fondo.
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Disponible en la siguiente etapa.
            </p>
          </div>
        </section>

        <aside className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <div className="mb-4 flex items-center gap-2.5">
              <SlidersHorizontal className="h-5 w-5 text-slate-700" aria-hidden="true" />
              <h2 className="text-base font-semibold text-slate-900">Opciones</h2>
            </div>
            <p className="text-sm text-slate-600">
              Elegí cómo unir tus clips, el tipo de transición y la calidad del video final.
            </p>
          </div>

          <div className="mt-6">
            <button
              type="button"
              disabled
              className="h-11 w-full cursor-not-allowed rounded-xl bg-slate-200 px-4 text-base font-semibold text-slate-500"
            >
              Exportar video
            </button>
            <p className="mt-2 text-center text-sm text-slate-500">
              Agregá videos y canciones para empezar.
            </p>
          </div>
        </aside>
      </main>
    </div>
  );
}
