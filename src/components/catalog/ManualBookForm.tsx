import React, { useEffect, useState } from 'react';
import {
  ApiProblemError,
  BookDto,
  ReadingStatus,
  createCommunityBook,
  deleteCommunityBook,
  getStoredGuestSession,
  requestCoverUploadUrl,
  updateBookReadingStatus,
  uploadBinaryToS3,
} from '../../api/wrappedClient';
import { READING_STATUS_OPTIONS } from './CatalogTab';
import { compressCoverImageToWebp } from '../../utils/imageCompressor';
import { validateOptionalIsbn } from '../../utils/isbnValidator';
import { ImagePlus, Loader2, Save, Trash2, X } from 'lucide-react';

interface ManualBookFormProps {
  initialTitle?: string;
  initialBook?: BookDto | null;
  currentUserId?: string;
  onClose: () => void;
  onCreated: (book: BookDto, markedAsRead: boolean) => void;
  onDeleted?: (bookId: string) => void;
}

function getLocalTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const ManualBookForm: React.FC<ManualBookFormProps> = ({
  initialTitle = '',
  initialBook = null,
  currentUserId,
  onClose,
  onCreated,
  onDeleted,
}) => {
  const isExistingBook = Boolean(initialBook);
  const resolvedUserId =
    currentUserId !== undefined
      ? currentUserId
      : (getStoredGuestSession()?.userId ?? '');
  const canDeleteBook = Boolean(
    initialBook &&
      resolvedUserId &&
      (Boolean(initialBook.userReadingStatus) ||
        (initialBook.createdByUserId &&
          initialBook.createdByUserId === resolvedUserId))
  );
  const initialIsbn =
    initialBook?.isbn13 && !initialBook.isbn13.startsWith('SYNTH-')
      ? initialBook.isbn13
      : '';
  const isIsbnReadOnly = isExistingBook;

  const [title, setTitle] = useState(initialBook?.title ?? initialTitle);
  const [author, setAuthor] = useState(initialBook?.author ?? '');
  const [isbn, setIsbn] = useState(initialIsbn);
  const [description, setDescription] = useState(initialBook?.description ?? '');
  const [pageCount, setPageCount] = useState(
    initialBook?.pageCount ? String(initialBook.pageCount) : ''
  );
  const [publishYear, setPublishYear] = useState(
    initialBook?.publishYear ? String(initialBook.publishYear) : ''
  );
  const [genresText, setGenresText] = useState(
    initialBook?.genres?.length ? initialBook.genres.join(', ') : 'Fiction, Indie'
  );
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState<string | null>(
    initialBook?.coverUrl ?? null
  );
  const [markAsRead, setMarkAsRead] = useState(true);

  useEffect(() => {
    if (!coverFile) {
      setCoverPreviewUrl(initialBook?.coverUrl ?? null);
      return;
    }
    const objectUrl = URL.createObjectURL(coverFile);
    setCoverPreviewUrl(objectUrl);
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [coverFile, initialBook?.coverUrl]);
  const [readingStatus, setReadingStatus] = useState<ReadingStatus>(
    initialBook?.userReadingStatus ?? 'READ'
  );
  const [dateRead, setDateRead] = useState(
    () => initialBook?.userDateRead || getLocalTodayIsoDate()
  );
  const [userRating, setUserRating] = useState(initialBook?.userRating ?? 5);

  const [submitting, setSubmitting] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    setConfirmingDelete(false);
  }, [initialBook?.id]);

  const handleDelete = async () => {
    if (!initialBook || deleting || submitting) return;
    setError(null);
    setFieldErrors({});
    setDeleting(true);

    try {
      await deleteCommunityBook(initialBook.id);
      onDeleted?.(initialBook.id);
    } catch (err) {
      if (err instanceof ApiProblemError) {
        setError(err.detail);
        if (err.fieldErrors) {
          setFieldErrors(err.fieldErrors);
        }
      } else {
        setError(
          err instanceof Error ? err.message : 'Error al eliminar el libro'
        );
      }
      setConfirmingDelete(false);
    } finally {
      setDeleting(false);
    }
  };

  const handleIsbnChange = (value: string) => {
    setIsbn(value);
    if (fieldErrors.isbn) {
      const check = validateOptionalIsbn(value);
      setFieldErrors((prev) => {
        if (check.valid) {
          const { isbn: _removed, ...rest } = prev;
          return rest;
        }
        return { ...prev, isbn: check.error || 'ISBN inválido' };
      });
    }
  };

  const handleIsbnBlur = () => {
    if (isIsbnReadOnly) return;
    const check = validateOptionalIsbn(isbn);
    setFieldErrors((prev) => {
      if (check.valid) {
        if (!prev.isbn) return prev;
        const { isbn: _removed, ...rest } = prev;
        return rest;
      }
      return { ...prev, isbn: check.error || 'ISBN inválido' };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});

    // Si el libro ya existe en el catálogo, sus metadatos NO se modifican:
    // solo se actualiza el estado/fecha/calificación del usuario.
    if (isExistingBook && initialBook) {
      setSubmitting(true);
      try {
        const updated = await updateBookReadingStatus(
          initialBook.id,
          readingStatus,
          { dateRead, userRating }
        );
        const countsInWrapped = readingStatus === 'READ';
        onCreated(updated, countsInWrapped);
      } catch (err) {
        if (err instanceof ApiProblemError) {
          setError(err.detail);
          if (err.fieldErrors) {
            setFieldErrors(err.fieldErrors);
          }
        } else {
          setError(
            err instanceof Error
              ? err.message
              : 'Error al actualizar el estado de lectura'
          );
        }
      } finally {
        setSubmitting(false);
      }
      return;
    }

    let normalizedIsbn: string | undefined = isbn.trim() || undefined;
    if (!isIsbnReadOnly) {
      const isbnCheck = validateOptionalIsbn(isbn);
      if (!isbnCheck.valid) {
        const isbnMsg = isbnCheck.error || 'ISBN inválido';
        setError('Revisá el ISBN ingresado antes de guardar.');
        setFieldErrors({ isbn: isbnMsg });
        return;
      }
      normalizedIsbn = isbnCheck.normalized;
    }

    setSubmitting(true);

    try {
      let publicCoverUrl: string | undefined =
        initialBook?.coverUrl || undefined;

      // 1. Si el usuario adjuntó imagen, la comprimimos respetando el MIME real y límite <= 1 MB
      if (coverFile) {
        const { blob, contentType } = await compressCoverImageToWebp(coverFile);
        const presign = await requestCoverUploadUrl(
          contentType,
          blob.size,
          initialBook?.id
        );
        await uploadBinaryToS3(presign.uploadUrl, blob, contentType);
        publicCoverUrl = presign.publicCoverUrl;
      }

      const genres = genresText
        .split(',')
        .map((g) => g.trim())
        .filter(Boolean);

      const parsedPages = pageCount.trim() ? Number(pageCount) : undefined;
      const parsedPublishYear = publishYear.trim()
        ? Number(publishYear)
        : undefined;

      // 2. Registramos el libro en el catálogo comunitario (con ISBN real o SYNTH-* automático)
      const created = await createCommunityBook({
        isbn: normalizedIsbn,
        title: title.trim(),
        author: author.trim(),
        description: description.trim() || undefined,
        pageCount: parsedPages && parsedPages > 0 ? parsedPages : undefined,
        publishYear:
          parsedPublishYear && !Number.isNaN(parsedPublishYear)
            ? parsedPublishYear
            : undefined,
        genres: genres.length > 0 ? genres : ['Fiction'],
        coverUrl: publicCoverUrl,
        markAsRead: {
          enabled: markAsRead,
          dateRead,
          userRating,
          status: readingStatus,
        },
      });

      const countsInWrapped = markAsRead && readingStatus === 'READ';
      onCreated(created, countsInWrapped);
    } catch (err) {
      if (err instanceof ApiProblemError) {
        setError(err.detail);
        if (err.fieldErrors) {
          setFieldErrors(err.fieldErrors);
        }
      } else {
        setError(
          err instanceof Error ? err.message : 'Error al guardar el libro'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand-success-pressed/75 p-4 backdrop-blur-sm">
      <form
        onSubmit={handleSubmit}
        className="no-scrollbar max-h-[90vh] w-full max-w-md space-y-3.5 overflow-y-auto rounded-3xl border border-brand-neutral-80/60 bg-brand-neutral-90 p-6 text-brand-gray-10 shadow-brand-8"
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-serif text-lg font-bold text-brand-gray-10">
              {isExistingBook
                ? 'Registrar Lectura del Catálogo'
                : 'Alta Manual en Catálogo Comunitario'}
            </h3>
            {isExistingBook && initialBook && (
              <p className="text-[11px] text-brand-warning-border">
                Libro del catálogo ({initialBook.isbn13}) · Los datos del libro no se pueden modificar; solo podés actualizar tu estado de lectura, fecha o calificación.
              </p>
            )}
          </div>
          <button
            type="button"
            disabled={submitting || deleting}
            onClick={onClose}
            className="rounded-full p-1 text-brand-warning-bg transition hover:bg-brand-warning-border hover:text-brand-success-pressed disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-brand-danger-border bg-brand-danger-bg p-3 text-xs text-brand-danger-pressed">
            <p className="font-medium">{error}</p>
            {Object.keys(fieldErrors).length > 0 && (
              <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-[11px] text-brand-danger-main">
                {Object.entries(fieldErrors).map(([field, msg]) => (
                  <li key={field}>
                    <span className="font-mono">{field}</span>: {msg}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-brand-warning-bg">
            Título *
          </label>
          <input
            type="text"
            required
            readOnly={isExistingBook}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ej: Nuestra parte de noche"
            className={`mt-1 w-full rounded-xl border border-brand-success-border px-3 py-2 text-sm placeholder-brand-gray-60 transition hover:border-brand-warning-border focus:border-brand-warning-border focus:outline-none ${
              isExistingBook
                ? 'bg-brand-gray-20 text-brand-gray-80'
                : 'bg-brand-gray-10 text-brand-gray-100'
            }`}
          />
          {fieldErrors.title && (
            <p className="mt-1 text-[11px] font-medium text-brand-warning-border">
              {fieldErrors.title}
            </p>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-brand-warning-bg">
            Autor(a) *
          </label>
          <input
            type="text"
            required
            readOnly={isExistingBook}
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            placeholder="Ej: Mariana Enriquez"
            className={`mt-1 w-full rounded-xl border border-brand-success-border px-3 py-2 text-sm placeholder-brand-gray-60 transition hover:border-brand-warning-border focus:border-brand-warning-border focus:outline-none ${
              isExistingBook
                ? 'bg-brand-gray-20 text-brand-gray-80'
                : 'bg-brand-gray-10 text-brand-gray-100'
            }`}
          />
          {fieldErrors.author && (
            <p className="mt-1 text-[11px] font-medium text-brand-warning-border">
              {fieldErrors.author}
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="manual-book-isbn"
              className="block text-xs font-semibold text-brand-warning-bg"
            >
              ISBN (Opcional)
            </label>
            <input
              id="manual-book-isbn"
              type="text"
              readOnly={isIsbnReadOnly}
              aria-invalid={Boolean(fieldErrors.isbn)}
              value={isbn}
              onChange={(e) => handleIsbnChange(e.target.value)}
              onBlur={handleIsbnBlur}
              placeholder={
                isExistingBook && !initialIsbn
                  ? initialBook?.isbn13 || 'SYNTH-...'
                  : 'Vacío = SYNTH-...'
              }
              className={`mt-1 w-full rounded-xl border px-3 py-2 text-xs placeholder-brand-gray-60 transition focus:outline-none ${
                fieldErrors.isbn
                  ? 'border-brand-danger-main focus:border-brand-danger-main'
                  : 'border-brand-success-border hover:border-brand-warning-border focus:border-brand-warning-border'
              } ${
                isIsbnReadOnly
                  ? 'bg-brand-gray-20 text-brand-gray-80'
                  : 'bg-brand-gray-10 text-brand-gray-100'
              }`}
            />
            {fieldErrors.isbn && (
              <p
                role="alert"
                className="mt-1 text-[11px] font-medium text-brand-danger-bg"
              >
                {fieldErrors.isbn}
              </p>
            )}
          </div>
          <div>
            <label className="block text-xs font-semibold text-brand-warning-bg">
              Páginas
            </label>
            <input
              type="number"
              min={1}
              readOnly={isExistingBook}
              value={pageCount}
              onChange={(e) => setPageCount(e.target.value)}
              placeholder="Ej: 320"
              className={`mt-1 w-full rounded-xl border border-brand-success-border px-3 py-2 text-xs placeholder-brand-gray-60 transition hover:border-brand-warning-border focus:border-brand-warning-border focus:outline-none ${
                isExistingBook
                  ? 'cursor-not-allowed bg-brand-gray-20 text-brand-gray-80'
                  : 'bg-brand-gray-10 text-brand-gray-100'
              }`}
            />
            {fieldErrors.pageCount && (
              <p className="mt-1 text-[11px] font-medium text-brand-warning-border">
                {fieldErrors.pageCount}
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-brand-warning-bg">
              Año Publicación
            </label>
            <input
              type="number"
              readOnly={isExistingBook}
              value={publishYear}
              onChange={(e) => setPublishYear(e.target.value)}
              placeholder="Ej: 2024"
              className={`mt-1 w-full rounded-xl border border-brand-success-border px-3 py-2 text-xs placeholder-brand-gray-60 transition hover:border-brand-warning-border focus:border-brand-warning-border focus:outline-none ${
                isExistingBook
                  ? 'cursor-not-allowed bg-brand-gray-20 text-brand-gray-80'
                  : 'bg-brand-gray-10 text-brand-gray-100'
              }`}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-brand-warning-bg">
              Géneros (separados por coma)
            </label>
            <input
              type="text"
              readOnly={isExistingBook}
              value={genresText}
              onChange={(e) => setGenresText(e.target.value)}
              className={`mt-1 w-full rounded-xl border border-brand-success-border px-3 py-2 text-xs placeholder-brand-gray-60 transition hover:border-brand-warning-border focus:border-brand-warning-border focus:outline-none ${
                isExistingBook
                  ? 'cursor-not-allowed bg-brand-gray-20 text-brand-gray-80'
                  : 'bg-brand-gray-10 text-brand-gray-100'
              }`}
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-brand-warning-bg">
            Sinopsis / Descripción
          </label>
          <textarea
            rows={4}
            readOnly={isExistingBook}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={`mt-1 w-full resize-none rounded-xl border border-brand-success-border px-3 py-2 text-xs placeholder-brand-gray-60 transition hover:border-brand-warning-border focus:border-brand-warning-border focus:outline-none ${
              isExistingBook
                ? 'cursor-not-allowed bg-brand-gray-20 text-brand-gray-80'
                : 'bg-brand-gray-10 text-brand-gray-100'
            }`}
          />
        </div>

        {/* Portada con compresión WebP/JPEG en cliente + preview */}
        <div className="space-y-2">
          {coverPreviewUrl && (
            <div className="flex items-center gap-3 rounded-xl border border-brand-warning-border/50 bg-brand-success-main/25 p-2.5">
              <img
                src={coverPreviewUrl}
                alt="Vista previa de portada"
                className="h-16 w-11 shrink-0 rounded-md object-cover shadow-brand-2"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-brand-gray-10">
                  {coverFile ? coverFile.name : 'Portada actual del catálogo'}
                </p>
                <p className="text-[11px] text-brand-warning-bg">
                  {coverFile
                    ? `${Math.max(1, Math.round(coverFile.size / 1024))} KB original · se optimizará <= 1 MB`
                    : 'Portada registrada en el catálogo'}
                </p>
              </div>
              {!isExistingBook && coverFile && (
                <button
                  type="button"
                  onClick={() => setCoverFile(null)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-brand-danger-border bg-brand-danger-bg px-2.5 py-1.5 text-[11px] font-semibold text-brand-danger-pressed transition hover:bg-brand-warning-border"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Quitar
                </button>
              )}
            </div>
          )}

          {!isExistingBook && (
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-brand-warning-border/80 bg-brand-success-main/25 py-2.5 text-xs font-semibold text-brand-warning-bg transition hover:border-brand-warning-border hover:bg-brand-warning-border/20 hover:text-brand-warning-border">
              <ImagePlus className="h-4 w-4 text-brand-warning-border" />
              <span>
                {coverFile
                  ? 'Cambiar imagen de portada'
                  : 'Subir portada'}
              </span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  setCoverFile(e.target.files?.[0] || null);
                  e.target.value = '';
                }}
              />
            </label>
          )}
        </div>

        {/* Opción Marcar como Leído */}
        <div className="rounded-2xl border border-brand-warning-border/50 bg-brand-success-main/25 p-3.5">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-brand-warning-bg transition hover:text-brand-warning-border">
            <input
              type="checkbox"
              checked={markAsRead}
              onChange={(e) => setMarkAsRead(e.target.checked)}
              className="rounded border-brand-success-border bg-brand-gray-10 accent-brand-warning-pressed"
            />
            Sumar a mis lecturas y recalcular mi Wrapped
          </label>

          {markAsRead && (
            <div className="mt-3 space-y-3">
              <div>
                <label className="block text-[11px] text-brand-warning-bg">
                  Estado de lectura
                </label>
                <select
                  aria-label="Estado de lectura"
                  value={readingStatus}
                  onChange={(e) =>
                    setReadingStatus(e.target.value as ReadingStatus)
                  }
                  className="mt-1 w-full rounded-lg border border-brand-success-border bg-brand-gray-10 px-2.5 py-1.5 text-xs font-semibold text-brand-gray-100 transition hover:border-brand-warning-border focus:border-brand-warning-border focus:outline-none"
                >
                  {READING_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-brand-warning-bg">
                    Fecha de lectura
                  </label>
                  <input
                    type="date"
                    value={dateRead}
                    onChange={(e) => setDateRead(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-brand-success-border bg-brand-gray-10 px-2.5 py-1.5 text-xs text-brand-gray-100 transition hover:border-brand-warning-border focus:border-brand-warning-border focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-brand-warning-bg">
                    Tu calificación (1-5 ★)
                  </label>
                  <select
                    value={userRating}
                    onChange={(e) => setUserRating(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-brand-success-border bg-brand-gray-10 px-2.5 py-1.5 text-xs text-brand-gray-100 transition hover:border-brand-warning-border focus:border-brand-warning-border focus:outline-none"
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
          )}
        </div>

        <button
          type="submit"
          disabled={submitting || deleting}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-warning-pressed py-3 text-sm font-bold text-brand-gray-10 shadow-brand-4 transition hover:bg-brand-warning-border hover:text-brand-success-pressed disabled:opacity-50"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              {isExistingBook
                ? 'Registrando Lectura...'
                : 'Guardando en Catálogo Global...'}
            </>
          ) : (
            <>
              <Save className="h-4 w-4" />
              {isExistingBook ? 'Guardar Lectura' : 'Guardar Libro'}
            </>
          )}
        </button>

        {canDeleteBook && initialBook && (
          <div className="border-t border-brand-neutral-80/40 pt-3">
            {!confirmingDelete ? (
              <button
                type="button"
                disabled={submitting || deleting}
                onClick={() => setConfirmingDelete(true)}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-brand-danger-border bg-brand-danger-bg py-2.5 text-xs font-bold text-brand-danger-pressed transition hover:bg-brand-danger-focus disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" />
                Eliminar libro del catálogo
              </button>
            ) : (
              <div
                role="alertdialog"
                aria-label="Confirmar eliminación del libro"
                className="space-y-2.5 rounded-2xl border border-brand-danger-border bg-brand-danger-bg p-3.5 text-brand-danger-pressed"
              >
                <p className="text-xs font-semibold leading-snug">
                  ¿Eliminar «{initialBook.title}» del catálogo comunitario? Esta
                  acción no se puede deshacer.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => setConfirmingDelete(false)}
                    className="rounded-lg border border-brand-gray-40 bg-brand-gray-10 py-2 text-xs font-semibold text-brand-gray-90 transition hover:bg-brand-gray-20 disabled:opacity-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={handleDelete}
                    className="flex items-center justify-center gap-1.5 rounded-lg bg-brand-danger-main py-2 text-xs font-bold text-brand-gray-10 transition hover:bg-brand-danger-hover disabled:opacity-50"
                  >
                    {deleting ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Eliminando...
                      </>
                    ) : (
                      <>
                        <Trash2 className="h-3.5 w-3.5" />
                        Sí, eliminar
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </form>
    </div>
  );
};
