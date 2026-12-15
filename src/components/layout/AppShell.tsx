import React, { Suspense, lazy, useLayoutEffect, useRef } from 'react';
import { useSeasonalTheme } from '../../hooks/useSeasonalTheme';
import { useAppReducedMotion } from '../../lib/motion';
import { Desktop, Moon, Sun, type Icon as PhosphorIcon } from '@phosphor-icons/react';
import type { ResolvedUserSettings, ThemeMode } from '../../types';
import { ChristmasGarland } from '../seasonal/ChristmasGarland';
import { SidebarNav, type TabType } from './SidebarNav';
import type { LaunchPhase } from './AppSplash';

const SnowfallLayer = lazy(() =>
  import('../seasonal/SnowfallLayer').then((m) => ({ default: m.SnowfallLayer }))
);

export interface AppShellProps {
  currentTab: TabType;
  onTabChange: (tab: TabType) => void;
  settings: ResolvedUserSettings;
  onCycleTheme: () => void;
  deadlinesBadgeCount?: number;
  liveLessonName?: string;
  liveStatusLabel?: string;
  pageTitle?: string;
  headerActions?: React.ReactNode;
  banner?: React.ReactNode;
  hasBanner?: boolean;
  bottomNav?: React.ReactNode;
  launchRevealed?: boolean;
  launchPhase?: LaunchPhase;
  isDarkTheme?: boolean;
  children: React.ReactNode;
}

const DEFAULT_TAB_TITLES: Record<TabType, string> = {
  schedule: 'Розклад занять',
  deadlines: 'Дедлайни та нотатки',
  stats: 'Відвідуваність',
  directory: 'Довідник',
  settings: 'Опції профілю',
};

const THEME_META: Record<ThemeMode, { label: string; Icon: PhosphorIcon }> = {
  dark: { label: 'Темна', Icon: Moon },
  light: { label: 'Світла', Icon: Sun },
  system: { label: 'Системна', Icon: Desktop },
};

