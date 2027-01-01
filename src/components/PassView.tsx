import {COPY, WHATSAPP_NUMBER, WHATSAPP_URL} from '../lib/i18n';
import type {Language, PassData} from '../types';
import {BrandHeader} from './BrandHeader';

interface PassViewProps {
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  pass: PassData;
  onRegisterAnother: () => void;
}

export function PassView({
  language,
  onChangeLanguage,
  pass,
  onRegisterAnother,
}: PassViewProps) {
  const t = COPY[language];

  return (
    <div className="flex h-dvh flex-col overflow-y-auto bg-[#3A0F05] text-white">
      <div aria-hidden="true" className="h-1 w-full shrink-0 bg-[#F4511E]" />

      <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-between px-5 pb-3">
        <BrandHeader
          language={language}
          onChangeLanguage={onChangeLanguage}
          variant="dark"
        />

        <main className="my-auto py-2">
          <div className="space-y-5">
            <div className="space-y-1.5">
              <p className="text-sm font-semibold text-white/75">
                {t.passLabel}
              </p>
              <h1 className="text-[30px] leading-[1.1] font-extrabold text-white [text-wrap:balance] sm:text-[34px]">
                {pass.name}
              </h1>
            </div>

            <div className="rounded-[20px] bg-white/10 px-6 py-7 text-center">
              <div className="text-[44px] leading-none font-extrabold text-white tabular-nums">
                {pass.code}
              </div>
              <p className="mt-3 text-xs text-white/80 sm:text-sm">
                {t.subtitle}
              </p>
            </div>

            <p className="text-[15px] leading-snug text-white">
              {t.passScreenshot}
            </p>

            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-[50px] w-full items-center justify-center rounded-[14px] bg-[#C8400F] px-4 text-[16px] font-semibold text-white transition-opacity hover:opacity-95"
            >
              {t.passWhatsApp}
            </a>

            <div className="space-y-0.5 text-center">
              <p className="text-xs text-white/85">{t.passSaveNumber}</p>
              <p className="text-sm font-semibold text-white tabular-nums">
                {WHATSAPP_NUMBER}
              </p>
            </div>
          </div>
        </main>

        <footer className="shrink-0 pt-2 text-center space-y-0.5">
          <p className="text-[11px] font-semibold leading-snug text-white/90">
            {t.hostLine}
          </p>
          <p className="text-[11px] leading-snug text-white/70">
            {t.venueLine}
          </p>
          <button
            type="button"
            onClick={onRegisterAnother}
            className="inline-flex items-center justify-center py-1 px-2 text-xs font-medium text-white/85 underline-offset-4 hover:text-white hover:underline"
          >
            {t.registerAnother}
          </button>
        </footer>
      </div>
    </div>
  );
}
