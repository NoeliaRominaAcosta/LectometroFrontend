import React, { useEffect, useState } from 'react';
import { Check, Heart, Loader2 } from 'lucide-react';
import { motion } from 'framer-motion';
import {
  BookDto,
  createCommunityBook,
  deleteCommunityBook,
  fetchMyLibraryBooks,
  requestCoverUploadUrl,
  updateBookReadingStatus,
  uploadBinaryToS3,
} from '../../api/wrappedClient';
import {
  AllowedCoverMimeType,
  MAX_COVER_SIZE_BYTES,
  compressCoverImageToWebp,
} from '../../utils/imageCompressor';
import bannerImage from '../../assets/icons/banner.svg';
import bookCoverExample from '../../assets/icons/bookcoverexample.svg';
import burningLoveCover from '../../assets/icons/71cmTOjKy6L._SL1500_.jpg';
import bookOpenDuotoneIcon from '../../assets/icons/Book_open_duotone.svg';
import starFilledIcon from '../../assets/icons/Star_duotone.svg';
import starEmptyIcon from '../../assets/icons/Star_duotone_empty.svg';

interface FeedCardItem {
  id: string;
  userName: string;
  variant: 'reading' | 'rated';
  statusText: string;
  bookTitle: string;
  bookAuthor: string;
  coverSrc?: string;
  rating?: number;
}

const INITIAL_FEED_ITEMS: FeedCardItem[] = [
  {
    id: 'card-1',
    userName: 'M I RI A M ☁️',
    variant: 'reading',
    statusText: 'is currently reading',
    bookTitle: 'Burning Love',
    bookAuthor: 'by Berta Martin Collado',
    coverSrc: burningLoveCover,
  },
  {
    id: 'card-2',
    userName: 'M I RI A M ☁️',
    variant: 'rated',
    statusText: 'rated a book',
    bookTitle: 'Burning Love',
    bookAuthor: 'by Berta Martin Collado',
    coverSrc: burningLoveCover,
    rating: 4,
  },
  {
    id: 'card-3',
    userName: 'M I RI A M ☁️',
    variant: 'reading',
    statusText: 'is currently reading',
    bookTitle: 'Burning Love',
    bookAuthor: 'by Berta Martin Collado',
    coverSrc: burningLoveCover,
  },
];

function getLocalTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function normalizeBookKey(title: string, author: string): string {
  return `${title.trim().toLowerCase()}|${author
    .replace(/^by\s+/i, '')
    .trim()
    .toLowerCase()}`;
}

async function uploadFeedAssetCover(assetUrl?: string): Promise<string | undefined> {
  if (!assetUrl) return undefined;
  try {
    const response = await fetch(assetUrl);
    if (!response.ok) return undefined;

    const rawBlob = await response.blob();
    if (!rawBlob.size || !rawBlob.type.startsWith('image/')) {
      return undefined;
    }

    let uploadBlob: Blob = rawBlob;
    let contentType: AllowedCoverMimeType =
      rawBlob.type === 'image/png'
        ? 'image/png'
        : rawBlob.type === 'image/webp'
          ? 'image/webp'
          : 'image/jpeg';

    try {
      const file = new File([rawBlob], 'cover.jpg', { type: contentType });
      const compressed = await compressCoverImageToWebp(file);
      uploadBlob = compressed.blob;
      contentType = compressed.contentType;
    } catch {
      if (uploadBlob.size > MAX_COVER_SIZE_BYTES) {
        return undefined;
      }
    }

    const presign = await requestCoverUploadUrl(contentType, uploadBlob.size);
    await uploadBinaryToS3(presign.uploadUrl, uploadBlob, contentType);
    return presign.publicCoverUrl;
  } catch {
    return undefined;
  }
}

interface HomeFeedProps {
  refreshKey?: number;
  onLibraryChanged?: (message: string) => void;
}

