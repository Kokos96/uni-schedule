import React from 'react';
import { useSeasonalTheme } from '../../hooks/useSeasonalTheme';
import { cn } from '../../utils/cn';
import { ChristmasGarland } from '../seasonal/ChristmasGarland';
import { SnowCap, type SnowCapVariant } from '../seasonal/SnowCap';
import { CornerBrackets } from './EditorialOrnaments';

export type GlassCardVariant = 'matte' | 'glass' | 'glass-strong' | 'amber-lit';

export interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: GlassCardVariant;
  brackets?: boolean;
  padding?: 'none' | 'sm' | 'md' | 'lg';
  interactive?: boolean;
  /** Optional seasonal snow accumulation along upper card edge (active only in Christmas mode) */
  snowCap?: SnowCapVariant;
  /** Horizontal alignment for single-island snow variants */
  snowPosition?: 'left' | 'right' | 'dual';
  /** Optional seasonal calendar jewel garland along upper edge (active only in Christmas mode) */
  festiveGarland?: boolean;
}

const VARIANT_CLASSES: Record<GlassCardVariant, string> = {
  matte: 'bg-surface border border-line',
  glass: 'glass-panel',
  'glass-strong': 'glass-strong',
  'amber-lit': 'glass-amber-lit',
};

const PADDING_CLASSES: Record<NonNullable<GlassCardProps['padding']>, string> = {
  none: '',
  sm: 'p-3',
  md: 'p-4',
  lg: 'p-5',
};

export const GlassCard = React.forwardRef<HTMLDivElement, GlassCardProps>(
  (
    {
      variant = 'matte',
      brackets = false,
      padding = 'md',
      interactive = false,
      snowCap = 'island-sm',
      snowPosition = 'right',
      festiveGarland = false,
      className,
      children,
      ...rest
    },
    ref
  ) => {
    const { isChristmas } = useSeasonalTheme();
    const resolvedSnowCap = snowCap;
    const showSnowCap = isChristmas && resolvedSnowCap !== 'none';
    const showGarland = isChristmas && festiveGarland;

    return (
      <div
        ref={ref}
        className={cn(
          'rounded-2xl',
          VARIANT_CLASSES[variant],
          PADDING_CLASSES[padding],
          (brackets || showSnowCap || showGarland) && 'relative',
          interactive && 'transition-colors duration-150 hover:border-line-strong',
          className
        )}
        {...rest}
      >
        {!isChristmas && brackets && <CornerBrackets />}
        {children}
        {isChristmas && (showSnowCap || showGarland || brackets) && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-[inherit]" style={{ margin: 0 }}>
            {showGarland && <ChristmasGarland variant="calendar" />}
            {showSnowCap && <SnowCap variant={resolvedSnowCap} position={snowPosition} />}
            {brackets && <CornerBrackets />}
          </div>
        )}
      </div>
    );
  }
);

GlassCard.displayName = 'GlassCard';
