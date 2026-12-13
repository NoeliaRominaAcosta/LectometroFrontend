import React, { useEffect, useState } from 'react';
import { BookDto, searchCatalogBooks } from '../../api/wrappedClient';
import { BookCheck, BookOpen, PlusCircle, Search } from 'lucide-react';

interface CatalogTabProps {
  onSelectBook: (book: BookDto) => void;
  onCreateNewBook: (initialQuery: string) => void;
}

export const CatalogTab: React.FC<CatalogTabProps> = ({
  onSelectBook,
  onCreateNewBook,
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<BookDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchError, setSearchError] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = query.trim();
    let active = true;
    setLoading(true);
    setSearchError(null);

    const delayMs = trimmed.length === 0 ? 0 : 300;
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
    }, delayMs);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);

  const trimmedQuery = query.trim();

  return (
    <div className="flex flex-col gap-3 px-3 pb-6 pt-3">
      <section className="rounded-[10px] bg-white p-4 shadow-[0_4px_6px_rgba(0,0,0,0.12)]">
        <h2 className="font-serif text-[18px] text-[#20332f]">
          Catálogo Comunitario
        </h2>
        <p className="mt-1 text-xs text-[#696363]">
          Buscá un libro existente para marcarlo como leído o da de alta una
          edición indie manualmente.
        </p>

        <div className="relative mt-3">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#696363]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por título, autor o ISBN..."
            className="w-full rounded-lg border border-[#d8cfc0] bg-[#f4f2e9] py-2.5 pl-9 pr-3 text-sm text-[#222222] placeholder-[#696363] focus:border-[#7fa181] focus:outline-none"
          />
        </div>

        <button
          type="button"
          onClick={() => onCreateNewBook(trimmedQuery)}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-[6px] bg-[#20332f] py-2.5 text-xs font-bold text-[#f4f2e9] transition hover:bg-[#23584b]"
        >
          <PlusCircle className="h-4 w-4" />
          Registrar un libro indie o edición sin ISBN
        </button>
      </section>

      {!loading && !searchError && results.length > 0 && (
        <p className="px-1 text-[11px] font-bold uppercase tracking-wider text-[#417344]">
          {trimmedQuery
            ? `Resultados (${results.length})`
            : `Recientes en el catálogo (${results.length})`}
        </p>
      )}

      {loading && (
        <div className="rounded-[8px] bg-white p-6 text-center text-xs text-[#696363] shadow-sm">
          {trimmedQuery
            ? 'Buscando en catálogo comunitario...'
            : 'Cargando catálogo comunitario...'}
        </div>
      )}

      {!loading && searchError && (
        <div className="rounded-[8px] border border-rose-300 bg-rose-50 p-4 text-center text-xs text-rose-700">
          {searchError}
        </div>
      )}

      {!loading && !searchError && results.length === 0 && (
        <div className="rounded-[8px] border border-dashed border-[#bc955a] bg-white p-5 text-center shadow-sm">
          <p className="text-xs text-[#696363]">
            {trimmedQuery
              ? `No encontramos "${trimmedQuery}" en el catálogo comunitario.`
              : 'Aún no hay libros en el catálogo comunitario.'}
          </p>
          <button
            type="button"
            onClick={() => onCreateNewBook(trimmedQuery)}
            className="mt-3 inline-flex items-center gap-1.5 rounded-[5px] bg-[#417344] px-4 py-2 text-xs font-bold text-white hover:bg-[#23584b]"
          >
            <PlusCircle className="h-4 w-4" />
            Dar de alta este libro manualmente
          </button>
        </div>
      )}

      <div className="flex flex-col gap-2.5">
        {results.map((book) => (
          <button
            key={book.id}
            type="button"
            onClick={() => onSelectBook(book)}
            className="group flex w-full items-center gap-3 rounded-[8px] bg-white p-3 text-left shadow-[0_3px_5px_rgba(0,0,0,0.12)] transition hover:ring-1 hover:ring-[#7fa181]"
          >
            {book.coverUrl ? (
              <img
                src={book.coverUrl}
                alt={book.title}
                className="h-[60px] w-[42px] shrink-0 rounded-[2px] object-cover"
              />
            ) : (
              <div className="flex h-[60px] w-[42px] shrink-0 items-center justify-center rounded-[2px] border border-[#e5dfd3] bg-[#f4f2e9] text-[#7fa181]">
                <BookOpen className="h-4 w-4" />
              </div>
            )}

            <div className="min-w-0 flex-1">
              <p className="truncate font-serif text-sm text-black">
                {book.title}
              </p>
              <p className="truncate text-xs text-[#696363]">
                {book.author}
                {book.pageCount ? ` · ${book.pageCount} págs.` : ''}
              </p>
              <p className="mt-0.5 font-mono text-[10px] text-[#417344]">
                {book.isbn13}
              </p>
            </div>

            <span className="inline-flex shrink-0 items-center gap-1 rounded-[4px] bg-[#20332f] px-2.5 py-1.5 text-[11px] font-bold text-[#f4f2e9] transition group-hover:bg-[#23584b]">
              <BookCheck className="h-3.5 w-3.5" />
              Leído
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};
