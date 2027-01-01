import {useEffect, useState} from 'react';
import {ErrorBoundary} from './components/ErrorBoundary';
import {PassView} from './components/PassView';
import {RegistrationForm} from './components/RegistrationForm';
import {StaffCheckIn} from './components/StaffCheckIn';
import type {Language, PassData} from './types';

function readIsStaffFromUrl(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  const path = window.location.pathname.replace(/\/+$/, '');
  const params = new URLSearchParams(window.location.search);
  return path === '/staff' || params.get('page') === 'staff';
}

function readInitialLanguage(): Language {
  if (typeof window === 'undefined') {
    return 'en';
  }
  const stored = window.localStorage.getItem('ndicam-lang');
  if (stored === 'en' || stored === 'fr') {
    return stored;
  }
  return navigator.language.toLowerCase().startsWith('fr') ? 'fr' : 'en';
}

export default function App() {
  const [isStaff, setIsStaff] = useState<boolean>(readIsStaffFromUrl);
  const [language, setLanguage] = useState<Language>(readInitialLanguage);
  const [pass, setPass] = useState<PassData | null>(null);

  useEffect(() => {
    window.localStorage.setItem('ndicam-lang', language);
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    const handlePopState = () => {
      setIsStaff(readIsStaffFromUrl());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  function navigateToStaff() {
    window.history.pushState({}, '', '/staff');
    setIsStaff(true);
    window.scrollTo(0, 0);
  }

  function navigateToRegistration() {
    window.history.pushState({}, '', '/');
    setIsStaff(false);
    setPass(null);
    window.scrollTo(0, 0);
  }

  return (
    <ErrorBoundary>
      {isStaff ? (
        <StaffCheckIn
          language={language}
          onChangeLanguage={setLanguage}
          onBackToRegistration={navigateToRegistration}
        />
      ) : pass ? (
        <PassView
          language={language}
          onChangeLanguage={setLanguage}
          pass={pass}
          onRegisterAnother={() => {
            setPass(null);
            window.scrollTo(0, 0);
          }}
        />
      ) : (
        <RegistrationForm
          language={language}
          onChangeLanguage={setLanguage}
          onSuccess={(newPass) => {
            setPass(newPass);
            window.scrollTo(0, 0);
          }}
          onOpenStaff={navigateToStaff}
        />
      )}
    </ErrorBoundary>
  );
}
