import React from 'react';
import { BookOpen, Library, Sparkles } from 'lucide-react';

interface ProfileTabProps {
  guestId: string;
  selectedYear: number;
  onGoToWrapped: () => void;
  onGoToCatalog: () => void;
}

export const ProfileTab: React.FC<ProfileTabProps> = ({
  guestId,
  selectedYear,
  onGoToWrapped,
  onGoToCatalog,
}) => {
  return (
    <div className="flex flex-col gap-3 px-3 pb-6 pt-3">
      <section className="flex items-center gap-3.5 rounded-[10px] bg-white p-4 shadow-[0_4px_6px_rgba(0,0,0,0.12)]">
        <div
          aria-hidden="true"
          className="h-[56px] w-[56px] shrink-0 rounded-full border border-[#d8cfc0] bg-white"
        />
        <div className="min-w-0">
          <h2 className="font-serif text-[18px] text-[#20332f]">
            Lector Invitado
          </h2>
          <p className="mt-0.5 truncate font-mono text-xs text-[#696363]">
            Guest Session · {guestId.slice(0, 8)}
          </p>
        </div>
      </section>

      <section className="flex flex-col gap-2 rounded-[10px] bg-white p-4 shadow-[0_4px_6px_rgba(0,0,0,0.12)]">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#417344]">
          Accesos rápidos
        </h3>

        <button
          type="button"
          onClick={onGoToWrapped}
          className="flex items-center justify-between rounded-[6px] bg-[#f4f2e9] px-3.5 py-3 text-left transition hover:bg-[#e8e1d1]"
        >
          <span className="flex items-center gap-2.5 text-sm font-bold text-[#20332f]">
            <Sparkles className="h-4 w-4 text-[#417344]" />
            Reading Wrapped {selectedYear}
          </span>
          <BookOpen className="h-4 w-4 text-[#696363]" />
        </button>

        <button
          type="button"
          onClick={onGoToCatalog}
          className="flex items-center justify-between rounded-[6px] bg-[#f4f2e9] px-3.5 py-3 text-left transition hover:bg-[#e8e1d1]"
        >
          <span className="flex items-center gap-2.5 text-sm font-bold text-[#20332f]">
            <Library className="h-4 w-4 text-[#417344]" />
            Explorar Catálogo Comunitario
          </span>
        </button>
      </section>
    </div>
  );
};