export const AppShell: React.FC<AppShellProps> = ({
  currentTab,
  onTabChange,
  settings,
  onCycleTheme,
  deadlinesBadgeCount,
  liveLessonName,
  liveStatusLabel,
  pageTitle,
  headerActions,
  banner,
  hasBanner = false,
  bottomNav,
  launchRevealed = true,
  launchPhase = 'done',
  isDarkTheme = true,
  children,
}) => {
  const shellRef = useRef<HTMLDivElement>(null);
  const startupBlocking = launchPhase !== 'done';
  useLayoutEffect(() => {
    const shell = shellRef.current;
    if (!shell || !startupBlocking) return;
    // aria-hidden alone does not remove keyboard focus targets in the sidebar or dock.
    shell.setAttribute('inert', '');
    const focused = document.activeElement;
    if (focused instanceof HTMLElement && shell.contains(focused)) focused.blur();
    return () => shell.removeAttribute('inert');
  }, [startupBlocking]);
  const reducedMotion = useAppReducedMotion();
  const { isChristmas, snowfall } = useSeasonalTheme();
  const resolvedTitle = pageTitle ?? DEFAULT_TAB_TITLES[currentTab];
  const themeMeta = THEME_META[settings.theme];
  const ThemeIcon = themeMeta.Icon;
  // Classic Hybrid #25 uses the bottom-up dome clip-path; Christmas uses the center-origin circular aperture on AppSplash.
  const isWaveActive =
    !reducedMotion &&
    !isChristmas &&
    (launchPhase === 'sunrise' ||
      launchPhase === 'date' ||
      launchPhase === 'calendar' ||
      launchPhase === 'reveal');

  return (
    <div ref={shellRef} data-app-canvas="true" aria-hidden={startupBlocking || undefined} className="min-h-screen min-h-[100dvh] bg-canvas text-ink selection:bg-amber/25 selection:text-ink">
      {/* Skip-to-content accessibility link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:inline-flex focus:items-center focus:rounded-xl focus:border focus:border-amber/60 focus:bg-surface-elevated focus:px-3.5 focus:py-2 focus:text-xs focus:font-semibold focus:text-ink focus:shadow-glass"
      >
        Перейти до вмісту
      </a>

      {/* Desktop Left Sidebar (lg+) */}
      <SidebarNav
        currentTab={currentTab}
        onTabChange={onTabChange}
        settings={settings}
        onCycleTheme={onCycleTheme}
        deadlinesBadgeCount={deadlinesBadgeCount}
        liveLessonName={liveLessonName}
        liveStatusLabel={liveStatusLabel}
      />

      {/* Main Content Area — driven directly by AppSplash's single 60 FPS rAF timeline via
          `data-app-reveal-layer` during Hybrid #25 reveal (zero React re-renders per frame). */}
      <div
        data-app-reveal-layer="true"
        style={isWaveActive ? { clipPath: 'ellipse(125% 0% at 50% 100%)', willChange: 'clip-path' } : undefined}
        className={`relative lg:pl-64 xl:pl-[272px] min-h-screen min-h-[100dvh] flex flex-col bg-canvas ${
          isWaveActive ? 'z-[105]' : ''
        }`}
      >
        {banner}

        <main
          id="main-content"
          aria-hidden={!launchRevealed || undefined}
          tabIndex={-1}
          className={`relative flex-1 w-full max-w-7xl mx-auto px-3 xs:px-4 lg:px-8 ${
            hasBanner
              ? 'pt-3'
              : isChristmas
                ? 'pt-[max(2.75rem,calc(env(safe-area-inset-top)+2.25rem))]'
                : 'pt-[max(1rem,calc(env(safe-area-inset-top)+0.5rem))]'
          } lg:pt-6 pb-[calc(5.75rem+env(safe-area-inset-bottom))] lg:pb-10 focus:outline-none ${
            launchRevealed ? '' : 'pointer-events-none'
          }`}
        >
          {/* Reference-accurate asymmetric right-side hanging jewel garland with purple baubles (non-fixed, scrolls cleanly with heading) */}
          {isChristmas && (
            <ChristmasGarland
              variant="header"
              className="pointer-events-none absolute top-[max(1.25rem,calc(env(safe-area-inset-top)+0.75rem))] right-12 xs:right-14 z-10 w-[44%] min-w-[144px] max-w-[196px] h-[64px] lg:relative lg:top-auto lg:right-auto lg:ml-auto lg:mb-2 lg:h-10 lg:w-36 lg:min-w-0"
            />
          )}

          <h1 className="sr-only">{resolvedTitle}</h1>

          {/* Quick theme toggle on mobile/tablet where sidebar is hidden */}
          <div className="lg:hidden absolute top-[max(0.875rem,calc(env(safe-area-inset-top)+0.375rem))] right-3 xs:right-4 z-20 flex items-center gap-2">
            {headerActions}
            <button
              type="button"
              onClick={onCycleTheme}
              aria-label={`Тема оформлення: ${themeMeta.label}. Натисніть, щоб змінити`}
              title={`Тема: ${themeMeta.label}`}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-surface/90 text-ink shadow-elevated backdrop-blur-md transition-colors duration-150 hover:border-line-strong hover:bg-surface-elevated active:scale-[0.97]"
            >
              <ThemeIcon className="h-4 w-4 text-amber-fg shrink-0" weight="duotone" aria-hidden="true" />
            </button>
          </div>

          {children}
        </main>
      </div>

      {/* Single controlled Canvas snowfall layer across the entire application */}
      {isChristmas && snowfall !== 'off' && (
        <Suspense fallback={null}>
          <SnowfallLayer intensity={snowfall} isDark={isDarkTheme} />
        </Suspense>
      )}

      {/* Mobile / Tablet Bottom Dock Slot */}
      {bottomNav}
    </div>
  );
};
