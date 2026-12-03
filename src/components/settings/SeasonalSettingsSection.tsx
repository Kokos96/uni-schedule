import React from 'react';
import {
  ArrowCounterClockwise,
  CloudSnow,
  Lightning,
  MagicWand,
  Palette,
  Snowflake,
  Sparkle,
} from '@phosphor-icons/react';
import { useSeasonalTheme } from '../../hooks/useSeasonalTheme';
import type {
  FestivePaletteMode,
  ResolvedUserSettings,
  SeasonalMode,
  SnowfallIntensity,
  UserSettings,
} from '../../types';
import { ChristmasGarland } from '../seasonal/ChristmasGarland';
import {
  ChristmasBrandLogo,
  ChristmasTreeAccent,
  GoldenRadialStarburst,

} from '../seasonal/ChristmasOrnaments';
import { MetaChip } from '../ui/Badge';
import { GlassCard } from '../ui/GlassCard';

const MODE_OPTIONS: Array<{ value: SeasonalMode; label: string }> = [
  { value: 'auto', label: 'Автоматично' },
  { value: 'christmas', label: 'Святкове оформлення' },
  { value: 'classic', label: 'Класичне оформлення' },
];

const PALETTE_OPTIONS: Array<{ value: FestivePaletteMode; label: string }> = [
  { value: 'dynamic', label: 'Динамічна' },
  { value: 'midnight', label: 'Магічна ніч' },
  { value: 'burgundy', label: 'Різдвяний вечір' },
];

const SNOW_OPTIONS: Array<{ value: SnowfallIntensity; label: string }> = [
  { value: 'off', label: 'Вимкнено' },
  { value: 'light', label: 'Легкий' },
  { value: 'medium', label: 'Середній' },
  { value: 'strong', label: 'Сильний' },
];

export interface SeasonalSettingsSectionProps {
  resolved: ResolvedUserSettings;
  onUpdate: (newSettings: Partial<UserSettings>) => void;
}

