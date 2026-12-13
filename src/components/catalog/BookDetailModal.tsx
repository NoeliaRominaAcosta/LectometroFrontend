import React, { useState } from 'react';
import {
  ApiProblemError,
  BookDto,
  ReadingStatus,
  deleteCommunityBook,
  updateBookReadingStatus,
} from '../../api/wrappedClient';
import { READING_STATUS_OPTIONS } from './CatalogTab';
import { BookOpen, Check, Loader2, Save, Trash2, X } from 'lucide-react';

interface BookDetailModalProps {
  book: BookDto;
  onClose: () => void;
  onUpdated: (book: BookDto, countsInWrapped: boolean, message: string) => void;
  onRemoved: (bookId: string) => void;
}

const STATUS_LABELS: Record<ReadingStatus, string> = {
  TO_READ: 'Por leer',
  READING: 'Leyendo',
  READ: 'Leído',
  ABANDONED: 'Abandonado',
};

function getLocalTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const BookDetailModal: React.FC<BookDetailModalProps> = ({
  book,
  onClose,
  onUpdated,
  onRemoved,
}) => {
  const [selectedStatus, setSelectedStatus] = useState<ReadingStatus>(
    book.userReadingStatus ?? 'TO_READ'
  );
  const [dateRead, setDateRead] = useState(
    () => book.userDateRead || getLocalTodayIsoDate()
  );
  const [userRating, setUserRating] = useState(book.userRating ?? 5);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    setError(null);
    setSaving(true);
    try {
      const updated = await updateBookReadingStatus(book.id, selectedStatus, {
        dateRead,
        userRating,
      });
      const countsInWrapped = selectedStatus === 'READ';
      onUpdated(
        updated,
        countsInWrapped,
        `Estado guardado: "${STATUS_LABELS[selectedStatus]}".`
      );
    } catch (err) {
      if (err instanceof ApiProblemError) {
        setError(err.detail);
      } else {
        setError(
          err instanceof Error
            ? err.message
            : 'No se pudo actualizar el estado de lectura'
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async () => {
    setError(null);
    setRemoving(true);
    try {
      await deleteCommunityBook(book.id);
      onRemoved(book.id);
    } catch (err) {
      if (err instanceof ApiProblemError) {
        setError(err.detail);
      } else {
        setError(
          err instanceof Error
            ? err.message
            : 'No se pudo quitar el libro de tu biblioteca'
        );
      }
      setConfirmingRemove(false);
    } finally {
      setRemoving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Detalle de ${book.title}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-brand-success-pressed/75 p-4 backdrop-blur-sm"
    >
      <div className="no-scrollbar max-h-[90vh] w-full max-w-md space-y-4 overflow-y-auto rounded-3xl border border-brand-neutral-80/60 bg-brand-neutral-90 p-6 text-brand-gray-10 shadow-brand-8">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            {book.coverUrl ? (
              <img
                src={book.coverUrl}
                alt={book.title}
                className="h-24 w-16 shrink-0 rounded-md object-cover shadow-brand-4"
              />
            ) : (
              <div className="flex h-24 w-16 shrink-0 items-center justify-center rounded-md border border-brand-warning-border/40 bg-brand-success-main/30 text-brand-warning-bg">
                <BookOpen className="h-6 w-6" />
              </div>
            )}

            <div className="min-w-0">
              <h3 className="font-serif text-lg font-bold leading-snug text-brand-gray-10">
                {book.title}
              </h3>
              <p className="mt-0.5 text-xs font-medium text-brand-warning-bg">
                {book.author}
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] text-brand-gray-20">
                {book.pageCount && <span>{book.pageCount} págs.</span>}
                {book.publishYear && <span>· {book.publishYear}</span>}
              </div>
              <p className="mt-1 font-mono text-[10px] text-brand-warning-border/90">
                {book.isbn13}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={saving || removing}
            onClick={onClose}
            aria-label="Cerrar detalle del libro"
            className="rounded-full p-1 text-brand-warning-bg transition hover:bg-brand-warning-border hover:text-brand-success-pressed disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {book.genres && book.genres.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {book.genres.map((genre) => (
              <span
                key={genre}
                className="rounded-full border border-brand-warning-border/40 bg-brand-success-main/30 px-2.5 py-0.5 text-[11px] font-medium text-brand-warning-bg"
              >
                {genre}
              </span>
            ))}
          </div>
        )}

        {book.description && (
          <div className="rounded-2xl border border-brand-neutral-80/40 bg-brand-success-pressed/35 p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-warning-border">
              Sinopsis
            </p>
            <p className="mt-1.5 max-h-36 overflow-y-auto whitespace-pre-line text-xs leading-relaxed text-brand-gray-10/95">
              {book.description}
            </p>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-brand-danger-border bg-brand-danger-bg p-3 text-xs font-medium text-brand-danger-pressed">
            {error}
          </div>
        )}

        <div className="space-y-3 rounded-2xl border border-brand-warning-border/50 bg-brand-success-main/25 p-3.5">
          <p className="text-xs font-semibold text-brand-warning-bg">
            Tu estado de lectura
          </p>

          <div className="flex flex-wrap gap-1.5">
            {READING_STATUS_OPTIONS.map((opt) => {
              const isSelected = selectedStatus === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  disabled={saving || removing}
                  onClick={() => setSelectedStatus(opt.value)}
                  className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-bold transition disabled:opacity-50 ${
                    isSelected
                      ? 'border-brand-warning-border bg-brand-warning-pressed text-brand-gray-10'
                      : 'border-brand-success-border/60 bg-brand-gray-10/10 text-brand-warning-bg hover:border-brand-warning-border'
                  }`}
                >
                  {isSelected && <Check className="h-3.5 w-3.5" />}
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-brand-warning-bg">
                Fecha
              </label>
              <input
                type="date"
                value={dateRead}
                onChange={(e) => setDateRead(e.target.value)}
                className="mt-1 w-full rounded-lg border border-brand-success-border bg-brand-gray-10 px-2.5 py-1.5 text-xs text-brand-gray-100 focus:border-brand-warning-border focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] text-brand-warning-bg">
                Tu calificación (1-5 ★)
              </label>
              <select
                value={userRating}
                onChange={(e) => setUserRating(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-brand-success-border bg-brand-gray-10 px-2.5 py-1.5 text-xs text-brand-gray-100 focus:border-brand-warning-border focus:outline-none"
              >
                {[5, 4, 3, 2, 1].map((r) => (
                  <option key={r} value={r}>
                    {r} ★
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <button
          type="button"
          disabled={saving || removing}
          onClick={handleSave}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-warning-pressed py-3 text-sm font-bold text-brand-gray-10 shadow-brand-4 transition hover:bg-brand-warning-border hover:text-brand-success-pressed disabled:opacity-50"
        >
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Guardando estado...
            </>
          ) : (
            <>
              <Save className="h-4 w-4" />
              Guardar en mi biblioteca
            </>
          )}
        </button>

        {book.userReadingStatus && (
          <div className="border-t border-brand-neutral-80/40 pt-3">
            {!confirmingRemove ? (
              <button
                type="button"
                disabled={saving || removing}
                onClick={() => setConfirmingRemove(true)}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-brand-danger-border bg-brand-danger-bg py-2.5 text-xs font-bold text-brand-danger-pressed transition hover:bg-brand-danger-focus disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" />
                Quitar de mi biblioteca
              </button>
            ) : (
              <div
                role="alertdialog"
                aria-label="Confirmar quitar libro de tu biblioteca"
                className="space-y-2.5 rounded-2xl border border-brand-danger-border bg-brand-danger-bg p-3.5 text-brand-danger-pressed"
              >
                <p className="text-xs font-semibold leading-snug">
                  ¿Quitar «{book.title}» de tu biblioteca? Seguirá disponible en
                  el catálogo comunitario.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={removing}
                    onClick={() => setConfirmingRemove(false)}
                    className="rounded-lg border border-brand-gray-40 bg-brand-gray-10 py-2 text-xs font-semibold text-brand-gray-90 transition hover:bg-brand-gray-20 disabled:opacity-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={removing}
                    onClick={handleRemove}
                    className="flex items-center justify-center gap-1.5 rounded-lg bg-brand-danger-main py-2 text-xs font-bold text-brand-gray-10 transition hover:bg-brand-danger-hover disabled:opacity-50"
                  >
                    {removing ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Quitando...
                      </>
                    ) : (
                      <>
                        <Trash2 className="h-3.5 w-3.5" />
                        Sí, quitar
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
