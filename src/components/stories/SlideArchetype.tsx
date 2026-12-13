import React, { useState } from 'react';
import { generateShareLink, WrappedPayload } from '../../api/wrappedClient';
import { Award, Check, Copy, Share2, Sparkles } from 'lucide-react';

interface SlideArchetypeProps {
  data: WrappedPayload;
  isSharedView?: boolean;
  onExportImage: (shareUrl: string) => Promise<void>;
}

export const SlideArchetype: React.FC<SlideArchetypeProps> = ({
  data,
  isSharedView = false,
  onExportImage,
}) => {
  const { archetype, summary, preferences, year } = data;
  const [copied, setCopied] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const buildPublicShareUrl = () =>
    `${window.location.origin}/share/${data.shareToken}`;

  const resolveShareUrl = async (): Promise<string> => {
    // En vista pública (/share/{token}) somos visitantes externos: reutilizamos el enlace directamente
    // sin invocar POST /api/v1/wrapped/{year}/share (que devolvería 404 para el visitante).
    if (isSharedView) {
      return buildPublicShareUrl();
    }
    try {
      const { shareUrl } = await generateShareLink(year);
      return shareUrl;
    } catch {
      return buildPublicShareUrl();
    }
  };

  const handleCopyPublicLink = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setActionError(null);
    const shareUrl = await resolveShareUrl();
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setActionError('No se pudo copiar al portapapeles en este navegador.');
    }
  };

  const handleShareStoryImage = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setActionError(null);
    setSharing(true);
    try {
      const shareUrl = await resolveShareUrl();
      await onExportImage(shareUrl);
    } catch {
      setActionError('No se pudo generar la tarjeta para compartir.');
    } finally {
      setSharing(false);
    }
  };

  return (
    <div className="no-scrollbar flex h-full flex-col justify-between gap-3 overflow-y-auto px-5 py-5">
      <div className="text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-warning-main px-3 py-1 text-xs font-bold uppercase tracking-wider text-brand-success-pressed shadow-brand-2">
          <Award className="h-3.5 w-3.5" />
          Arquetipo Lector {year}
        </span>
      </div>

      {/* Tarjeta Coleccionable del Arquetipo */}
      <div className="my-auto rounded-3xl border-2 border-brand-warning-main bg-gradient-to-b from-brand-warning-bg via-brand-cream to-brand-warning-main/60 p-6 text-center shadow-brand-8">
        <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-warning-main/80 text-brand-success-pressed ring-1 ring-brand-warning-pressed/40">
          <Award className="h-9 w-9" />
        </div>
        <div className="font-mono text-[11px] font-bold uppercase tracking-widest text-brand-warning-pressed">
          {archetype.code}
        </div>
        <h3 className="mt-1 font-serif text-2xl font-bold text-brand-success-pressed">
          {archetype.title}
        </h3>
        <p className="mt-2 text-xs leading-relaxed text-brand-success-main">
          {archetype.description}
        </p>

        <div className="mt-5 grid grid-cols-3 items-center justify-items-center gap-2 rounded-2xl bg-brand-success-pressed px-3 py-3 text-center text-brand-gray-10 shadow-brand-2">
          <div className="flex w-full min-w-0 flex-col items-center justify-center text-center">
            <div className="text-lg font-extrabold leading-tight text-brand-gray-10">
              {summary.totalBooks}
            </div>
            <div className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-brand-gray-10">
              Libros
            </div>
          </div>
          <div className="flex w-full min-w-0 flex-col items-center justify-center text-center">
            <div className="text-lg font-extrabold leading-tight text-brand-gray-10">
              {summary.totalPages.toLocaleString()}
            </div>
            <div className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-brand-gray-10">
              Páginas
            </div>
          </div>
          <div className="flex w-full min-w-0 flex-col items-center justify-center text-center">
            <div className="max-w-full truncate text-sm font-extrabold leading-tight text-brand-gray-10">
              {preferences.topGenres[0]?.genre || 'Ficción'}
            </div>
            <div className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-brand-gray-10">
              Top Género
            </div>
          </div>
        </div>
      </div>

      {/* Acciones de Compartición */}
      <div className="space-y-2">
        {actionError && (
          <p className="rounded-lg bg-brand-danger-bg px-2.5 py-1 text-center text-[11px] font-medium text-brand-danger-pressed">
            {actionError}
          </p>
        )}

        <button
          type="button"
          onClick={handleShareStoryImage}
          disabled={sharing}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-warning-main py-3 text-sm font-bold text-brand-success-pressed shadow-brand-4 transition hover:bg-brand-warning-bg disabled:opacity-50"
        >
          <Share2 className="h-4 w-4" />
          {sharing ? 'Generando tarjeta PNG...' : 'Compartir Tarjeta para Stories'}
        </button>

        <button
          type="button"
          onClick={handleCopyPublicLink}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-brand-warning-border/60 bg-brand-success-pressed/65 py-2.5 text-xs font-semibold text-brand-warning-bg transition hover:bg-brand-success-pressed"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-brand-success-focus" />
              <span className="text-brand-success-focus">
                ¡Enlace público copiado al portapapeles!
              </span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4 text-brand-warning-main" />
              <span>Copiar enlace público (/share/{data.shareToken})</span>
            </>
          )}
        </button>

        {isSharedView && (
          <a
            href="/"
            onClick={(e) => e.stopPropagation()}
            className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-brand-warning-main/70 bg-brand-warning-bg/95 py-2.5 text-xs font-bold text-brand-success-pressed transition hover:bg-brand-gray-10"
          >
            <Sparkles className="h-3.5 w-3.5 text-brand-warning-pressed" />
            Crea tu propio Reading Wrapped
          </a>
        )}
      </div>
    </div>
  );
};
