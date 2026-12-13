import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Check,
  ChevronDown,
  Library,
  Loader2,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  BookDto,
  ReadingStatus,
  WrappedPayload,
  deleteCommunityBook,
  fetchMyLibraryBooks,
  fetchWrappedByYear,
  updateBookReadingStatus,
} from '../../api/wrappedClient';
import { READING_STATUS_OPTIONS } from '../catalog/CatalogTab';

type LibraryFilter = 'ALL' | ReadingStatus;

const STATUS_LABELS: Record<ReadingStatus, string> = {
  TO_READ: 'Por leer',
  READING: 'Leyendo',
  READ: 'Leído',
  ABANDONED: 'Abandonado',
};

const FILTER_TABS: Array<{ value: LibraryFilter; label: string }> = [
  { value: 'ALL', label: 'Todos' },
  { value: 'TO_READ', label: 'Por leer' },
  { value: 'READING', label: 'Leyendo' },
  { value: 'READ', label: 'Leído' },
  { value: 'ABANDONED', label: 'Abandonado' },
];

function getStatusPillClasses(status?: ReadingStatus | null): string {
  switch (status) {
    case 'TO_READ':
      return 'border-brand-warning-border bg-brand-warning-bg text-brand-warning-pressed';
    case 'READING':
      return 'border-brand-neutral-90 bg-brand-cream text-brand-neutral-100';
    case 'READ':
      return 'border-brand-success-pressed bg-brand-success-pressed text-brand-cream';
    case 'ABANDONED':
      return 'border-brand-danger-border bg-brand-danger-bg text-brand-danger-pressed';
    default:
      return 'border-brand-neutral-80 bg-brand-cream text-brand-gray-90';
  }
}

function getLocalTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

interface ProfileTabProps {
  guestId: string;
  selectedYear: number;
  refreshKey?: number;
  onGoToWrapped: () => void;
  onGoToCatalog: () => void;
  onSelectBook?: (book: BookDto) => void;
  onStatusChanged?: (book: BookDto, message: string) => void;
}

