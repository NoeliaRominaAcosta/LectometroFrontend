import React, { useState } from 'react';
import { WrappedPayload } from '../../api/wrappedClient';
import { BookOpen, Flame, Star, Zap } from 'lucide-react';

interface SlideSummaryProps {
  data: WrappedPayload;
}

export const SlideSummary: React.FC<SlideSummaryProps> = ({ data }) => {
  const { summary, year } = data;
  const [longestImgFailed, setLongestImgFailed] = useState(false);
  const [shortestImgFailed, setShortestImgFailed] = useState(false);

  return (
    <div className="no-scrollbar flex h-full flex-col justify-between gap-2.5 overflow-y-auto px-5 py-4 text-brand-gray-10">
      <div>
        <span className="inline-block rounded-full border border-brand-cream/40 bg-brand-success-pressed/45 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-brand-gray-10 shadow-brand-2">
          Reading Wrapped {year}
        </span>
        <h2 className="mt-2 font-serif text-2xl font-bold leading-tight tracking-tight text-brand-gray-10">
          Tu año en páginas
        </h2>
        <p className="mt-1 text-[11px] leading-snug text-brand-gray-10">
          Cada libro fue un universo distinto. Aquí están tus números.
        </p>
      </div>

      {/* Métricas principales */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl border border-brand-cream/30 bg-brand-success-pressed/40 px-3.5 py-2.5 shadow-brand-2">
          <BookOpen className="mb-1 h-4 w-4 text-brand-cream" />
          <div className="text-2xl font-black leading-tight text-brand-gray-10">
            {summary.totalBooks}
          </div>
          <div className="mt-0.5 text-[11px] font-medium text-brand-gray-10">
            Libros leídos
          </div>
        </div>

        <div className="rounded-2xl border border-brand-cream/30 bg-brand-success-pressed/40 px-3.5 py-2.5 shadow-brand-2">
          <Flame className="mb-1 h-4 w-4 text-brand-cream" />
          <div className="text-2xl font-black leading-tight text-brand-gray-10">
            {summary.totalPages.toLocaleString()}
          </div>
          <div className="mt-0.5 text-[11px] font-medium text-brand-gray-10">
            Páginas devoradas
          </div>
        </div>

        <div className="rounded-2xl border border-brand-cream/30 bg-brand-success-pressed/40 px-3.5 py-2.5 shadow-brand-2">
          <Zap className="mb-1 h-4 w-4 text-brand-cream" />
          <div className="text-xl font-bold leading-tight text-brand-gray-10">
            {summary.averagePagesPerDay}
          </div>
          <div className="mt-0.5 text-[11px] font-medium text-brand-gray-10">
            Páginas / día
          </div>
        </div>

        <div className="rounded-2xl border border-brand-cream/30 bg-brand-success-pressed/40 px-3.5 py-2.5 shadow-brand-2">
          <Star className="mb-1 h-4 w-4 text-brand-cream" />
          <div className="text-xl font-bold leading-tight text-brand-gray-10">
            {summary.averageRatingGiven > 0
              ? `${summary.averageRatingGiven} ★`
              : 'S/C'}
          </div>
          <div className="mt-0.5 text-[11px] font-medium text-brand-gray-10">
            Rating promedio
          </div>
        </div>
      </div>

      {/* Comparativa extremos: Libro más largo vs más corto */}
      <div className="space-y-2">
        {summary.longestBook && (
          <div className="flex items-center gap-2.5 rounded-2xl border border-brand-cream/35 bg-brand-success-pressed/45 p-2.5 shadow-brand-2">
            {summary.longestBook.coverUrl && !longestImgFailed ? (
              <img
                src={summary.longestBook.coverUrl}
                alt={summary.longestBook.title}
                crossOrigin="anonymous"
                onError={() => setLongestImgFailed(true)}
                className="h-12 w-9 shrink-0 rounded-md object-cover shadow"
              />
            ) : (
              <div className="flex h-12 w-9 shrink-0 items-center justify-center rounded-md border border-brand-cream/35 bg-brand-success-pressed/60 text-[11px] font-bold text-brand-gray-10">
                MAX
              </div>
            )}
            <div className="min-w-0 flex-1">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-brand-gray-10">
                El Gigante del Año ({summary.longestBook.pages} págs.)
              </span>
              <p className="truncate font-serif text-xs font-bold text-brand-gray-10">
                {summary.longestBook.title}
              </p>
              <p className="truncate text-[11px] text-brand-gray-10">
                {summary.longestBook.author}
              </p>
            </div>
          </div>
        )}

        {summary.shortestBook && (
          <div className="flex items-center gap-2.5 rounded-2xl border border-brand-cream/35 bg-brand-success-pressed/45 p-2.5 shadow-brand-2">
            {summary.shortestBook.coverUrl && !shortestImgFailed ? (
              <img
                src={summary.shortestBook.coverUrl}
                alt={summary.shortestBook.title}
                crossOrigin="anonymous"
                onError={() => setShortestImgFailed(true)}
                className="h-12 w-9 shrink-0 rounded-md object-cover shadow"
              />
            ) : (
              <div className="flex h-12 w-9 shrink-0 items-center justify-center rounded-md border border-brand-cream/35 bg-brand-success-pressed/60 text-[11px] font-bold text-brand-gray-10">
                MIN
              </div>
            )}
            <div className="min-w-0 flex-1">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-brand-gray-10">
                Lectura Relámpago ({summary.shortestBook.pages} págs.)
              </span>
              <p className="truncate font-serif text-xs font-bold text-brand-gray-10">
                {summary.shortestBook.title}
              </p>
              <p className="truncate text-[11px] text-brand-gray-10">
                {summary.shortestBook.author}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
