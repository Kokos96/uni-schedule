import React, { useState } from 'react';
import { ArrowSquareOut, Info, Scales, ShieldCheck } from '@phosphor-icons/react';
import { INSTALLED_APP_VERSION } from '../../data/releaseMeta';
import { GlassCard } from '../ui/GlassCard';
import { ModalDrawer } from '../ui/ModalDrawer';

type LegalDocKind = 'privacy' | 'terms' | 'licenses' | null;

export const AboutLegalSection: React.FC = () => {
  const [openDoc, setOpenDoc] = useState<LegalDocKind>(null);

  return (
    <GlassCard variant="matte" padding="lg" className="space-y-3" data-testid="about-legal-section">
      <div className="flex items-center gap-2">
        <Info weight="duotone" className="h-4 w-4 shrink-0 text-amber-fg" aria-hidden="true" />
        <h3 className="font-serif text-sm font-semibold text-ink">Про застосунок</h3>
      </div>

      <div className="space-y-1.5 text-xs leading-relaxed text-ink-secondary">
        <p>
          <strong className="text-ink">Uni Schedule</strong> · Версія{' '}
          <span className="font-mono text-ink">v{INSTALLED_APP_VERSION}</span>
        </p>
        <p>
          <strong className="text-ink">Designed &amp; Engineered by K96 Labs</strong>
        </p>
        <p className="text-[11px]">
          © 2026 K96 Labs. All rights reserved. · Автор: Костянтин Чорний (Kokos96)
        </p>
        <p className="rounded-xl border border-line/80 bg-surface/60 p-2.5 text-[11px] leading-relaxed">
          Незалежний некомерційний студентський проєкт. Застосунок не є офіційним продуктом ЛНУ
          імені Івана Франка; офіційним джерелом розкладу є портал університету.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 pt-0.5">
        <button
          type="button"
          onClick={() => setOpenDoc('privacy')}
          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-line bg-surface-elevated px-3 py-1.5 text-[11px] font-semibold text-ink hover:border-amber/45"
        >
          <ShieldCheck weight="regular" className="h-3.5 w-3.5 text-amber-fg" aria-hidden="true" />
          <span>Конфіденційність</span>
        </button>
        <button
          type="button"
          onClick={() => setOpenDoc('terms')}
          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-line bg-surface-elevated px-3 py-1.5 text-[11px] font-semibold text-ink hover:border-amber/45"
        >
          <Scales weight="regular" className="h-3.5 w-3.5 text-amber-fg" aria-hidden="true" />
          <span>Умови користування</span>
        </button>
        <button
          type="button"
          onClick={() => setOpenDoc('licenses')}
          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-line bg-surface-elevated px-3 py-1.5 text-[11px] font-semibold text-ink hover:border-amber/45"
        >
          <span>Ліцензії (3P)</span>
        </button>
        <a
          href="https://github.com/Kokos96/uni-schedule/issues"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-line bg-surface-elevated px-3 py-1.5 text-[11px] font-semibold text-ink-secondary hover:border-amber/45 hover:text-ink"
        >
          <span>Повідомити про проблему</span>
          <ArrowSquareOut weight="regular" className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </div>

      <ModalDrawer
        open={openDoc === 'privacy'}
        onClose={() => setOpenDoc(null)}
        title="Політика конфіденційності (коротко)"
        description="Повний текст: PRIVACY.md у репозиторії проєкту"
      >
        <div className="space-y-3 text-xs leading-relaxed text-ink-secondary">
          <p>
            <strong className="text-ink">Локально на пристрої:</strong> нотатки до пар, дедлайни,
            кеш розкладу та налаштування інтерфейсу зберігаються виключно у{' '}
            <code className="font-mono">localStorage</code> вашого браузера.
          </p>
          <p>
            <strong className="text-ink">Синхронізація із сервером (Cloudflare D1):</strong>{' '}
            псевдонімізований ідентифікатор акаунта (UUID), SHA-256 хеш токена пристрою, обраний
            факультет/група/підгрупа, відмітки відвідуваності, відмітки сесії та (за вашою згодою)
            Web Push-підписка. Ім’я, email, телефон чи номер студентського не збираються.
          </p>
          <p>
            <strong className="text-ink">Сторонні сервіси:</strong> інтерфейс розміщено на Vercel,
            API та БД — на Cloudflare Workers/D1, шрифти завантажуються через Google Fonts.
          </p>
          <p>
            <strong className="text-ink">Видалення та копії:</strong> ви можете експортувати Backup
            JSON, очистити дані лише на цьому пристрої або видалити синхронізовані дані акаунта в
            розділі «Резервна копія».
          </p>
        </div>
      </ModalDrawer>

      <ModalDrawer
        open={openDoc === 'terms'}
        onClose={() => setOpenDoc(null)}
        title="Умови користування (коротко)"
        description="Повний текст: TERMS.md у репозиторії проєкту"
      >
        <div className="space-y-3 text-xs leading-relaxed text-ink-secondary">
          <p>
            Uni Schedule — безкоштовний некомерційний студентський інструмент, що надається «як є»
            (as is) без офіційної афіліації з ЛНУ імені Івана Франка.
          </p>
          <p>
            Університет може змінювати розклад, аудиторії чи дати іспитів у будь-який момент —
            завжди звіряйте критичні дати сесії з офіційними джерелами факультету.
          </p>
          <p>
            Усі права на власний код та інтерфейс Uni Schedule належать автору (Copyright © 2026
            Костянтин Чорний (K96 Labs). All rights reserved.). K96 Labs — персональний авторський
            бренд незалежного розробника, а не зареєстрована юридична особа. Заборонено зловживання
            API, автоматизований скрапінг або комерційне перевикористання без дозволу автора.
          </p>
        </div>
      </ModalDrawer>

      <ModalDrawer
        open={openDoc === 'licenses'}
        onClose={() => setOpenDoc(null)}
        title="Ліцензії сторонніх компонентів"
        description="Повний перелік: THIRD_PARTY_NOTICES.md"
      >
        <div className="space-y-2.5 text-xs leading-relaxed text-ink-secondary">
          <p>
            <strong className="text-ink">Runtime-бібліотеки (MIT):</strong> React, React DOM, Framer
            Motion, Phosphor Icons React, clsx, tailwind-merge.
          </p>
          <p>
            <strong className="text-ink">Шрифти (SIL Open Font License 1.1):</strong> Inter,
            Literata, JetBrains Mono (Google Fonts).
          </p>
          <p>
            <strong className="text-ink">Власний код Uni Schedule:</strong> Proprietary / All Rights
            Reserved (Copyright © 2026 Костянтин Чорний (K96 Labs). All rights reserved.).
          </p>
        </div>
      </ModalDrawer>
    </GlassCard>
  );
};