const HEART_BURST_PARTICLES = [
  { id: 'p1', midX: -14, endX: -32, endY: -54, rotate: -26, size: 15, delay: 0, color: 'text-brand-danger-main' },
  { id: 'p2', midX: -18, endX: -12, endY: -76, rotate: -14, size: 17, delay: 0.04, color: 'text-brand-danger-hover' },
  { id: 'p3', midX: 6, endX: -4, endY: -86, rotate: -6, size: 18, delay: 0.08, color: 'text-brand-danger-main' },
  { id: 'p4', midX: 16, endX: 14, endY: -74, rotate: 14, size: 16, delay: 0.03, color: 'text-brand-warning-pressed' },
  { id: 'p5', midX: 20, endX: 34, endY: -56, rotate: 28, size: 15, delay: 0.06, color: 'text-brand-danger-main' },
  { id: 'p6', midX: -10, endX: -24, endY: -40, rotate: -20, size: 13, delay: 0.11, color: 'text-brand-warning-pressed' },
  { id: 'p7', midX: 10, endX: 24, endY: -42, rotate: 20, size: 13, delay: 0.1, color: 'text-brand-danger-hover' },
  { id: 'p8', midX: -4, endX: 6, endY: -64, rotate: 8, size: 14, delay: 0.13, color: 'text-brand-danger-main' },
];