export const ProfileTab: React.FC<ProfileTabProps> = ({
  guestId,
  selectedYear,
  refreshKey = 0,
  onGoToWrapped,
  onGoToCatalog,
  onSelectBook,
  onStatusChanged,
}) => {
  const [books, setBooks] = useState<BookDto[]>([]);
  const [loadingLibrary, setLoadingLibrary] = useState(true);
  const [libraryError, setLibraryError] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<LibraryFilter>('ALL');

  const [archetype, setArchetype] = useState<WrappedPayload['archetype'] | null>(
    null
  );

  const [openMenuBookId, setOpenMenuBookId] = useState<string | null>(null);
  const [pendingReadCard, setPendingReadCard] = useState<{
    bookId: string;
    dateRead: string;
    userRating: number;
  } | null>(null);
  const [updatingBookId, setUpdatingBookId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoadingLibrary(true);
    setLibraryError(null);

    fetchMyLibraryBooks('ALL')
      .then((list) => {
        if (active) {
          setBooks(list);
        }
      })
      .catch((err) => {
        if (active) {
          setBooks([]);
          setLibraryError(
            err instanceof Error
              ? err.message
              : 'No se pudo cargar tu biblioteca'
          );
        }
      })
      .finally(() => {
        if (active) {
          setLoadingLibrary(false);
        }
      });

    fetchWrappedByYear(selectedYear)
      .then((wrapped) => {
        if (active) {
          setArchetype(wrapped.archetype);
        }
      })
      .catch(() => {
        if (active) {
          setArchetype(null);
        }
      });

    return () => {
      active = false;
    };
  }, [selectedYear, refreshKey]);

  const counts = useMemo(() => {
    const map: Record<LibraryFilter, number> = {
      ALL: books.length,
      TO_READ: 0,
      READING: 0,
      READ: 0,
      ABANDONED: 0,
    };
    for (const book of books) {
      if (book.userReadingStatus) {
        map[book.userReadingStatus] += 1;
      }
    }
    return map;
  }, [books]);

  const filteredBooks = useMemo(() => {
    if (activeFilter === 'ALL') return books;
    return books.filter((b) => b.userReadingStatus === activeFilter);
  }, [books, activeFilter]);

  const handleSelectStatus = async (book: BookDto, nextStatus: ReadingStatus) => {
    setActionError(null);

    if (nextStatus === 'READ') {
      setPendingReadCard({
        bookId: book.id,
        dateRead: book.userDateRead || getLocalTodayIsoDate(),
        userRating: book.userRating ?? 5,
      });
      return;
    }

    setPendingReadCard(null);
    setUpdatingBookId(book.id);

    try {
      const updated = await updateBookReadingStatus(book.id, nextStatus);
      setBooks((prev) => prev.map((b) => (b.id === book.id ? updated : b)));
      setOpenMenuBookId(null);
      onStatusChanged?.(
        updated,
        `Estado actualizado a "${STATUS_LABELS[nextStatus]}".`
      );
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'No se pudo actualizar el estado del libro'
      );
    } finally {
      setUpdatingBookId(null);
    }
  };

  const handleConfirmReadCard = async (book: BookDto) => {
    if (!pendingReadCard || pendingReadCard.bookId !== book.id) return;
    setActionError(null);
    setUpdatingBookId(book.id);

    try {
      const updated = await updateBookReadingStatus(book.id, 'READ', {
        dateRead: pendingReadCard.dateRead,
        userRating: pendingReadCard.userRating,
      });
      setBooks((prev) => prev.map((b) => (b.id === book.id ? updated : b)));
      setPendingReadCard(null);
      setOpenMenuBookId(null);
      onStatusChanged?.(updated, 'Estado actualizado a "Leído".');
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'No se pudo guardar la lectura del libro'
      );
    } finally {
      setUpdatingBookId(null);
    }
  };

  const handleRemoveFromLibrary = async (book: BookDto) => {
    setActionError(null);
    setUpdatingBookId(book.id);

    try {
      await deleteCommunityBook(book.id);
      setBooks((prev) => prev.filter((b) => b.id !== book.id));
      setPendingReadCard(null);
      setOpenMenuBookId(null);
      onStatusChanged?.(
        {
          ...book,
          userReadingStatus: null,
          userDateRead: null,
          userRating: null,
        },
        'Libro quitado de tu biblioteca.'
      );
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'No se pudo quitar el libro de tu biblioteca'
      );
    } finally {
      setUpdatingBookId(null);
    }
  };

  return (
    <div className="flex flex-col gap-3 px-3 pb-6 pt-3">
      {/* Cabecera de Perfil + Arquetipo */}
      <section className="flex items-center gap-3.5 rounded-[10px] bg-brand-gray-10 p-4 shadow-brand-4">
        <div
          aria-hidden="true"
          className="flex h-[56px] w-[56px] shrink-0 items-center justify-center rounded-full border border-brand-neutral-80 bg-brand-cream text-brand-success-pressed"
        >
          {archetype ? (
            <Award className="h-6 w-6" />
          ) : (
            <BookOpen className="h-6 w-6 text-brand-neutral-90" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="font-serif text-[18px] text-brand-success-pressed">
            Lector Invitado
          </h2>
          <p className="mt-0.5 truncate font-mono text-xs text-brand-muted-text">
            {guestId
              ? `Guest Session · ${guestId.slice(0, 8)}`
              : 'Iniciando sesión...'}
          </p>
          {archetype && (
            <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-brand-warning-bg px-2.5 py-0.5 text-[11px] font-bold text-brand-warning-pressed">
              <Award className="h-3 w-3" />
              {archetype.title}
            </span>
          )}
        </div>
      </section>

      {/* Sección Mi Biblioteca filtrada por estado */}
      <section
        aria-label="Mi Biblioteca"
        className="flex flex-col gap-3 rounded-[10px] bg-brand-gray-10 p-4 shadow-brand-4"
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-serif text-[17px] text-brand-success-pressed">
              Mi Biblioteca
            </h3>
            <p className="text-[11px] text-brand-muted-text">
              Tus libros organizados por estado de lectura.
            </p>
          </div>
          <span className="rounded-full bg-brand-cream px-2.5 py-1 text-[11px] font-bold text-brand-neutral-100">
            {counts.ALL} {counts.ALL === 1 ? 'libro' : 'libros'}
          </span>
        </div>

        {/* Filtros de estado */}
        <div
          role="tablist"
          aria-label="Filtrar biblioteca por estado"
          className="flex flex-wrap gap-1.5"
        >
          {FILTER_TABS.map((tab) => {
            const isActive = activeFilter === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveFilter(tab.value)}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
                  isActive
                    ? 'border-brand-success-pressed bg-brand-success-pressed text-brand-cream'
                    : 'border-brand-neutral-80 bg-brand-cream text-brand-gray-90 hover:border-brand-neutral-90'
                }`}
              >
                {tab.label} ({counts[tab.value]})
              </button>
            );
          })}
        </div>

        {actionError && (
          <div className="rounded-lg border border-brand-danger-border bg-brand-danger-bg p-2.5 text-center text-xs text-brand-danger-pressed">
            {actionError}
          </div>
        )}

        {loadingLibrary && (
          <div className="rounded-[8px] bg-brand-cream/60 p-5 text-center text-xs text-brand-muted-text">
            Cargando tu biblioteca...
          </div>
        )}

        {!loadingLibrary && libraryError && (
          <div className="rounded-[8px] border border-brand-danger-border bg-brand-danger-bg p-3 text-center text-xs text-brand-danger-pressed">
            {libraryError}
          </div>
        )}

        {!loadingLibrary && !libraryError && filteredBooks.length === 0 && (
          <div className="rounded-[8px] border border-dashed border-brand-neutral-80 bg-brand-cream/50 p-4 text-center">
            <p className="text-xs text-brand-muted-text">
              {activeFilter === 'ALL'
                ? 'Todavía no tenés libros asignados en tu biblioteca.'
                : `No tenés libros en estado «${STATUS_LABELS[activeFilter]}».`}
            </p>
            <button
              type="button"
              onClick={onGoToCatalog}
              className="mt-2.5 inline-flex items-center gap-1.5 rounded-[5px] bg-brand-success-pressed px-3.5 py-1.5 text-xs font-bold text-brand-cream transition hover:bg-brand-success-main"
            >
              <Library className="h-3.5 w-3.5" />
              Explorar Catálogo
            </button>
          </div>
        )}

        {!loadingLibrary && !libraryError && filteredBooks.length > 0 && (
          <div className="flex flex-col gap-2">
            {filteredBooks.map((book) => {
              const isUpdating = updatingBookId === book.id;
              const isMenuOpen = openMenuBookId === book.id;
              const currentLabel = book.userReadingStatus
                ? STATUS_LABELS[book.userReadingStatus]
                : 'Estado';

              return (
                <div
                  key={book.id}
                  className="rounded-[8px] border border-brand-neutral-80/50 bg-brand-cream/40 p-2.5 transition hover:border-brand-neutral-90"
                >
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => onSelectBook?.(book)}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                    >
                      {book.coverUrl ? (
                        <img
                          src={book.coverUrl}
                          alt={book.title}
                          className="h-[54px] w-[38px] shrink-0 rounded-[2px] object-cover"
                        />
                      ) : (
                        <div className="flex h-[54px] w-[38px] shrink-0 items-center justify-center rounded-[2px] border border-brand-warning-focus bg-brand-gray-10 text-brand-neutral-90">
                          <BookOpen className="h-4 w-4" />
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <p className="truncate font-serif text-sm text-brand-gray-100">
                          {book.title}
                        </p>
                        <p className="truncate text-xs text-brand-muted-text">
                          {book.author}
                          {book.pageCount ? ` · ${book.pageCount} págs.` : ''}
                        </p>
                        {book.userReadingStatus === 'READ' &&
                          book.userRating && (
                            <p className="mt-0.5 text-[11px] font-semibold text-brand-warning-pressed">
                              {'★'.repeat(book.userRating)}
                              {book.userDateRead
                                ? ` · ${book.userDateRead}`
                                : ''}
                            </p>
                          )}
                      </div>
                    </button>

                    <button
                      type="button"
                      aria-label={`Cambiar estado de ${book.title}`}
                      aria-expanded={isMenuOpen}
                      disabled={isUpdating}
                      onClick={() =>
                        setOpenMenuBookId((prev) => {
                          const next = prev === book.id ? null : book.id;
                          if (
                            next === null &&
                            pendingReadCard?.bookId === book.id
                          ) {
                            setPendingReadCard(null);
                          }
                          return next;
                        })
                      }
                      className={`inline-flex shrink-0 items-center gap-1 rounded-[5px] border px-2 py-1 text-[11px] font-bold transition disabled:opacity-60 ${getStatusPillClasses(
                        book.userReadingStatus
                      )}`}
                    >
                      {isUpdating ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <>
                          <span>{currentLabel}</span>
                          <ChevronDown
                            className={`h-3.5 w-3.5 transition-transform ${
                              isMenuOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </>
                      )}
                    </button>
                  </div>

                  {isMenuOpen && (
                    <div
                      role="menu"
                      aria-label={`Opciones de estado para ${book.title}`}
                      className="mt-2.5 border-t border-brand-neutral-80/40 pt-2.5"
                    >
                      <div className="flex flex-wrap gap-1.5">
                        {READING_STATUS_OPTIONS.map((opt) => {
                          const isSelected =
                            book.userReadingStatus === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              role="menuitemradio"
                              aria-checked={isSelected}
                              disabled={isUpdating}
                              onClick={() =>
                                handleSelectStatus(book, opt.value)
                              }
                              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition disabled:opacity-50 ${
                                isSelected
                                  ? getStatusPillClasses(opt.value)
                                  : 'border-brand-neutral-80 bg-brand-gray-10 text-brand-gray-90 hover:border-brand-neutral-90'
                              }`}
                            >
                              {isSelected && <Check className="h-3 w-3" />}
                              {opt.label}
                            </button>
                          );
                        })}

                        <button
                          type="button"
                          role="menuitem"
                          disabled={isUpdating}
                          onClick={() => handleRemoveFromLibrary(book)}
                          className="inline-flex items-center gap-1 rounded-full border border-brand-danger-border bg-brand-danger-bg px-2.5 py-1 text-[11px] font-bold text-brand-danger-pressed transition hover:bg-brand-danger-focus disabled:opacity-50"
                        >
                          <Trash2 className="h-3 w-3" />
                          Quitar
                        </button>
                      </div>

                      {pendingReadCard?.bookId === book.id && (
                        <div className="mt-2.5 space-y-2.5 rounded-xl border border-brand-warning-border/60 bg-brand-neutral-90 p-3 text-brand-gray-10">
                          <p className="text-[11px] font-semibold text-brand-warning-bg">
                            Registrar como «Leído» y sumar a tu Wrapped
                          </p>
                          <div className="grid grid-cols-2 gap-2.5">
                            <div>
                              <label className="block text-[11px] text-brand-warning-bg">
                                Fecha de lectura
                              </label>
                              <input
                                type="date"
                                aria-label="Fecha de lectura"
                                value={pendingReadCard.dateRead}
                                onChange={(e) =>
                                  setPendingReadCard((prev) =>
                                    prev
                                      ? { ...prev, dateRead: e.target.value }
                                      : prev
                                  )
                                }
                                className="mt-1 w-full rounded-lg border border-brand-success-border bg-brand-gray-10 px-2 py-1.5 text-xs text-brand-gray-100 focus:border-brand-warning-border focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] text-brand-warning-bg">
                                Tu calificación (1-5 ★)
                              </label>
                              <select
                                aria-label="Tu calificación"
                                value={pendingReadCard.userRating}
                                onChange={(e) =>
                                  setPendingReadCard((prev) =>
                                    prev
                                      ? {
                                          ...prev,
                                          userRating: Number(e.target.value),
                                        }
                                      : prev
                                  )
                                }
                                className="mt-1 w-full rounded-lg border border-brand-success-border bg-brand-gray-10 px-2 py-1.5 text-xs text-brand-gray-100 focus:border-brand-warning-border focus:outline-none"
                              >
                                {[5, 4, 3, 2, 1].map((r) => (
                                  <option key={r} value={r}>
                                    {r} ★
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              disabled={isUpdating}
                              onClick={() => setPendingReadCard(null)}
                              className="rounded-lg border border-brand-neutral-80 bg-brand-gray-10 py-1.5 text-xs font-semibold text-brand-gray-90 hover:bg-brand-gray-20 disabled:opacity-50"
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              disabled={isUpdating}
                              onClick={() => handleConfirmReadCard(book)}
                              className="flex items-center justify-center gap-1.5 rounded-lg bg-brand-warning-pressed py-1.5 text-xs font-bold text-brand-gray-10 hover:bg-brand-warning-border hover:text-brand-success-pressed disabled:opacity-50"
                            >
                              {isUpdating ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Save className="h-3.5 w-3.5" />
                              )}
                              Guardar lectura
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Accesos rápidos */}
      <section className="flex flex-col gap-2 rounded-[10px] bg-brand-gray-10 p-4 shadow-brand-4">
        <h3 className="text-xs font-bold uppercase tracking-wider text-brand-neutral-100">
          Accesos rápidos
        </h3>

        <button
          type="button"
          onClick={onGoToWrapped}
          className="flex items-center justify-between rounded-[6px] bg-brand-cream px-3.5 py-3 text-left transition hover:bg-brand-warning-focus"
        >
          <span className="flex items-center gap-2.5 text-sm font-bold text-brand-success-pressed">
            <Sparkles className="h-4 w-4 text-brand-neutral-100" />
            Reading Wrapped {selectedYear}
          </span>
          <BookOpen className="h-4 w-4 text-brand-muted-text" />
        </button>

        <button
          type="button"
          onClick={onGoToCatalog}
          className="flex items-center justify-between rounded-[6px] bg-brand-cream px-3.5 py-3 text-left transition hover:bg-brand-warning-focus"
        >
          <span className="flex items-center gap-2.5 text-sm font-bold text-brand-success-pressed">
            <Library className="h-4 w-4 text-brand-neutral-100" />
            Explorar Catálogo Comunitario
          </span>
        </button>
      </section>
    </div>
  );
};