export const SeasonalSettingsSection: React.FC<SeasonalSettingsSectionProps> = ({
  resolved,
  onUpdate,
}) => {
  const seasonal = resolved.seasonal;
  const effective = useSeasonalTheme();

  const updateSeasonal = (patch: Partial<ResolvedUserSettings['seasonal']>) => {
    onUpdate({
      seasonal: {
        ...seasonal,
        ...patch,
      },
    });
  };

  const activeBadgeLabel = effective.isChristmas
    ? effective.ambienceTokens?.phaseLabelUk ?? 'Різдвяна тема активна'
    : 'Класичне оформлення';

  const paletteLabel =
    seasonal.palette === 'midnight'
      ? 'Магічна ніч'
      : seasonal.palette === 'burgundy'
        ? 'Різдвяний вечір'
        : `Динамічна (${effective.ambienceTokens?.phaseLabelUk ?? 'за часом доби'})`;

  return (
    <GlassCard
      variant="glass"
      padding="lg"
      snowCap="calendar-dual"
      data-testid="seasonal-settings-section"
      className={`space-y-5 ${effective.isChristmas ? 'pt-6 overflow-visible' : 'overflow-hidden'}`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.06em] text-ink-secondary">
          {effective.isChristmas ? (
            <ChristmasTreeAccent size={20} />
          ) : (
            <Snowflake weight="duotone" className="h-4 w-4 text-amber-fg" aria-hidden="true" />
          )}
          <span>Святкове оформлення</span>
        </div>

        <MetaChip variant={effective.isChristmas ? 'amber' : 'neutral'} mono>
          {activeBadgeLabel}
        </MetaChip>
      </div>

      {/* Live Festive Brand Preview matching Magic Christmas Night Settings reference */}
      <div
        aria-hidden="true"
        data-testid="seasonal-live-preview"
        className="relative overflow-hidden rounded-xl border border-line bg-surface-elevated/75 px-3.5 pb-3.5 pt-3"
      >
        {effective.isChristmas && (
          <ChristmasGarland
            variant="compact"
            className="absolute inset-x-0 top-0 h-[36px]"
          />
        )}
        <div className={`relative flex items-center gap-3 ${effective.isChristmas ? 'pt-6' : 'pt-1'}`}>
          {effective.isChristmas ? (
            <ChristmasBrandLogo size={46} showSnowCap />
          ) : (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-surface text-amber-fg">
              <Sparkle weight="duotone" className="h-4 w-4" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="font-serif text-base font-semibold leading-tight text-ink">
              Uni Schedule
            </p>
            <p className="text-[11px] font-medium text-amber-fg">
              {effective.isChristmas ? paletteLabel : 'Оригінальний класичний стиль'}
            </p>
            <p className="mt-0.5 text-[11px] leading-snug text-ink-secondary">
              {effective.isChristmas
                ? `Снігопад: ${
                    effective.snowfall === 'off'
                      ? 'вимкнено'
                      : effective.snowfall === 'light'
                        ? 'легкий'
                        : effective.snowfall === 'strong'
                          ? 'сильний'
                          : 'середній'
                  } · Гірлянди: ${effective.garlandsAnimated ? 'анімовані' : 'статичні'}`
                : 'Усі святкові ефекти вимкнено; збережені налаштування залишаються в пам’яті.'}
            </p>
          </div>
          {effective.isChristmas && (
            <GoldenRadialStarburst size={34} animated={effective.animationsEnabled} />
          )}
        </div>
      </div>



      {/* Appearance Mode */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-medium text-ink">
          <MagicWand weight="duotone" className="h-3.5 w-3.5 text-amber-fg" aria-hidden="true" />
          <span>Режим сезонного оформлення</span>
        </div>
        <div
          role="radiogroup"
          aria-label="Режим сезонного оформлення"
          className="grid grid-cols-1 gap-1.5 sm:grid-cols-3"
        >
          {MODE_OPTIONS.map((opt) => {
            const active = seasonal.mode === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => updateSeasonal({ mode: opt.value })}
                className={[
                  'min-h-[38px] rounded-xl border px-3 py-2 text-center text-xs font-medium transition-colors duration-150',
                  active
                    ? 'border-amber/60 bg-amber-soft text-ink shadow-sm'
                    : 'border-line bg-surface-elevated/55 text-ink-secondary hover:border-line-strong hover:text-ink',
                ].join(' ')}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
        <p className="text-[11px] leading-relaxed text-ink-secondary">
          У режимі «Автоматично» святкова тема активується з 1 грудня по 14 січня за локальною датою пристрою, а 15 січня автоматично повертає оригінальний класичний дизайн.
        </p>
      </div>

      {/* Dedicated One-Tap Quick Classic Restoration when Christmas is active */}
      {effective.isChristmas && (
        <button
          type="button"
          data-testid="restore-classic-design-btn"
          onClick={() => updateSeasonal({ mode: 'classic' })}
          className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-line-strong bg-surface-elevated/80 px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:border-amber/50 hover:bg-surface-elevated active:scale-[0.985]"
        >
          <ArrowCounterClockwise className="h-3.5 w-3.5 text-amber-fg shrink-0" weight="bold" aria-hidden="true" />
          <span>Повернути класичний дизайн</span>
        </button>
      )}

      {/* Christmas-specific controls (visually muted when Classic is active, saved values always preserved) */}
      <div className={effective.isChristmas ? 'space-y-5' : 'space-y-5 opacity-60'}>
        {/* Festive Palette Selector */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-medium text-ink">
            <Palette weight="duotone" className="h-3.5 w-3.5 text-amber-fg" aria-hidden="true" />
            <span>Святкова палітра</span>
          </div>
          <div
            role="radiogroup"
            aria-label="Святкова палітра"
            className="grid grid-cols-1 gap-1.5 sm:grid-cols-3"
          >
            {PALETTE_OPTIONS.map((opt) => {
              const active = seasonal.palette === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => updateSeasonal({ palette: opt.value })}
                  className={[
                    'min-h-[36px] rounded-xl border px-3 py-1.5 text-center text-xs font-medium transition-colors duration-150',
                    active
                      ? 'border-amber/60 bg-amber-soft text-ink shadow-sm'
                      : 'border-line bg-surface-elevated/55 text-ink-secondary hover:border-line-strong hover:text-ink',
                  ].join(' ')}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          <p className="text-[11px] leading-relaxed text-ink-secondary">
            «Динамічна» плавно змінює атмосферу протягом доби: від Магічної ночі й зимового дня до сливових сутінків і Різдвяного вечора (Бургунді).
          </p>
        </div>

        {/* Snowfall Intensity */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-medium text-ink">
            <CloudSnow weight="duotone" className="h-3.5 w-3.5 text-amber-fg" aria-hidden="true" />
            <span>Інтенсивність снігопаду</span>
          </div>
          <div
            role="radiogroup"
            aria-label="Інтенсивність снігопаду"
            className="grid grid-cols-2 gap-1.5 sm:grid-cols-4"
          >
            {SNOW_OPTIONS.map((opt) => {
              const active = seasonal.snowfall === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => updateSeasonal({ snowfall: opt.value })}
                  className={[
                    'min-h-[36px] rounded-xl border px-2.5 py-1.5 text-center text-xs font-medium transition-colors duration-150',
                    active
                      ? 'border-amber/60 bg-amber-soft text-ink shadow-sm'
                      : 'border-line bg-surface-elevated/55 text-ink-secondary hover:border-line-strong hover:text-ink',
                  ].join(' ')}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          <p className="text-[11px] leading-relaxed text-ink-secondary">
            «Середній» — рекомендований баланс атмосфери та заряду батареї. «Сильний» створює насичену хуртовину; «Легкий» економить заряд.
          </p>
        </div>

        {/* Animated Garlands Toggle */}
        <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface-elevated/55 px-3.5 py-3">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
              <Lightning weight="duotone" className="h-3.5 w-3.5 text-amber-fg shrink-0" aria-hidden="true" />
              <span>Анімовані гірлянди</span>
            </span>
            <span className="mt-0.5 block text-[11px] text-ink-secondary">
              М’яке асинхронне мерехтіння вогників. Після вимкнення гірлянди залишаються статичними.
            </span>
          </div>
          <button
            type="button"
            role="switch" data-seasonal-switch="true"
            aria-checked={seasonal.animatedGarlands}
            aria-label="Анімовані гірлянди"
            onClick={() => updateSeasonal({ animatedGarlands: !seasonal.animatedGarlands })}
            className={[
              'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-150',
              seasonal.animatedGarlands
                ? 'border-amber/60 bg-amber'
                : 'border-line-strong bg-surface',
            ].join(' ')}
          >
            <span
              aria-hidden="true"
              className={[
                'inline-block h-4 w-4 rounded-full bg-surface-elevated shadow-sm transition-transform duration-150',
                seasonal.animatedGarlands ? 'translate-x-5 bg-surface' : 'translate-x-1',
              ].join(' ')}
            />
          </button>
        </div>

        {/* Global Festive Animations Toggle */}
        <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface-elevated/55 px-3.5 py-3">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
              <Sparkle weight="duotone" className="h-3.5 w-3.5 text-amber-fg shrink-0" aria-hidden="true" />
              <span>Інші святкові анімації</span>
            </span>
            <span className="mt-0.5 block text-[11px] text-ink-secondary">
              Керує рухом сцени Санти та інших декоративних прикрас. Снігопад і гірлянди мають окремі налаштування.
              {effective.isReducedMotionForced
                ? ' Системний режим зменшення руху (Reduced Motion) зараз обмежує анімації.'
                : ''}
            </span>
          </div>
          <button
            type="button"
            role="switch" data-seasonal-switch="true"
            aria-checked={seasonal.festiveAnimations}
            aria-label="Інші святкові анімації"
            onClick={() => updateSeasonal({ festiveAnimations: !seasonal.festiveAnimations })}
            className={[
              'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-150',
              seasonal.festiveAnimations
                ? 'border-amber/60 bg-amber'
                : 'border-line-strong bg-surface',
            ].join(' ')}
          >
            <span
              aria-hidden="true"
              className={[
                'inline-block h-4 w-4 rounded-full bg-surface-elevated shadow-sm transition-transform duration-150',
                seasonal.festiveAnimations ? 'translate-x-5 bg-surface' : 'translate-x-1',
              ].join(' ')}
            />
          </button>
        </div>
      </div>
    </GlassCard>
  );
};
