import React, { useEffect, useState } from 'react';
import {
  BookDto,
  ReadingStatus,
  deleteCommunityBook,
  fetchMyLibraryBooks,
  searchCatalogBooks,
  updateBookReadingStatus,
} from '../../api/wrappedClient';
import {
  BookCheck,
  BookMarked,
  BookOpen,
  BookX,
  Check,
  ChevronDown,
  Loader2,
  PlusCircle,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';

export const READING_STATUS_OPTIONS: Array<{
  value: ReadingStatus;
  label: string;
}> = [
  { value: 'TO_READ', label: 'Por leer' },
  { value: 'READING', label: 'Leyendo' },
  { value: 'READ', label: 'Leído' },
  { value: 'ABANDONED', label: 'Abandonado' },
];

const STATUS_LABELS: Record<ReadingStatus, string> = {
  TO_READ: 'Por leer',
  READING: 'Leyendo',
  READ: 'Leído',
  ABANDONED: 'Abandonado',
};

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

type ShelfKey = 'read' | 'reading' | 'pending' | 'abandoned';

function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

interface CatalogTabProps {
  refreshKey?: number;
  onSelectBook: (book: BookDto) => void;
  onCreateNewBook: (initialQuery: string) => void;
  onStatusChanged?: (book: BookDto, message: string) => void;
}

export const CatalogTab: React.FC<CatalogTabProps> = ({
  refreshKey = 0,
  onSelectBook,
  onCreateNewBook,
  onStatusChanged,
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<BookDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [myLibrary, setMyLibrary] = useState<BookDto[]>([]);
  const [loadingLibrary, setLoadingLibrary] = useState(true);
  const [expandedShelf, setExpandedShelf] = useState<ShelfKey | null>(null);
  const [shelfQueries, setShelfQueries] = useState<Record<ShelfKey, string>>({
    read: '',
    reading: '',
    pending: '',
    abandoned: '',
  });

  const [openMenuKey, setOpenMenuKey] = useState<string | null>(null);
  const [pendingReadCard, setPendingReadCard] = useState<{
    cardKey: string;
    bookId: string;
    status: ReadingStatus;
    dateRead: string;
    userRating: number;
  } | null>(null);
  const [updatingBookId, setUpdatingBookId] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length === 0) {
      setResults([]);
      setLoading(false);
      setSearchError(null);
      return;
    }

    let active = true;
    setLoading(true);
    setSearchError(null);

    const timer = setTimeout(async () => {
      try {
        const found = await searchCatalogBooks(trimmed);
        if (active) {
          setResults(found);
        }
      } catch (err) {
        if (active) {
          setResults([]);
          setSearchError(
            err instanceof Error
              ? err.message
              : 'Error consultando el catálogo'
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, refreshKey]);

  useEffect(() => {
    let active = true;
    setLoadingLibrary(true);
    fetchMyLibraryBooks('ALL')
      .then((books) => {
        if (active) {
          setMyLibrary(books);
        }
      })
      .catch(() => {
        if (active) {
          setMyLibrary([]);
        }
      })
      .finally(() => {
        if (active) {
          setLoadingLibrary(false);
        }
      });

    return () => {
      active = false;
    };
  }, [refreshKey]);

  const readBooks = myLibrary.filter((b) => b.userReadingStatus === 'READ');
  const readingBooks = myLibrary.filter((b) => b.userReadingStatus === 'READING');
  const pendingToRead = myLibrary.filter((b) => b.userReadingStatus === 'TO_READ');
  const abandonedBooks = myLibrary.filter((b) => b.userReadingStatus === 'ABANDONED');

  const syncBookAcrossLists = (updated: BookDto) => {
    setResults((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
    setMyLibrary((prev) => {
      const without = prev.filter((b) => b.id !== updated.id);
      if (updated.userReadingStatus) {
        return [updated, ...without];
      }
      return without;
    });
  };

  const handleSelectStatus = async (
    book: BookDto,
    cardKey: string,
    nextStatus: ReadingStatus
  ) => {
    setStatusError(null);

    // Al elegir "Leído", mostramos solo la card compacta de fecha y calificación
    if (nextStatus === 'READ') {
      setPendingReadCard({
        cardKey,
        bookId: book.id,
        status: nextStatus,
        dateRead: book.userDateRead || getLocalTodayIsoDate(),
        userRating: book.userRating ?? 5,
      });
      return;
    }

    setPendingReadCard(null);
    setUpdatingBookId(book.id);

    try {
      const updated = await updateBookReadingStatus(book.id, nextStatus);
      syncBookAcrossLists(updated);
      setOpenMenuKey(null);
      onStatusChanged?.(
        updated,
        `Estado actualizado a "${STATUS_LABELS[nextStatus]}".`
      );
    } catch (err) {
      setStatusError(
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
    setStatusError(null);
    setUpdatingBookId(book.id);

    try {
      const updated = await updateBookReadingStatus(
        book.id,
        pendingReadCard.status,
        {
          dateRead: pendingReadCard.dateRead,
          userRating: pendingReadCard.userRating,
        }
      );
      syncBookAcrossLists(updated);
      setPendingReadCard(null);
      setOpenMenuKey(null);
      onStatusChanged?.(
        updated,
        `Estado actualizado a "${STATUS_LABELS[pendingReadCard.status]}".`
      );
    } catch (err) {
      setStatusError(
        err instanceof Error
          ? err.message
          : 'No se pudo guardar la lectura del libro'
      );
    } finally {
      setUpdatingBookId(null);
    }
  };

  const handleRemoveFromLibrary = async (book: BookDto) => {
    setStatusError(null);
    setUpdatingBookId(book.id);

    try {
      await deleteCommunityBook(book.id);
      const updated: BookDto = {
        ...book,
        userReadingStatus: null,
        userDateRead: null,
        userRating: null,
      };
      syncBookAcrossLists(updated);
      setPendingReadCard(null);
      setOpenMenuKey(null);
      onStatusChanged?.(updated, 'Libro quitado de tu biblioteca.');
    } catch (err) {
      setStatusError(
        err instanceof Error
          ? err.message
          : 'No se pudo quitar el libro de tu biblioteca'
      );
    } finally {
      setUpdatingBookId(null);
    }
  };

  const renderBookCard = (
    book: BookDto,
    sectionKey: 'catalog' | 'read' | 'reading' | 'pending' | 'abandoned'
  ) => {
    const cardKey = `${sectionKey}:${book.id}`;
    const isUpdating = updatingBookId === book.id;
    const isMenuOpen = openMenuKey === cardKey;
    const currentLabel = book.userReadingStatus
      ? STATUS_LABELS[book.userReadingStatus]
      : 'Estado';

    return (
      <div
        key={cardKey}
        className="rounded-[8px] bg-brand-gray-10 p-3 shadow-brand-2 transition hover:ring-1 hover:ring-brand-neutral-90"
      >
        <div className="flex w-full items-center gap-2.5">
          <button
            type="button"
            onClick={() => onSelectBook(book)}
            className="flex min-w-0 flex-1 items-center gap-3 text-left"
          >
            {book.coverUrl ? (
              <img
                src={book.coverUrl}
                alt={book.title}
                className="h-[60px] w-[42px] shrink-0 rounded-[2px] object-cover"
              />
            ) : (
              <div className="flex h-[60px] w-[42px] shrink-0 items-center justify-center rounded-[2px] border border-brand-warning-focus bg-brand-cream text-brand-neutral-90">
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
              <p className="mt-0.5 font-mono text-[10px] text-brand-neutral-100">
                {book.isbn13}
              </p>
            </div>
          </button>

          <button
            type="button"
            aria-label={`Estado de lectura de ${book.title}`}
            aria-expanded={isMenuOpen}
            disabled={isUpdating}
            onClick={() =>
              setOpenMenuKey((prev) => {
                const next = prev === cardKey ? null : cardKey;
                if (next === null && pendingReadCard?.cardKey === cardKey) {
                  setPendingReadCard(null);
                }
                return next;
              })
            }
            className={`inline-flex shrink-0 items-center gap-1 rounded-[5px] border px-2.5 py-1.5 text-[11px] font-bold transition disabled:opacity-60 ${getStatusPillClasses(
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
                const isSelected = book.userReadingStatus === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="menuitemradio"
                    aria-checked={isSelected}
                    disabled={isUpdating}
                    onClick={() => handleSelectStatus(book, cardKey, opt.value)}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition disabled:opacity-50 ${
                      isSelected
                        ? getStatusPillClasses(opt.value)
                        : 'border-brand-neutral-80 bg-brand-cream text-brand-gray-90 hover:border-brand-neutral-90'
                    }`}
                  >
                    {isSelected && <Check className="h-3 w-3" />}
                    {opt.label}
                  </button>
                );
              })}

              {book.userReadingStatus && (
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
              )}
            </div>

            {pendingReadCard?.cardKey === cardKey && (
              <div
                aria-label={`Registrar lectura de ${book.title}`}
                className="mt-2.5 space-y-2.5 rounded-xl border border-brand-warning-border/60 bg-brand-neutral-90 p-3 text-brand-gray-10"
              >
                <p className="text-[11px] font-semibold text-brand-warning-bg">
                  Registrar como «{STATUS_LABELS[pendingReadCard.status]}» y
                  sumar a tu Wrapped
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
                          prev ? { ...prev, dateRead: e.target.value } : prev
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
                            ? { ...prev, userRating: Number(e.target.value) }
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
  };

  const trimmedQuery = query.trim();

  return (
    <div className="flex flex-col gap-3 px-3 pb-6 pt-3">
      <section className="rounded-[10px] bg-brand-gray-10 p-4 shadow-brand-4">
        <h2 className="font-serif text-[18px] text-brand-success-pressed">
          Catálogo Comunitario
        </h2>
        <p className="mt-1 text-xs text-brand-muted-text">
          Buscá un libro existente para asignarle un estado de lectura o da de
          alta una edición indie manualmente.
        </p>

        <div className="relative mt-3">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted-text" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por título, autor o ISBN..."
            className="w-full rounded-lg border border-brand-neutral-80 bg-brand-cream py-2.5 pl-9 pr-3 text-sm text-brand-gray-100 placeholder-brand-muted-text focus:border-brand-neutral-90 focus:outline-none"
          />
        </div>

        <button
          type="button"
          onClick={() => onCreateNewBook(trimmedQuery)}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-[6px] bg-brand-success-pressed py-2.5 text-xs font-bold text-brand-cream transition hover:bg-brand-success-main"
        >
          <PlusCircle className="h-4 w-4" />
          Registrar un libro indie o edición sin ISBN
        </button>
      </section>

      {statusError && (
        <div className="rounded-[8px] border border-brand-danger-border bg-brand-danger-bg p-3 text-center text-xs text-brand-danger-pressed">
          {statusError}
        </div>
      )}

      {trimmedQuery.length > 0 && (
        <>
          {!loading && !searchError && results.length > 0 && (
            <p className="px-1 text-[11px] font-bold uppercase tracking-wider text-brand-neutral-100">
              Resultados ({results.length})
            </p>
          )}

          {loading && (
            <div className="rounded-[8px] bg-brand-gray-10 p-6 text-center text-xs text-brand-muted-text shadow-brand-2">
              Buscando en catálogo comunitario...
            </div>
          )}

          {!loading && searchError && (
            <div className="rounded-[8px] border border-brand-danger-border bg-brand-danger-bg p-4 text-center text-xs text-brand-danger-pressed">
              {searchError}
            </div>
          )}

          {!loading && !searchError && results.length === 0 && (
            <div className="rounded-[8px] border border-dashed border-brand-warning-hover bg-brand-gray-10 p-5 text-center shadow-brand-2">
              <p className="text-xs text-brand-muted-text">
                No encontramos &quot;{trimmedQuery}&quot; en el catálogo
                comunitario.
              </p>
              <button
                type="button"
                onClick={() => onCreateNewBook(trimmedQuery)}
                className="mt-3 inline-flex items-center gap-1.5 rounded-[5px] bg-brand-neutral-100 px-4 py-2 text-xs font-bold text-brand-gray-10 hover:bg-brand-success-main"
              >
                <PlusCircle className="h-4 w-4" />
                Dar de alta este libro manualmente
              </button>
            </div>
          )}

          {results.length > 0 && (
            <div className="flex flex-col gap-2.5">
              {results.map((book) => renderBookCard(book, 'catalog'))}
            </div>
          )}
        </>
      )}

      {/* Estanterías por estado: cards rectangulares blancas desplegables */}
      <div className="flex flex-col gap-2.5">
        {(
          [
            {
              key: 'read' as const,
              title: 'Leídos',
              books: readBooks,
              emptyText: 'Todavía no tenés libros marcados como «Leído».',
              icon: <BookCheck className="h-5 w-5 text-brand-success-pressed" />,
            },
            ...(readingBooks.length > 0
              ? [
                  {
                    key: 'reading' as const,
                    title: 'Leyendo',
                    books: readingBooks,
                    emptyText: 'No tenés libros en curso.',
                    icon: (
                      <BookOpen className="h-5 w-5 text-brand-neutral-100" />
                    ),
                  },
                ]
              : []),
            {
              key: 'pending' as const,
              title: 'Pendientes por leer',
              books: pendingToRead,
              emptyText: 'Todavía no tenés libros marcados como «Por leer».',
              icon: (
                <BookMarked className="h-5 w-5 text-brand-warning-pressed" />
              ),
            },
            {
              key: 'abandoned' as const,
              title: 'Abandonados',
              books: abandonedBooks,
              emptyText: 'No tenés libros marcados como «Abandonado».',
              icon: <BookX className="h-5 w-5 text-brand-danger-pressed" />,
            },
          ]
        ).map((shelf) => {
          const isOpen = expandedShelf === shelf.key;
          const shelfQuery = shelfQueries[shelf.key];
          const normalizedShelfQuery = normalizeSearchText(shelfQuery.trim());
          const filteredBooks = normalizedShelfQuery
            ? shelf.books.filter(
                (book) =>
                  normalizeSearchText(book.title).includes(
                    normalizedShelfQuery
                  ) ||
                  normalizeSearchText(book.author).includes(
                    normalizedShelfQuery
                  )
              )
            : shelf.books;
          const countLabel = loadingLibrary
            ? 'Cargando...'
            : `${shelf.books.length} ${
                shelf.books.length === 1 ? 'libro' : 'libros'
              }`;

          return (
            <section
              key={shelf.key}
              aria-label={shelf.title}
              className="overflow-hidden rounded-[10px] bg-white shadow-brand-2 ring-1 ring-brand-neutral-80/35"
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() =>
                  setExpandedShelf((prev) =>
                    prev === shelf.key ? null : shelf.key
                  )
                }
                className="flex w-full items-center gap-3.5 p-3.5 text-left transition hover:bg-brand-cream/40"
              >
                {/* Espacio rectangular reservado para futura imagen */}
                <div
                  aria-hidden="true"
                  className="flex h-14 w-20 shrink-0 items-center justify-center rounded-[6px] border border-dashed border-brand-neutral-80/70 bg-brand-cream"
                >
                  {shelf.icon}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="font-serif text-[16px] font-normal leading-tight text-brand-gray-100">
                    {shelf.title}
                  </p>
                  <p className="mt-1 text-xs text-brand-muted-text">
                    {countLabel}
                  </p>
                </div>

                <ChevronDown
                  className={`h-5 w-5 shrink-0 text-brand-neutral-90 transition-transform ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {isOpen && (
                <div className="border-t border-brand-neutral-80/35 bg-brand-cream/35 p-3">
                  {loadingLibrary ? (
                    <p className="py-2 text-center text-xs text-brand-muted-text">
                      Cargando...
                    </p>
                  ) : shelf.books.length === 0 ? (
                    <p className="py-2 text-center text-xs text-brand-muted-text">
                      {shelf.emptyText}
                    </p>
                  ) : (
                    <div className="flex flex-col gap-2.5">
                      <div className="relative">
                        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-brand-muted-text" />
                        <input
                          type="text"
                          value={shelfQuery}
                          onChange={(e) =>
                            setShelfQueries((prev) => ({
                              ...prev,
                              [shelf.key]: e.target.value,
                            }))
                          }
                          aria-label={`Buscar en ${shelf.title} por título o autor`}
                          placeholder="Filtrar por título o autor..."
                          className="w-full rounded-lg border border-brand-neutral-80/80 bg-brand-gray-10 py-1.5 pl-8 pr-7 text-xs text-brand-gray-100 placeholder-brand-muted-text focus:border-brand-neutral-90 focus:outline-none"
                        />
                        {shelfQuery.length > 0 && (
                          <button
                            type="button"
                            aria-label={`Limpiar búsqueda en ${shelf.title}`}
                            onClick={() =>
                              setShelfQueries((prev) => ({
                                ...prev,
                                [shelf.key]: '',
                              }))
                            }
                            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-brand-muted-text transition hover:bg-brand-cream hover:text-brand-gray-100"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      {filteredBooks.length === 0 ? (
                        <p className="py-2 text-center text-xs text-brand-muted-text">
                          No encontramos libros con «{shelfQuery.trim()}» en{' '}
                          {shelf.title}.
                        </p>
                      ) : (
                        <div className="flex flex-col gap-2">
                          {filteredBooks.map((book) =>
                            renderBookCard(book, shelf.key)
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
};