export const HomeFeed: React.FC<HomeFeedProps> = ({
  refreshKey = 0,
  onLibraryChanged,
}) => {
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});
  const [burstKeys, setBurstKeys] = useState<Record<string, number>>({});
  const [toReadBookIdsByKey, setToReadBookIdsByKey] = useState<
    Record<string, string>
  >({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Sincroniza cuáles de estas cards ya están en "Por leer" en la biblioteca del usuario
  useEffect(() => {
    let active = true;
    fetchMyLibraryBooks('TO_READ')
      .then((books) => {
        if (!active) return;
        const map: Record<string, string> = {};
        for (const b of books) {
          map[normalizeBookKey(b.title, b.author)] = b.id;
        }
        setToReadBookIdsByKey(map);
      })
      .catch(() => {
        // Ignora fallos silenciosos al sincronizar estado inicial
      });
    return () => {
      active = false;
    };
  }, [refreshKey]);

  const toggleLike = (id: string) => {
    const nextLiked = !likedIds[id];
    setLikedIds((prev) => ({ ...prev, [id]: nextLiked }));
    if (nextLiked) {
      setBurstKeys((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }));
    }
  };

  const handleToggleToRead = async (item: FeedCardItem) => {
    setActionError(null);
    setBusyId(item.id);
    const key = normalizeBookKey(item.bookTitle, item.bookAuthor);
    const existingBookId = toReadBookIdsByKey[key];

    try {
      if (existingBookId) {
        await deleteCommunityBook(existingBookId);
        setToReadBookIdsByKey((prev) => {
          const next = { ...prev };
          delete next[key];
          return next;
        });
        onLibraryChanged?.(
          `«${item.bookTitle}» quitado de Pendientes por leer.`
        );
        return;
      }

      const cleanAuthor = item.bookAuthor.replace(/^by\s+/i, '').trim();
      const uploadedCoverUrl = await uploadFeedAssetCover(item.coverSrc);
      let savedBook: BookDto;
      try {
        savedBook = await createCommunityBook({
          title: item.bookTitle,
          author: cleanAuthor,
          genres: ['Fiction'],
          ...(uploadedCoverUrl ? { coverUrl: uploadedCoverUrl } : {}),
          markAsRead: {
            enabled: true,
            dateRead: getLocalTodayIsoDate(),
            userRating: 5,
            status: 'TO_READ',
          },
        });
        if (savedBook.userReadingStatus !== 'TO_READ') {
          savedBook = await updateBookReadingStatus(savedBook.id, 'TO_READ');
        }
      } catch (err) {
        throw err;
      }

      setToReadBookIdsByKey((prev) => ({ ...prev, [key]: savedBook.id }));
      onLibraryChanged?.(`«${item.bookTitle}» agregado a Pendientes por leer.`);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'No se pudo asignar el estado "Por leer"'
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex flex-col gap-[12px] px-[6px] pb-5 pt-[11px]">
      {/* Banner principal */}
      <section
        aria-label="Banner principal"
        className="mx-[6px] overflow-hidden rounded-[10px] bg-brand-gray-10 shadow-brand-2"
      >
        <img
          src={bannerImage}
          alt="2026 Goodreads Award Winners"
          width={391}
          height={251}
          className="block h-auto w-full"
        />
      </section>

      {actionError && (
        <div className="mx-[6px] rounded-[8px] border border-brand-danger-border bg-brand-danger-bg p-2.5 text-center text-xs text-brand-danger-pressed">
          {actionError}
        </div>
      )}

      {/* Feed de Book Cards */}
      <div className="flex flex-col gap-[12px]">
        {INITIAL_FEED_ITEMS.map((item) => {
          const isLiked = Boolean(likedIds[item.id]);
          const key = normalizeBookKey(item.bookTitle, item.bookAuthor);
          const isToRead = Boolean(toReadBookIdsByKey[key]);
          const isBusy = busyId === item.id;

          return (
            <article
              key={item.id}
              className="rounded-[7.5px] bg-brand-gray-10 px-[17px] pb-[14px] pt-[10px] shadow-[0_5px_5px_rgba(0,0,0,0.25)]"
            >
              {/* Header de la card: avatar + usuario + estado */}
              <div className="flex items-center gap-[10px]">
                {/* Avatar placeholder en blanco */}
                <div
                  aria-hidden="true"
                  className="h-[34px] w-[34px] shrink-0 rounded-full border border-brand-warning-focus bg-brand-gray-10"
                />

                <div className="flex min-w-0 flex-wrap items-center gap-x-[12px] gap-y-0.5">
                  <span className="font-sans text-[13.7px] font-bold leading-[17.5px] text-brand-success-main">
                    {item.userName}
                  </span>
                  <span className="font-sans text-[14.9px] leading-[22px] text-brand-gray-100 underline decoration-solid underline-offset-2">
                    {item.statusText}
                  </span>
                  {item.variant === 'rated' && (
                    <Heart
                      className="h-[17px] w-[17px] shrink-0 text-brand-line-icon"
                      fill="var(--color-warning-focus)"
                      strokeWidth={1.7}
                      aria-hidden="true"
                    />
                  )}
                </div>
              </div>

              {/* Cuerpo de la card: portada + info del libro */}
              <div className="mt-[8px] flex items-start gap-[13px] pl-[44px]">
                <img
                  src={item.coverSrc ?? bookCoverExample}
                  alt={`Portada de ${item.bookTitle}`}
                  width={65}
                  height={91}
                  className="h-[91px] w-[65px] shrink-0 rounded-[2px] object-cover"
                />

                <div className="flex min-w-0 flex-1 flex-col items-start">
                  <h2 className="font-serif text-[17.4px] font-normal leading-[26px] text-brand-gray-100">
                    {item.bookTitle}
                  </h2>
                  <p className="font-sans text-[12.4px] leading-[22px] text-brand-muted-text">
                    {item.bookAuthor}
                  </p>

                  {item.variant === 'reading' ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleToggleToRead(item)}
                      className={`mt-[8px] inline-flex h-[32.5px] items-center overflow-hidden rounded-[4px] transition active:scale-[0.98] disabled:opacity-60 ${
                        isToRead
                          ? 'border border-brand-warning-border bg-brand-warning-bg text-brand-warning-pressed hover:bg-brand-warning-focus'
                          : 'bg-brand-success-pressed text-brand-cream hover:bg-brand-success-main'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1 px-[10px] font-sans text-[12.15px] leading-[18px]">
                        {isBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : isToRead ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : null}
                        Por leer
                      </span>
                      <span
                        aria-hidden="true"
                        className={`h-full w-[1px] ${
                          isToRead
                            ? 'bg-brand-warning-border/60'
                            : 'bg-brand-cream/35'
                        }`}
                      />
                      <span className="flex items-center justify-center px-[8px]">
                        <img
                          src={bookOpenDuotoneIcon}
                          alt=""
                          width={21}
                          height={18}
                          className="h-[18px] w-[21px]"
                        />
                      </span>
                    </button>
                  ) : (
                    <div className="mt-[2px] flex flex-col items-start gap-[4px]">
                      <button
                        type="button"
                        className="font-sans text-[12px] leading-[15px] text-brand-neutral-100 hover:underline"
                      >
                        View review
                      </button>

                      <div
                        className="flex items-center gap-[1px]"
                        aria-label={`Calificación: ${item.rating ?? 0} de 5 estrellas`}
                      >
                        {Array.from({ length: 5 }, (_, idx) => {
                          const isFilled = idx < (item.rating ?? 0);
                          return (
                            <img
                              key={idx}
                              src={isFilled ? starFilledIcon : starEmptyIcon}
                              alt=""
                              width={21}
                              height={22}
                              className="h-[22px] w-[21px]"
                            />
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Acciones inferiores: Like / Comment */}
              <div className="mt-[10px] flex items-center gap-[18px] pl-[44px]">
                <div className="relative inline-flex items-center">
                  <button
                    type="button"
                    onClick={() => toggleLike(item.id)}
                    aria-pressed={isLiked}
                    aria-label={isLiked ? 'Quitar like' : 'Like'}
                    className={
                      isLiked
                        ? 'inline-flex items-center justify-center text-brand-danger-main transition hover:scale-110 active:scale-95'
                        : 'font-sans text-[13.7px] leading-[17.4px] text-brand-neutral-100 transition hover:underline'
                    }
                  >
                    {isLiked ? (
                      <motion.span
                        key={`heart-${item.id}-${burstKeys[item.id] ?? 0}`}
                        initial={{ scale: 0.35, opacity: 0 }}
                        animate={{ scale: [0.35, 1.32, 0.94, 1], opacity: 1 }}
                        transition={{
                          duration: 0.38,
                          times: [0, 0.45, 0.75, 1],
                          ease: 'easeOut',
                        }}
                        className="inline-flex items-center justify-center"
                      >
                        <Heart
                          className="h-[18px] w-[18px]"
                          fill="currentColor"
                          strokeWidth={1.8}
                          aria-hidden="true"
                        />
                      </motion.span>
                    ) : (
                      'Like'
                    )}
                  </button>

                  {isLiked && (burstKeys[item.id] ?? 0) > 0 && (
                    <div
                      key={`burst-${item.id}-${burstKeys[item.id]}`}
                      aria-hidden="true"
                      className="pointer-events-none absolute left-1/2 top-1/2 z-30 h-0 w-0 overflow-visible"
                    >
                      {HEART_BURST_PARTICLES.map((particle) => (
                        <motion.span
                          key={particle.id}
                          style={{
                            marginLeft: -particle.size / 2,
                            marginTop: -particle.size / 2,
                          }}
                          initial={{
                            x: 0,
                            y: 0,
                            scale: 0.3,
                            opacity: 0,
                            rotate: 0,
                          }}
                          animate={{
                            x: [0, particle.midX * 0.5, particle.midX, particle.endX],
                            y: [0, particle.endY * 0.3, particle.endY * 0.78, particle.endY],
                            scale: [0.3, 1.15, 0.95, 0.45],
                            opacity: [0, 1, 1, 0],
                            rotate: [
                              0,
                              particle.rotate * 0.35,
                              particle.rotate * 0.8,
                              particle.rotate,
                            ],
                          }}
                          transition={{
                            duration: 0.95,
                            delay: particle.delay,
                            times: [0, 0.2, 0.72, 1],
                            ease: 'easeOut',
                          }}
                          className={`absolute left-0 top-0 block ${particle.color}`}
                        >
                          <Heart
                            width={particle.size}
                            height={particle.size}
                            fill="currentColor"
                            strokeWidth={1.5}
                          />
                        </motion.span>
                      ))}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  className="font-sans text-[13.7px] leading-[17.4px] text-brand-neutral-100 transition hover:underline"
                >
                  Comment
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
