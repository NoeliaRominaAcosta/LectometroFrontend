import React, { useEffect, useMemo, useState } from 'react';
import { StoryDeck } from './components/stories/StoryDeck';
import { ManualBookForm } from './components/catalog/ManualBookForm';
import { MobileHeader } from './components/layout/MobileHeader';
import { AppTab, MobileFooter } from './components/layout/MobileFooter';
import { HomeFeed } from './components/home/HomeFeed';
import { WrappedTab } from './components/wrapped/WrappedTab';
import { CatalogTab } from './components/catalog/CatalogTab';
import { ProfileTab } from './components/profile/ProfileTab';
import {
  BookDto,
  ensureGuestSession,
  getOrCreateAnonymousUserId,
} from './api/wrappedClient';

const TAB_TITLES: Record<AppTab, string> = {
  HOME: 'Home',
  WRAPPED: 'Wrapped',
  CATALOG: 'Catálogo',
  PROFILE: 'Perfil',
};

export const App: React.FC = () => {
  const currentYear = useMemo(() => new Date().getFullYear(), []);
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [activeTab, setActiveTab] = useState<AppTab>('HOME');
  const [wrappedMode, setWrappedMode] = useState<'IMPORT' | 'DECK'>('IMPORT');
  const [manualTitleSeed, setManualTitleSeed] = useState<string | null>(null);
  const [selectedCatalogBook, setSelectedCatalogBook] = useState<BookDto | null>(
    null
  );
  const [wrappedRefreshKey, setWrappedRefreshKey] = useState(0);
  const [notificationToast, setNotificationToast] = useState<string | null>(
    null
  );
  const [guestId, setGuestId] = useState<string>(() =>
    getOrCreateAnonymousUserId()
  );

  // Detectar si el visitante entró mediante un enlace público /share/{shareToken}
  const sharedTokenFromUrl = useMemo(() => {
    const path = window.location.pathname;
    if (path.startsWith('/share/')) {
      return path.replace('/share/', '').trim();
    }
    return undefined;
  }, []);

  // Bootstrap de sesión anónima firmada (JWT HS256) al iniciar fuera de vista compartida
  useEffect(() => {
    if (sharedTokenFromUrl) return;
    let active = true;
    ensureGuestSession().then((session) => {
      if (active && session?.userId) {
        setGuestId(session.userId);
      }
    });
    return () => {
      active = false;
    };
  }, [sharedTokenFromUrl]);

  useEffect(() => {
    if (!notificationToast) return;
    const timer = setTimeout(() => setNotificationToast(null), 2600);
    return () => clearTimeout(timer);
  }, [notificationToast]);

  const yearOptions = useMemo(() => {
    const baseYears = Array.from({ length: 6 }, (_, i) => currentYear - i);
    if (!baseYears.includes(selectedYear)) {
      return [...baseYears, selectedYear].sort((a, b) => b - a);
    }
    return baseYears;
  }, [currentYear, selectedYear]);

  if (sharedTokenFromUrl) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center bg-slate-950 p-4 text-slate-100">
        <StoryDeck year={selectedYear} shareToken={sharedTokenFromUrl} />
      </main>
    );
  }

  return (
    <div className="flex min-h-dvh w-full justify-center bg-[#2c332d]">
      {/* Mobile App Shell vertical (404px-430px) */}
      <div className="relative flex min-h-dvh w-full max-w-[430px] flex-col bg-[#eae2d5] shadow-[0_0_40px_rgba(0,0,0,0.45)]">
        <MobileHeader
          title={TAB_TITLES[activeTab]}
          onSearchClick={() => setActiveTab('CATALOG')}
          onNotificationsClick={() =>
            setNotificationToast('No tenés notificaciones nuevas todavía.')
          }
        />

        {notificationToast && (
          <div
            role="status"
            className="mx-3 mt-2 rounded-[6px] bg-[#20332f] px-3 py-2 text-center text-xs text-[#f4f2e9] shadow"
          >
            {notificationToast}
          </div>
        )}

        <main className="flex-1 overflow-y-auto">
          {activeTab === 'HOME' && <HomeFeed />}

          {activeTab === 'WRAPPED' && (
            <WrappedTab
              selectedYear={selectedYear}
              yearOptions={yearOptions}
              onChangeYear={setSelectedYear}
              wrappedMode={wrappedMode}
              onChangeMode={setWrappedMode}
              wrappedRefreshKey={wrappedRefreshKey}
              onOpenManualForm={() => setManualTitleSeed('')}
            />
          )}

          {activeTab === 'CATALOG' && (
            <CatalogTab
              onSelectBook={(book) => {
                setSelectedCatalogBook(book);
                setManualTitleSeed(null);
              }}
              onCreateNewBook={(seed) => {
                setSelectedCatalogBook(null);
                setManualTitleSeed(seed);
              }}
            />
          )}

          {activeTab === 'PROFILE' && (
            <ProfileTab
              guestId={guestId}
              selectedYear={selectedYear}
              onGoToWrapped={() => {
                setActiveTab('WRAPPED');
                setWrappedMode('IMPORT');
              }}
              onGoToCatalog={() => setActiveTab('CATALOG')}
            />
          )}
        </main>

        <MobileFooter activeTab={activeTab} onSelectTab={setActiveTab} />

        {/* Modal de Alta Manual / Marcar como leído */}
        {(manualTitleSeed !== null || selectedCatalogBook !== null) && (
          <ManualBookForm
            initialTitle={manualTitleSeed ?? ''}
            initialBook={selectedCatalogBook}
            defaultYear={selectedYear}
            onClose={() => {
              setManualTitleSeed(null);
              setSelectedCatalogBook(null);
            }}
            onCreated={(_book, markedAsRead, readYear) => {
              setManualTitleSeed(null);
              setSelectedCatalogBook(null);
              if (markedAsRead) {
                if (readYear) {
                  setSelectedYear(readYear);
                }
                setWrappedRefreshKey((prev) => prev + 1);
                setActiveTab('WRAPPED');
                setWrappedMode('DECK');
              }
            }}
          />
        )}
      </div>
    </div>
  );
};

export default App;
