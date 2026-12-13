import React from 'react';
import { WrappedPayload } from '../../api/wrappedClient';
import { Calendar, Compass, Feather } from 'lucide-react';

interface SlideGenresProps {
  data: WrappedPayload;
}

const MONTH_LABELS = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

const MONTH_NAMES_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

const MONTH_ENUM_TO_ES: Record<string, string> = {
  JANUARY: 'Enero',
  FEBRUARY: 'Febrero',
  MARCH: 'Marzo',
  APRIL: 'Abril',
  MAY: 'Mayo',
  JUNE: 'Junio',
  JULY: 'Julio',
  AUGUST: 'Agosto',
  SEPTEMBER: 'Septiembre',
  OCTOBER: 'Octubre',
  NOVEMBER: 'Noviembre',
  DECEMBER: 'Diciembre',
};

function localizeMonthName(month: string): string {
  if (!month) return '—';
  return MONTH_ENUM_TO_ES[month.trim().toUpperCase()] ?? month;
}

export const SlideGenres: React.FC<SlideGenresProps> = ({ data }) => {
  const { seasonality, preferences } = data;
  const maxMonthVal = Math.max(...seasonality.booksPerMonth, 1);

  return (
    <div className="flex h-full flex-col justify-between gap-3 overflow-y-auto p-5">
      <div>
        <span className="inline-block rounded-full bg-brand-success-pressed px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-brand-warning-main shadow-brand-2">
          Ritmo &amp; Obsesiones
        </span>
        <h2 className="mt-1.5 font-serif text-xl font-bold text-brand-success-pressed">
          Tu ADN Literario
        </h2>
      </div>

      {/* Estacionalidad y Racha */}
      <div className="rounded-2xl border border-brand-warning-hover/40 bg-brand-gray-10/90 p-3 shadow-brand-2">
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-brand-success-pressed">
            <Calendar className="h-3.5 w-3.5 text-brand-warning-pressed" />
            <span>Mes pico: {localizeMonthName(seasonality.topMonth)}</span>
          </div>
          <span className="rounded-full border border-brand-success-border bg-brand-success-bg px-2 py-0.5 text-[10px] font-bold text-brand-success-main">
            Racha: {seasonality.longestStreakMonths} meses
          </span>
        </div>

        <div className="flex h-16 items-end justify-between gap-1.5 pt-1">
          {seasonality.booksPerMonth.map((count, idx) => {
            const heightPct =
              count > 0 ? Math.max(14, Math.round((count / maxMonthVal) * 100)) : 8;
            const monthLabel = MONTH_NAMES_ES[idx] ?? MONTH_LABELS[idx];
            return (
              <div
                key={idx}
                className="flex h-full flex-1 flex-col items-center gap-0.5"
              >
                <div className="flex w-full flex-1 items-end">
                  <div
                    className={`w-full rounded-t-md transition-all ${
                      count > 0
                        ? 'bg-gradient-to-t from-brand-success-main to-brand-neutral-90'
                        : 'bg-brand-warning-focus'
                    }`}
                    style={{ height: `${heightPct}%` }}
                    title={`${monthLabel}: ${count} ${count === 1 ? 'libro' : 'libros'}`}
                  />
                </div>
                <span className="text-[9px] font-semibold text-brand-muted-text">
                  {MONTH_LABELS[idx]}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Top Géneros (hasta 5) */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-brand-success-pressed">
          <Compass className="h-3.5 w-3.5 text-brand-neutral-100" />
          <span>Top Géneros</span>
        </div>
        <div className="space-y-1.5">
          {preferences.topGenres.slice(0, 5).map((g, idx) => (
            <div key={idx} className="space-y-0.5">
              <div className="flex justify-between text-[11px]">
                <span className="truncate pr-2 font-semibold text-brand-success-pressed">
                  {g.genre}
                </span>
                <span className="shrink-0 font-medium text-brand-muted-text">
                  {g.count} {g.count === 1 ? 'libro' : 'libros'} ({g.percentage}%)
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-brand-gray-10/80 ring-1 ring-brand-warning-hover/25">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-brand-neutral-100 to-brand-warning-pressed"
                  style={{ width: `${Math.min(100, g.percentage)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Top Autores (hasta 5) */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-brand-success-pressed">
          <Feather className="h-3.5 w-3.5 text-brand-warning-pressed" />
          <span>Autores Más Leídos</span>
        </div>
        <div className="space-y-1">
          {preferences.topAuthors.slice(0, 5).map((a, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between rounded-lg border border-brand-warning-hover/35 bg-brand-gray-10/90 px-2.5 py-1 text-[11px] shadow-brand-2"
            >
              <span className="truncate pr-2 font-semibold text-brand-success-pressed">
                #{idx + 1} {a.author}
              </span>
              <span className="shrink-0 text-brand-muted-text">
                {a.booksRead} {a.booksRead === 1 ? 'libro' : 'libros'} · {a.totalPages} págs.
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
