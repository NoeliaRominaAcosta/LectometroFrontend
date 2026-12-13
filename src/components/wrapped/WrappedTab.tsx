import React from 'react';
import { PlusCircle, Sparkles } from 'lucide-react';
import { CsvDropzone } from '../uploader/CsvDropzone';
import { StoryDeck } from '../stories/StoryDeck';

interface WrappedTabProps {
  selectedYear: number;
  yearOptions: number[];
  onChangeYear: (year: number) => void;
  wrappedMode: 'IMPORT' | 'DECK';
  onChangeMode: (mode: 'IMPORT' | 'DECK') => void;
  wrappedRefreshKey: number;
  onOpenManualForm: () => void;
}

export const WrappedTab: React.FC<WrappedTabProps> = ({
  selectedYear,
  yearOptions,
  onChangeYear,
  wrappedMode,
  onChangeMode,
  wrappedRefreshKey,
  onOpenManualForm,
}) => {
  return (
    <div className="flex flex-col gap-4 px-3 pb-6 pt-3">
      {/* Barra superior de año y toggle Wrapped / Importar */}
      <div className="flex items-center justify-between gap-2 rounded-[8px] bg-white px-3 py-2.5 shadow-[0_3px_5px_rgba(0,0,0,0.12)]">
        <select
          aria-label="Seleccionar año"
          value={selectedYear}
          onChange={(e) => onChangeYear(Number(e.target.value))}
          className="rounded-[5px] border border-[#d8cfc0] bg-[#f4f2e9] px-2.5 py-1.5 text-xs font-bold text-[#20332f] focus:border-[#7fa181] focus:outline-none"
        >
          {yearOptions.map((y) => (
            <option key={y} value={y}>
              Año {y}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() =>
            onChangeMode(wrappedMode === 'IMPORT' ? 'DECK' : 'IMPORT')
          }
          className="inline-flex items-center gap-1.5 rounded-[5px] bg-[#20332f] px-3 py-1.5 text-xs font-bold text-[#f4f2e9] transition hover:bg-[#23584b]"
        >
          <Sparkles className="h-3.5 w-3.5" />
          {wrappedMode === 'IMPORT' ? 'Ver Wrapped' : 'Importar CSV'}
        </button>
      </div>

      {wrappedMode === 'IMPORT' ? (
        <div className="flex flex-col gap-4 rounded-[12px] bg-slate-950 px-4 py-5 text-slate-100 shadow-[0_5px_10px_rgba(0,0,0,0.2)]">
          <div className="text-center">
            <h2 className="text-xl font-black tracking-tight text-white">
              Descubre tu personalidad lectora del {selectedYear}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              Importa tu archivo CSV de Goodreads o The StoryGraph, o registra
              tus lecturas indie manualmente en el catálogo comunitario.
            </p>
          </div>

          <CsvDropzone onOpenWrapped={() => onChangeMode('DECK')} />

          <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-800/80 bg-slate-900/60 px-3.5 py-3">
            <div className="text-xs text-slate-400">
              ¿Leíste un fanzine o edición local que no está en Goodreads?
            </div>
            <button
              type="button"
              onClick={onOpenManualForm}
              className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-indigo-400 hover:text-indigo-300"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              Alta Manual
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-[12px] bg-slate-950 p-3 text-slate-100 shadow-[0_5px_10px_rgba(0,0,0,0.2)]">
          <StoryDeck
            year={selectedYear}
            refreshKey={wrappedRefreshKey}
            onClose={() => onChangeMode('IMPORT')}
          />
        </div>
      )}
    </div>
  );
};
