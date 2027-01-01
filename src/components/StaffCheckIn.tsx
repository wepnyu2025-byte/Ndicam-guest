import {useCallback, useEffect, useState} from 'react';
import type {FormEvent} from 'react';
import {onAuthStateChanged, signInWithPopup, signOut} from 'firebase/auth';
import type {User} from 'firebase/auth';
import {
  Timestamp,
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {CheckCircle2, XCircle} from 'lucide-react';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from '../lib/firebase';
import {COPY, formatGender} from '../lib/i18n';
import {normalizePhoneClient} from '../lib/validation';
import type {Gender, Language, StaffGuest, StaffSummary} from '../types';
import {BrandHeader} from './BrandHeader';

interface StaffCheckInProps {
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  onBackToRegistration: () => void;
}

type SearchResult =
  | {kind: 'idle'}
  | {kind: 'not_found'; query: string}
  | {kind: 'found'; guest: StaffGuest; justCheckedIn?: boolean};

function formatTimestamp(value: unknown): string {
  if (!value) {
    return '';
  }
  const date =
    value instanceof Timestamp
      ? value.toDate()
      : value instanceof Date
        ? value
        : null;
  if (!date) {
    return '';
  }
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Douala',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value || '00';
  return `${get('year')}-${get('month')}-${get('day')} ${get('hour')}:${get('minute')}`;
}

function mapGuestDoc(docId: string, data: Record<string, unknown>): StaffGuest {
  return {
    code: String(data.code || docId),
    name: String(data.name || ''),
    age: String(data.age || ''),
    gender: (data.gender === 'Female' ? 'Female' : 'Male') as Gender,
    phone: String(data.phone || ''),
    email: String(data.email || ''),
    marketingConsent: data.marketingConsent === true,
    language: data.language === 'fr' ? 'fr' : 'en',
    status: data.status === 'entered' ? 'entered' : 'registered',
    createdAt: formatTimestamp(data.createdAt),
    enteredAt: formatTimestamp(data.enteredAt),
  };
}

export function StaffCheckIn({
  language,
  onChangeLanguage,
  onBackToRegistration,
}: StaffCheckInProps) {
  const t = COPY[language];

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');

  const [summary, setSummary] = useState<StaffSummary>({registered: 0, entered: 0});
  const [searchText, setSearchText] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [result, setResult] = useState<SearchResult>({kind: 'idle'});
  const [isCheckingIn, setIsCheckingIn] = useState(false);
  const [isExporting, setIsExporting] = useState<'all' | 'marketing' | null>(null);

  const loadSummary = useCallback(async () => {
    try {
      const guestsCol = collection(db, 'guests');
      const [totalSnap, enteredSnap] = await Promise.all([
        getCountFromServer(guestsCol),
        getCountFromServer(query(guestsCol, where('status', '==', 'entered'))),
      ]);
      setSummary({
        registered: totalSnap.data().count,
        entered: enteredSnap.data().count,
      });
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.LIST, 'guests');
      } catch {
        // Leave existing counts visible on transient network failure
      }
    }
  }, []);

  const verifyWithServer = useCallback(
    async (firebaseUser: User) => {
      setIsVerifying(true);
      setAuthError('');
      try {
        const idToken = await firebaseUser.getIdToken();
        const res = await fetch('/api/staff/verify', {
          method: 'POST',
          headers: {Authorization: `Bearer ${idToken}`},
        });
        if (res.ok) {
          setIsAuthorized(true);
          void loadSummary();
        } else {
          setIsAuthorized(false);
        }
      } catch {
        setIsAuthorized(false);
        setAuthError(t.networkError);
      } finally {
        setIsVerifying(false);
      }
    },
    [loadSummary, t.networkError]
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (currentUser) {
        void verifyWithServer(currentUser);
      } else {
        setIsAuthorized(false);
        setIsVerifying(false);
        setResult({kind: 'idle'});
        setSearchText('');
      }
    });
    return unsubscribe;
  }, [verifyWithServer]);

  async function handleGoogleSignIn() {
    setAuthError('');
    setIsSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch {
      setAuthError(t.signInCancelled);
    } finally {
      setIsSigningIn(false);
    }
  }

  async function handleSignOut() {
    setAuthError('');
    try {
      await signOut(auth);
    } catch {
      // Clear local flags regardless
    }
    setIsAuthorized(false);
    setResult({kind: 'idle'});
    setSearchText('');
  }

  async function handleSearch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!isAuthorized) {
      return;
    }

    const trimmed = searchText.trim();
    if (!trimmed) {
      setSearchError(t.searchEmpty);
      return;
    }

    setSearchError('');
    setIsSearching(true);
    try {
      const upper = trimmed.toUpperCase().replace(/\s+/g, '');
      const codeCandidate = /^NDC-[A-Z0-9]{4}$/.test(upper)
        ? upper
        : /^[A-Z0-9]{4}$/.test(upper)
          ? `NDC-${upper}`
          : null;

      let matchedGuest: StaffGuest | null = null;

      if (codeCandidate) {
        const guestPath = `guests/${codeCandidate}`;
        try {
          const snap = await getDoc(doc(db, 'guests', codeCandidate));
          if (snap.exists()) {
            matchedGuest = mapGuestDoc(snap.id, snap.data() as Record<string, unknown>);
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, guestPath);
        }
      }

      if (!matchedGuest) {
        const normalizedPhone = normalizePhoneClient(trimmed);
        if (normalizedPhone) {
          const phoneKey = normalizedPhone.slice(1);
          const phonePath = `phoneIndex/${phoneKey}`;
          try {
            const indexSnap = await getDoc(doc(db, 'phoneIndex', phoneKey));
            if (indexSnap.exists()) {
              const linkedCode = String(indexSnap.data().code || '');
              if (linkedCode) {
                const guestSnap = await getDoc(doc(db, 'guests', linkedCode));
                if (guestSnap.exists()) {
                  matchedGuest = mapGuestDoc(
                    guestSnap.id,
                    guestSnap.data() as Record<string, unknown>
                  );
                }
              }
            }
          } catch (err) {
            handleFirestoreError(err, OperationType.GET, phonePath);
          }
        }
      }

      if (!matchedGuest) {
        setResult({kind: 'not_found', query: trimmed});
      } else {
        setResult({kind: 'found', guest: matchedGuest});
      }
      void loadSummary();
    } catch {
      setSearchError(t.networkError);
    } finally {
      setIsSearching(false);
    }
  }

  async function handleCheckIn(code: string) {
    if (!isAuthorized) {
      return;
    }

    setSearchError('');
    setIsCheckingIn(true);
    const guestPath = `guests/${code}`;
    try {
      const ref = doc(db, 'guests', code);
      await updateDoc(ref, {
        status: 'entered',
        enteredAt: serverTimestamp(),
      });
      const updatedSnap = await getDoc(ref);
      if (updatedSnap.exists()) {
        setResult({
          kind: 'found',
          guest: mapGuestDoc(updatedSnap.id, updatedSnap.data() as Record<string, unknown>),
          justCheckedIn: true,
        });
      }
      void loadSummary();
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, guestPath);
      } catch {
        // Refresh guest state in case already checked in elsewhere
        try {
          const latestSnap = await getDoc(doc(db, 'guests', code));
          if (latestSnap.exists()) {
            setResult({
              kind: 'found',
              guest: mapGuestDoc(latestSnap.id, latestSnap.data() as Record<string, unknown>),
            });
          } else {
            setSearchError(t.networkError);
          }
        } catch {
          setSearchError(t.networkError);
        }
      }
    } finally {
      setIsCheckingIn(false);
    }
  }

  async function handleExport(type: 'all' | 'marketing') {
    if (!user || !isAuthorized) {
      return;
    }

    setSearchError('');
    setIsExporting(type);
    try {
      const guestsCol = collection(db, 'guests');
      const guestsQuery = query(
        guestsCol,
        orderBy('createdAt', 'desc'),
        limit(2000)
      );
      let guestsList: StaffGuest[] = [];
      try {
        const snap = await getDocs(guestsQuery);
        guestsList = snap.docs.map((d) =>
          mapGuestDoc(d.id, d.data() as Record<string, unknown>)
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'guests');
      }

      const idToken = await user.getIdToken();
      const res = await fetch('/api/staff/export-csv', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({type, guests: guestsList}),
      });

      if (!res.ok) {
        setSearchError(t.exportError);
        return;
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download =
        type === 'marketing' ? 'ndicam-marketing-list.csv' : 'ndicam-guests-list.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setSearchError(t.exportError);
    } finally {
      setIsExporting(null);
    }
  }

  return (
    <div className="flex h-dvh flex-col overflow-y-auto bg-[#FFF7F2] text-[#3A0F05]">
      <div aria-hidden="true" className="h-1 w-full shrink-0 bg-[#F4511E]" />

      <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-between px-5 pb-3">
        <BrandHeader
          language={language}
          onChangeLanguage={onChangeLanguage}
          variant="light"
        />

        <main className="my-auto space-y-5 py-2">
          {!authReady || isVerifying ? (
            <div className="space-y-4 py-6">
              <div className="h-9 w-48 rounded-[14px] bg-[#EEDDD4]/60" />
              <div className="h-5 w-64 rounded-[14px] bg-[#EEDDD4]/40" />
              <div className="h-[52px] w-full rounded-[14px] bg-[#EEDDD4]/50" />
            </div>
          ) : !user ? (
            <section className="space-y-6">
              <div className="space-y-2">
                <h1 className="text-[32px] leading-[1.1] font-extrabold text-[#3A0F05] [text-wrap:balance]">
                  {t.staffTitle}
                </h1>
                <p className="text-[16px] leading-snug text-[#7A5A50]">
                  {t.staffSubtitle}
                </p>
              </div>

              {authError && (
                <div
                  role="alert"
                  className="rounded-[14px] bg-[#B3261E]/10 px-4 py-3 text-sm font-medium text-[#B3261E]"
                >
                  {authError}
                </div>
              )}

              <button
                type="button"
                disabled={isSigningIn}
                onClick={() => void handleGoogleSignIn()}
                className="flex h-[54px] w-full items-center justify-center gap-3 rounded-[14px] bg-[#C8400F] text-[17px] font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-60"
              >
                <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.18v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                  />
                </svg>
                <span>{isSigningIn ? t.signingIn : t.signInGoogle}</span>
              </button>
            </section>
          ) : !isAuthorized ? (
            <section className="space-y-5">
              <div className="rounded-[20px] bg-white p-6 space-y-3">
                <div className="flex items-center gap-2 text-[#B3261E]">
                  <XCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <h1 className="text-xl font-extrabold">{t.accessDeniedTitle}</h1>
                </div>
                <p className="text-sm leading-relaxed text-[#3A0F05]">
                  {t.accessDeniedBody}
                </p>
                <p className="text-xs text-[#7A5A50]">
                  {t.signedInAs}: {user.email}
                </p>
              </div>

              {authError && (
                <div
                  role="alert"
                  className="rounded-[14px] bg-[#B3261E]/10 px-4 py-3 text-sm font-medium text-[#B3261E]"
                >
                  {authError}
                </div>
              )}

              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="h-[52px] w-full rounded-[14px] bg-[#C8400F] text-[16px] font-semibold text-white transition-opacity hover:opacity-95"
              >
                {t.signOut}
              </button>
            </section>
          ) : (
            <>
              <section className="space-y-4">
                <div className="space-y-0.5">
                  <h1 className="text-[28px] leading-[1.1] font-extrabold text-[#3A0F05]">
                    {t.staffTitle}
                  </h1>
                  <p className="text-xs text-[#7A5A50]">{user.email}</p>
                </div>

                <div className="grid grid-cols-2 divide-x divide-[#FFF7F2] rounded-[20px] bg-white">
                  <div className="px-5 py-3.5">
                    <div className="text-xs font-medium text-[#7A5A50]">
                      {t.counterRegistered}
                    </div>
                    <div className="mt-1 text-[26px] leading-none font-extrabold text-[#3A0F05] tabular-nums">
                      {summary.registered}
                    </div>
                  </div>
                  <div className="px-5 py-3.5">
                    <div className="text-xs font-medium text-[#7A5A50]">
                      {t.counterEntered}
                    </div>
                    <div className="mt-1 text-[26px] leading-none font-extrabold text-[#1F7A4D] tabular-nums">
                      {summary.entered}
                    </div>
                  </div>
                </div>

                <form onSubmit={handleSearch} noValidate className="space-y-2.5">
                  <label
                    htmlFor="guest-search"
                    className="block text-sm font-semibold text-[#3A0F05]"
                  >
                    {t.searchLabel}
                  </label>
                  <input
                    id="guest-search"
                    type="search"
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    placeholder={t.searchPlaceholder}
                    className="h-[52px] w-full rounded-[14px] border-0 bg-white px-4 text-[16px] text-[#3A0F05] placeholder:text-[#7A5A50]/60"
                  />
                  <button
                    type="submit"
                    disabled={isSearching}
                    className="h-[52px] w-full rounded-[14px] bg-[#C8400F] text-[17px] font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-60"
                  >
                    {isSearching ? t.searching : t.searchButton}
                  </button>
                </form>

                {searchError && (
                  <div
                    role="alert"
                    className="rounded-[14px] bg-[#B3261E]/10 px-4 py-3 text-sm font-medium text-[#B3261E]"
                  >
                    {searchError}
                  </div>
                )}

                {result.kind === 'not_found' && (
                  <div
                    role="status"
                    className="rounded-[20px] bg-white p-5 space-y-1.5"
                  >
                    <div className="flex items-center gap-2 text-[#B3261E]">
                      <XCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
                      <span className="text-base font-bold">{t.notFoundTitle}</span>
                    </div>
                    <p className="text-sm text-[#3A0F05]">{t.notFoundBody}</p>
                    <p className="text-xs text-[#7A5A50] break-all">{result.query}</p>
                  </div>
                )}

                {result.kind === 'found' && (
                  <div
                    role="status"
                    className="rounded-[20px] bg-white p-5 space-y-4"
                  >
                    <div
                      className={`flex items-center gap-2 ${
                        result.guest.status === 'registered' || result.justCheckedIn
                          ? 'text-[#1F7A4D]'
                          : 'text-[#B3261E]'
                      }`}
                    >
                      {result.guest.status === 'registered' || result.justCheckedIn ? (
                        <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                      ) : (
                        <XCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
                      )}
                      <span className="text-base font-bold">
                        {result.justCheckedIn
                          ? t.markedSuccess
                          : result.guest.status === 'registered'
                            ? t.statusValid
                            : t.statusUsed}
                      </span>
                    </div>

                    <div>
                      <div className="text-xl font-extrabold text-[#3A0F05]">
                        {result.guest.name}
                      </div>
                      <div className="text-base font-bold text-[#3A0F05] tabular-nums">
                        {result.guest.code}
                      </div>
                    </div>

                    <dl className="divide-y divide-[#FFF7F2] text-sm">
                      <div className="flex items-center justify-between py-2">
                        <dt className="text-[#7A5A50]">{t.labelAge}</dt>
                        <dd className="font-semibold text-[#3A0F05] tabular-nums">
                          {result.guest.age.replace('-', '–')}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between py-2">
                        <dt className="text-[#7A5A50]">{t.labelGender}</dt>
                        <dd className="font-semibold text-[#3A0F05]">
                          {formatGender(result.guest.gender, language)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between py-2">
                        <dt className="text-[#7A5A50]">{t.labelPhone}</dt>
                        <dd className="font-semibold text-[#3A0F05] tabular-nums">
                          {result.guest.phone}
                        </dd>
                      </div>
                      {result.guest.enteredAt && (
                        <div className="flex items-center justify-between py-2">
                          <dt className="text-[#7A5A50]">{t.enteredAtLabel}</dt>
                          <dd className="font-semibold text-[#3A0F05] tabular-nums">
                            {result.guest.enteredAt}
                          </dd>
                        </div>
                      )}
                    </dl>

                    {result.guest.status === 'registered' && (
                      <button
                        type="button"
                        disabled={isCheckingIn}
                        onClick={() => void handleCheckIn(result.guest.code)}
                        className="h-[52px] w-full rounded-[14px] bg-[#1F7A4D] text-[17px] font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-60"
                      >
                        {isCheckingIn ? t.markingEntered : t.markEntered}
                      </button>
                    )}
                  </div>
                )}
              </section>

              <section className="space-y-2 pt-1">
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={isExporting !== null}
                    onClick={() => void handleExport('all')}
                    className="h-[46px] w-full rounded-[14px] border-0 bg-white px-3 text-xs font-semibold text-[#3A0F05] transition-colors hover:bg-[#F7EBE4] disabled:opacity-60"
                  >
                    {isExporting === 'all' ? t.exporting : t.exportAll}
                  </button>
                  <button
                    type="button"
                    disabled={isExporting !== null}
                    onClick={() => void handleExport('marketing')}
                    className="h-[46px] w-full rounded-[14px] border-0 bg-white px-3 text-xs font-semibold text-[#3A0F05] transition-colors hover:bg-[#F7EBE4] disabled:opacity-60"
                  >
                    {isExporting === 'marketing' ? t.exporting : t.exportMarketing}
                  </button>
                </div>
                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    className="inline-flex items-center justify-center py-1 px-2 text-xs font-medium text-[#7A5A50] underline-offset-4 hover:text-[#3A0F05] hover:underline"
                  >
                    {t.signOut}
                  </button>
                </div>
              </section>
            </>
          )}
        </main>

        <footer className="shrink-0 pt-2 text-center">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onBackToRegistration();
            }}
            className="inline-flex items-center justify-center py-1 px-2 text-xs font-semibold text-[#C8400F] underline-offset-4 hover:underline"
          >
            {t.backToRegistration}
          </a>
        </footer>
      </div>
    </div>
  );
}
