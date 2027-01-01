import {useEffect, useRef, useState} from 'react';
import type {FormEvent} from 'react';
import {FirebaseError} from 'firebase/app';
import {doc, serverTimestamp, writeBatch} from 'firebase/firestore';
import {ChevronLeft} from 'lucide-react';
import {OperationType, db, handleFirestoreError} from '../lib/firebase';
import {COPY} from '../lib/i18n';
import {isValidEmailClient, normalizePhoneClient} from '../lib/validation';
import {AGE_RANGES} from '../types';
import type {AgeRange, Gender, Language, PassData} from '../types';
import {BrandHeader} from './BrandHeader';

interface RegistrationFormProps {
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  onSuccess: (pass: PassData) => void;
  onOpenStaff: () => void;
}

const TOTAL_STEPS = 5;

function formatAgeLabel(range: AgeRange): string {
  return range.replace('-', '–');
}

export function RegistrationForm({
  language,
  onChangeLanguage,
  onSuccess,
  onOpenStaff,
}: RegistrationFormProps) {
  const t = COPY[language];

  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [ageRange, setAgeRange] = useState<AgeRange | ''>('');
  const [gender, setGender] = useState<Gender | ''>('');
  const [phone, setPhone] = useState('+237');
  const [email, setEmail] = useState('');
  const [entryConsent, setEntryConsent] = useState(false);
  const [marketingConsent, setMarketingConsent] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const autoAdvanceRef = useRef<number | null>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const phoneInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (autoAdvanceRef.current !== null) {
        window.clearTimeout(autoAdvanceRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => {
      if (step === 0) {
        nameInputRef.current?.focus({preventScroll: true});
      } else if (step === 3) {
        phoneInputRef.current?.focus({preventScroll: true});
      }
    }, 260);
    return () => window.clearTimeout(id);
  }, [step]);

  function scheduleAdvance(targetStep: number) {
    if (autoAdvanceRef.current !== null) {
      window.clearTimeout(autoAdvanceRef.current);
    }
    autoAdvanceRef.current = window.setTimeout(() => {
      setStep(targetStep);
      autoAdvanceRef.current = null;
    }, 180);
  }

  function goBack() {
    if (autoAdvanceRef.current !== null) {
      window.clearTimeout(autoAdvanceRef.current);
      autoAdvanceRef.current = null;
    }
    setErrorMessage('');
    setStep((prev) => Math.max(0, prev - 1));
  }

  function handleNameNext() {
    const trimmed = name.trim().replace(/\s+/g, ' ');
    if (trimmed.length < 2) {
      setErrorMessage(t.errName);
      return;
    }
    setErrorMessage('');
    setStep(1);
  }

  function handleSelectAge(value: AgeRange) {
    setAgeRange(value);
    setErrorMessage('');
    scheduleAdvance(2);
  }

  function handleSelectGender(value: Gender) {
    setGender(value);
    setErrorMessage('');
    scheduleAdvance(3);
  }

  function handleContactNext() {
    const normalizedPhone = normalizePhoneClient(phone);
    if (!normalizedPhone) {
      setErrorMessage(t.errPhone);
      return;
    }
    if (!isValidEmailClient(email)) {
      setErrorMessage(t.errEmail);
      return;
    }
    setErrorMessage('');
    setStep(4);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage('');

    if (step === 0) {
      handleNameNext();
      return;
    }
    if (step === 1) {
      if (!ageRange) {
        setErrorMessage(t.errAge);
        return;
      }
      setStep(2);
      return;
    }
    if (step === 2) {
      if (!gender) {
        setErrorMessage(t.errGender);
        return;
      }
      setStep(3);
      return;
    }
    if (step === 3) {
      handleContactNext();
      return;
    }

    const trimmedName = name.trim().replace(/\s+/g, ' ');
    const normalizedPhone = normalizePhoneClient(phone);

    if (trimmedName.length < 2) {
      setStep(0);
      setErrorMessage(t.errName);
      return;
    }
    if (!ageRange) {
      setStep(1);
      setErrorMessage(t.errAge);
      return;
    }
    if (gender !== 'Male' && gender !== 'Female') {
      setStep(2);
      setErrorMessage(t.errGender);
      return;
    }
    if (!normalizedPhone || !isValidEmailClient(email)) {
      setStep(3);
      setErrorMessage(!normalizedPhone ? t.errPhone : t.errEmail);
      return;
    }
    if (!entryConsent) {
      setErrorMessage(t.errConsent);
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/prepare-registration', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          name: trimmedName,
          age: ageRange,
          gender,
          phone: normalizedPhone,
          email: email.trim(),
          entryConsent,
          marketingConsent,
          language,
        }),
      });

      const prepared = (await response.json().catch(() => null)) as {
        code?: string;
        name?: string;
        age?: AgeRange;
        gender?: Gender;
        phone?: string;
        phoneKey?: string;
        email?: string;
        entryConsent?: boolean;
        marketingConsent?: boolean;
        language?: Language;
        message?: string;
      } | null;

      if (
        !response.ok ||
        !prepared?.code ||
        !prepared.phone ||
        !prepared.phoneKey ||
        !prepared.name ||
        !prepared.age ||
        !prepared.gender
      ) {
        setErrorMessage(prepared?.message || t.networkError);
        return;
      }

      const batch = writeBatch(db);
      const guestRef = doc(db, 'guests', prepared.code);
      const phoneIndexRef = doc(db, 'phoneIndex', prepared.phoneKey);

      batch.set(guestRef, {
        code: prepared.code,
        name: prepared.name,
        age: prepared.age,
        gender: prepared.gender,
        phone: prepared.phone,
        phoneKey: prepared.phoneKey,
        email: prepared.email || '',
        entryConsent: true,
        marketingConsent: Boolean(prepared.marketingConsent),
        language: prepared.language === 'fr' ? 'fr' : 'en',
        status: 'registered',
        createdAt: serverTimestamp(),
        enteredAt: null,
      });

      batch.set(phoneIndexRef, {
        code: prepared.code,
        phone: prepared.phone,
        createdAt: serverTimestamp(),
      });

      try {
        await batch.commit();
      } catch (err: unknown) {
        if (err instanceof FirebaseError && err.code === 'permission-denied') {
          setErrorMessage(t.duplicatePhoneError);
          return;
        }
        try {
          handleFirestoreError(err, OperationType.WRITE, `guests/${prepared.code}`);
        } catch {
          setErrorMessage(t.networkError);
          return;
        }
      }

      onSuccess({
        code: prepared.code,
        name: prepared.name,
      });
    } catch {
      setErrorMessage(t.networkError);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[#FFF7F2] text-[#3A0F05]">
      <div aria-hidden="true" className="h-1 w-full shrink-0 bg-[#F4511E]" />

      <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-between px-5 pb-4">
        <div className="shrink-0">
          <BrandHeader
            language={language}
            onChangeLanguage={onChangeLanguage}
            variant="light"
          />

          <div className="mt-1 flex items-center justify-between gap-4">
            <div className="flex min-h-[32px] items-center">
              {step > 0 ? (
                <button
                  type="button"
                  onClick={goBack}
                  className="-ml-2 inline-flex min-h-[32px] items-center gap-1 rounded-[10px] px-2 text-sm font-semibold text-[#7A5A50] transition-colors hover:text-[#3A0F05]"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span>{t.backBtn}</span>
                </button>
              ) : (
                <span className="text-xs font-medium text-[#7A5A50] tabular-nums">
                  {t.stepOf(step + 1, TOTAL_STEPS)}
                </span>
              )}
            </div>

            <div
              aria-label={t.stepOf(step + 1, TOTAL_STEPS)}
              className="flex flex-1 items-center gap-1.5 max-w-[160px]"
            >
              {Array.from({length: TOTAL_STEPS}, (_, idx) => (
                <span
                  key={idx}
                  className={`h-1 flex-1 rounded-full transition-colors ${
                    idx <= step ? 'bg-[#C8400F]' : 'bg-[#EEDDD4]'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        <main className="my-auto w-full py-4">
          <form onSubmit={handleSubmit} noValidate>
            <div className="overflow-hidden">
              <div
                className="flex transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
                style={{transform: `translateX(-${step * 100}%)`}}
              >
                {/* Step 1: Name */}
                <section
                  aria-hidden={step !== 0}
                  className="w-full shrink-0 px-0.5 py-1 space-y-6"
                >
                  <h1 className="text-[32px] leading-[1.1] font-extrabold text-[#3A0F05] [text-wrap:balance]">
                    {t.qNameTitle}
                  </h1>

                  <div className="space-y-2">
                    <label
                      htmlFor="full-name"
                      className="block text-sm font-semibold text-[#3A0F05]"
                    >
                      {t.fullNameLabel}
                    </label>
                    <input
                      ref={nameInputRef}
                      id="full-name"
                      name="name"
                      type="text"
                      autoComplete="name"
                      tabIndex={step === 0 ? 0 : -1}
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (errorMessage) {
                          setErrorMessage('');
                        }
                      }}
                      placeholder={t.fullNamePlaceholder}
                      className="h-[56px] w-full rounded-[14px] border-0 bg-white px-4 text-[16px] text-[#3A0F05] placeholder:text-[#7A5A50]/60 transition-colors"
                    />
                  </div>

                  {step === 0 && errorMessage && (
                    <div
                      role="alert"
                      className="rounded-[14px] bg-[#B3261E]/10 px-4 py-3 text-sm font-medium text-[#B3261E]"
                    >
                      {errorMessage}
                    </div>
                  )}

                  <button
                    type="button"
                    tabIndex={step === 0 ? 0 : -1}
                    onClick={handleNameNext}
                    className="h-[54px] w-full rounded-[14px] bg-[#C8400F] text-[17px] font-semibold text-white transition-opacity hover:opacity-95"
                  >
                    {t.continueBtn}
                  </button>
                </section>

                {/* Step 2: Age range */}
                <section
                  aria-hidden={step !== 1}
                  className="w-full shrink-0 px-0.5 py-1 space-y-6"
                >
                  <div className="space-y-2">
                    <h2 className="text-[32px] leading-[1.1] font-extrabold text-[#3A0F05] [text-wrap:balance]">
                      {t.qAgeTitle}
                    </h2>
                    <p className="text-[16px] leading-snug text-[#7A5A50]">
                      {t.qAgeSubtitle}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    {AGE_RANGES.map((range) => {
                      const selected = ageRange === range;
                      return (
                        <button
                          key={range}
                          type="button"
                          tabIndex={step === 1 ? 0 : -1}
                          onClick={() => handleSelectAge(range)}
                          aria-pressed={selected}
                          className={`h-[68px] w-full rounded-[16px] border-0 text-[20px] font-bold tabular-nums transition-colors ${
                            selected
                              ? 'bg-[#C8400F] text-white'
                              : 'bg-white text-[#3A0F05] hover:bg-[#F7EBE4]'
                          }`}
                        >
                          {formatAgeLabel(range)}
                        </button>
                      );
                    })}
                  </div>

                  {step === 1 && errorMessage && (
                    <div
                      role="alert"
                      className="rounded-[14px] bg-[#B3261E]/10 px-4 py-3 text-sm font-medium text-[#B3261E]"
                    >
                      {errorMessage}
                    </div>
                  )}

                  <button
                    type="button"
                    tabIndex={step === 1 ? 0 : -1}
                    onClick={() => {
                      if (!ageRange) {
                        setErrorMessage(t.errAge);
                        return;
                      }
                      setErrorMessage('');
                      setStep(2);
                    }}
                    className="h-[54px] w-full rounded-[14px] bg-[#C8400F] text-[17px] font-semibold text-white transition-opacity hover:opacity-95"
                  >
                    {t.continueBtn}
                  </button>
                </section>

                {/* Step 3: Gender */}
                <section
                  aria-hidden={step !== 2}
                  className="w-full shrink-0 px-0.5 py-1 space-y-6"
                >
                  <div className="space-y-2">
                    <h2 className="text-[32px] leading-[1.1] font-extrabold text-[#3A0F05] [text-wrap:balance]">
                      {t.qGenderTitle}
                    </h2>
                    <p className="text-[16px] leading-snug text-[#7A5A50]">
                      {t.subtitle}
                    </p>
                  </div>

                  <div className="space-y-3">
                    {(['Male', 'Female'] as const).map((option) => {
                      const selected = gender === option;
                      return (
                        <button
                          key={option}
                          type="button"
                          tabIndex={step === 2 ? 0 : -1}
                          onClick={() => handleSelectGender(option)}
                          aria-pressed={selected}
                          className={`h-[64px] w-full rounded-[16px] border-0 px-5 text-left text-[18px] font-bold transition-colors ${
                            selected
                              ? 'bg-[#C8400F] text-white'
                              : 'bg-white text-[#3A0F05] hover:bg-[#F7EBE4]'
                          }`}
                        >
                          {option === 'Male' ? t.male : t.female}
                        </button>
                      );
                    })}
                  </div>

                  {step === 2 && errorMessage && (
                    <div
                      role="alert"
                      className="rounded-[14px] bg-[#B3261E]/10 px-4 py-3 text-sm font-medium text-[#B3261E]"
                    >
                      {errorMessage}
                    </div>
                  )}

                  <button
                    type="button"
                    tabIndex={step === 2 ? 0 : -1}
                    onClick={() => {
                      if (!gender) {
                        setErrorMessage(t.errGender);
                        return;
                      }
                      setErrorMessage('');
                      setStep(3);
                    }}
                    className="h-[54px] w-full rounded-[14px] bg-[#C8400F] text-[17px] font-semibold text-white transition-opacity hover:opacity-95"
                  >
                    {t.continueBtn}
                  </button>
                </section>

                {/* Step 4: WhatsApp & optional Email */}
                <section
                  aria-hidden={step !== 3}
                  className="w-full shrink-0 px-0.5 py-1 space-y-5"
                >
                  <div className="space-y-2">
                    <h2 className="text-[32px] leading-[1.1] font-extrabold text-[#3A0F05] [text-wrap:balance]">
                      {t.qContactTitle}
                    </h2>
                    <p className="text-[16px] leading-snug text-[#7A5A50]">
                      {t.qContactSubtitle}
                    </p>
                  </div>

                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="phone"
                        className="block text-sm font-semibold text-[#3A0F05]"
                      >
                        {t.phoneLabel}
                      </label>
                      <input
                        ref={phoneInputRef}
                        id="phone"
                        name="phone"
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                        tabIndex={step === 3 ? 0 : -1}
                        value={phone}
                        onChange={(e) => {
                          setPhone(e.target.value);
                          if (errorMessage) {
                            setErrorMessage('');
                          }
                        }}
                        placeholder="+237 6XX XXX XXX"
                        className="h-[56px] w-full rounded-[14px] border-0 bg-white px-4 text-[16px] text-[#3A0F05] tabular-nums placeholder:text-[#7A5A50]/60 transition-colors"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <label
                          htmlFor="email"
                          className="block text-sm font-semibold text-[#3A0F05]"
                        >
                          {t.emailLabel}
                        </label>
                        <span className="text-xs text-[#7A5A50]">{t.optionalTag}</span>
                      </div>
                      <input
                        id="email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        tabIndex={step === 3 ? 0 : -1}
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (errorMessage) {
                            setErrorMessage('');
                          }
                        }}
                        placeholder={t.emailPlaceholder}
                        className="h-[56px] w-full rounded-[14px] border-0 bg-white px-4 text-[16px] text-[#3A0F05] placeholder:text-[#7A5A50]/60 transition-colors"
                      />
                    </div>
                  </div>

                  {step === 3 && errorMessage && (
                    <div
                      role="alert"
                      className="rounded-[14px] bg-[#B3261E]/10 px-4 py-3 text-sm font-medium text-[#B3261E]"
                    >
                      {errorMessage}
                    </div>
                  )}

                  <button
                    type="button"
                    tabIndex={step === 3 ? 0 : -1}
                    onClick={handleContactNext}
                    className="h-[54px] w-full rounded-[14px] bg-[#C8400F] text-[17px] font-semibold text-white transition-opacity hover:opacity-95"
                  >
                    {t.continueBtn}
                  </button>
                </section>

                {/* Step 5: Consent & Submit */}
                <section
                  aria-hidden={step !== 4}
                  className="w-full shrink-0 px-0.5 py-1 space-y-6"
                >
                  <div className="space-y-2">
                    <h2 className="text-[32px] leading-[1.1] font-extrabold text-[#3A0F05] [text-wrap:balance]">
                      {t.qConsentTitle}
                    </h2>
                    <p className="text-[16px] leading-snug text-[#7A5A50]">
                      {t.qConsentSubtitle}
                    </p>
                  </div>

                  <div className="space-y-3">
                    <label className="flex cursor-pointer items-start gap-3 rounded-[16px] bg-white p-4">
                      <input
                        type="checkbox"
                        tabIndex={step === 4 ? 0 : -1}
                        checked={entryConsent}
                        onChange={(e) => {
                          setEntryConsent(e.target.checked);
                          if (errorMessage) {
                            setErrorMessage('');
                          }
                        }}
                        className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-[#C8400F]"
                      />
                      <span className="text-sm leading-snug text-[#3A0F05]">
                        {t.entryConsent}
                      </span>
                    </label>

                    <label className="flex cursor-pointer items-start gap-3 rounded-[16px] bg-white p-4">
                      <input
                        type="checkbox"
                        tabIndex={step === 4 ? 0 : -1}
                        checked={marketingConsent}
                        onChange={(e) => setMarketingConsent(e.target.checked)}
                        className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-[#C8400F]"
                      />
                      <span className="text-sm leading-snug text-[#3A0F05]">
                        {t.marketingConsent}
                      </span>
                    </label>
                  </div>

                  <p className="text-xs leading-relaxed text-[#7A5A50]">
                    {t.privacyLine}
                  </p>

                  {step === 4 && errorMessage && (
                    <div
                      role="alert"
                      className="rounded-[14px] bg-[#B3261E]/10 px-4 py-3 text-sm font-medium text-[#B3261E]"
                    >
                      {errorMessage}
                    </div>
                  )}

                  <button
                    type="submit"
                    tabIndex={step === 4 ? 0 : -1}
                    disabled={isSubmitting}
                    className="h-[54px] w-full rounded-[14px] bg-[#C8400F] text-[17px] font-semibold text-white transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isSubmitting ? t.submitting : t.submit}
                  </button>
                </section>
              </div>
            </div>
          </form>
        </main>

        <footer className="shrink-0 pt-2 text-center space-y-0.5">
          <p className="text-[11px] font-semibold leading-snug text-[#3A0F05]/80">
            {t.hostLine}
          </p>
          <p className="text-[11px] leading-snug text-[#7A5A50]">
            {t.venueLine}
          </p>
          <a
            href="/staff"
            onClick={(e) => {
              e.preventDefault();
              onOpenStaff();
            }}
            className="inline-flex items-center justify-center py-1 px-2 text-xs font-semibold text-[#C8400F] underline-offset-4 hover:underline"
          >
            {t.staffLink}
          </a>
        </footer>
      </div>
    </div>
  );
}
