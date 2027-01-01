import logoUrl from '../assets/images/ile-festival-logo.png';
import type {Language} from '../types';
import {COPY} from '../lib/i18n';

interface BrandHeaderProps {
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  variant?: 'light' | 'dark';
}

export function BrandHeader({
  language,
  onChangeLanguage,
  variant = 'light',
}: BrandHeaderProps) {
  const isDark = variant === 'dark';

  return (
    <header className="flex shrink-0 items-center justify-between gap-4 py-3">
      <div className="flex items-center shrink-0">
        <img
          src={logoUrl}
          alt={COPY[language].brandAlt}
          className="h-10 w-auto object-contain sm:h-11"
        />
      </div>

      <div
        role="group"
        aria-label="Language"
        className={`inline-flex items-center rounded-[14px] p-1 shrink-0 ${
          isDark ? 'bg-white/10' : 'bg-white'
        }`}
      >
        <button
          type="button"
          onClick={() => onChangeLanguage('en')}
          aria-pressed={language === 'en'}
          className={`min-h-[32px] min-w-[40px] rounded-[10px] px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            language === 'en'
              ? isDark
                ? 'bg-white text-[#3A0F05]'
                : 'bg-[#3A0F05] text-white'
              : isDark
                ? 'text-white/80 hover:text-white'
                : 'text-[#7A5A50] hover:text-[#3A0F05]'
          }`}
        >
          EN
        </button>
        <button
          type="button"
          onClick={() => onChangeLanguage('fr')}
          aria-pressed={language === 'fr'}
          className={`min-h-[32px] min-w-[40px] rounded-[10px] px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            language === 'fr'
              ? isDark
                ? 'bg-white text-[#3A0F05]'
                : 'bg-[#3A0F05] text-white'
              : isDark
                ? 'text-white/80 hover:text-white'
                : 'text-[#7A5A50] hover:text-[#3A0F05]'
          }`}
        >
          FR
        </button>
      </div>
    </header>
  );
}
