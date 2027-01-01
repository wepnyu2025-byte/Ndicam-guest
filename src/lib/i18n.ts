import type {Language} from '../types';

export const WHATSAPP_NUMBER = '+237 681 352 175';
export const WHATSAPP_URL =
  'https://wa.me/237681352175?text=Hi%2C%20I%20have%20registered%20for%20the%20event.';

interface CopySet {
  brandAlt: string;
  hostLine: string;
  venueLine: string;
  subtitle: string;
  fullNameLabel: string;
  fullNamePlaceholder: string;
  phoneLabel: string;
  emailLabel: string;
  emailPlaceholder: string;
  optionalTag: string;
  male: string;
  female: string;
  entryConsent: string;
  marketingConsent: string;
  privacyLine: string;
  submit: string;
  submitting: string;
  networkError: string;
  duplicatePhoneError: string;
  staffLink: string;
  passLabel: string;
  passScreenshot: string;
  passWhatsApp: string;
  passSaveNumber: string;
  registerAnother: string;
  errName: string;
  errAge: string;
  errGender: string;
  errPhone: string;
  errEmail: string;
  errConsent: string;
  stepOf: (step: number, total: number) => string;
  continueBtn: string;
  backBtn: string;
  qNameTitle: string;
  qAgeTitle: string;
  qAgeSubtitle: string;
  qGenderTitle: string;
  qContactTitle: string;
  qContactSubtitle: string;
  qConsentTitle: string;
  qConsentSubtitle: string;
  staffTitle: string;
  staffSubtitle: string;
  signInGoogle: string;
  signingIn: string;
  signOut: string;
  accessDeniedTitle: string;
  accessDeniedBody: string;
  signedInAs: string;
  signInCancelled: string;
  counterRegistered: string;
  counterEntered: string;
  searchLabel: string;
  searchPlaceholder: string;
  searchButton: string;
  searching: string;
  searchEmpty: string;
  notFoundTitle: string;
  notFoundBody: string;
  statusValid: string;
  statusUsed: string;
  enteredAtLabel: string;
  markEntered: string;
  markingEntered: string;
  markedSuccess: string;
  labelAge: string;
  labelGender: string;
  labelPhone: string;
  backupTitle: string;
  exportAll: string;
  exportMarketing: string;
  exporting: string;
  exportError: string;
  backToRegistration: string;
}

export const COPY: Record<Language, CopySet> = {
  en: {
    brandAlt: 'ILE Festival',
    hostLine: 'Host: Ndicam Group',
    venueLine: 'Residence Ndicam, Douala, behind Mbingo Hospital and Buca Voyages',
    subtitle: 'Ndicam Group, Sunday 3 January, Douala',
    fullNameLabel: 'Full name',
    fullNamePlaceholder: 'Jane Doe',
    phoneLabel: 'WhatsApp number',
    emailLabel: 'Email',
    emailPlaceholder: 'you@example.com',
    optionalTag: 'Optional',
    male: 'Male',
    female: 'Female',
    entryConsent: 'I agree that Ndicam Group stores my details to manage entry.',
    marketingConsent: 'Send me news about future events and products.',
    privacyLine: 'Ask us on WhatsApp to see or delete your details.',
    submit: 'Get my code',
    submitting: 'Saving...',
    networkError: 'Connection problem. Your details are still here, please try again.',
    duplicatePhoneError: 'This number is already registered. Please see our team.',
    staffLink: 'Staff check-in',
    passLabel: 'Your pass',
    passScreenshot: 'Screenshot this screen. You need it at the gate.',
    passWhatsApp: 'Message us on WhatsApp',
    passSaveNumber: 'Save our number to receive updates.',
    registerAnother: 'Register another guest',
    errName: 'Please enter your full name.',
    errAge: 'Please select your age range.',
    errGender: 'Please select your gender.',
    errPhone: 'Enter a valid WhatsApp number (e.g. +237 6XX XXX XXX).',
    errEmail: 'Please enter a valid email address.',
    errConsent: 'Please agree to store your details to manage entry.',
    stepOf: (step, total) => `Step ${step} of ${total}`,
    continueBtn: 'Continue',
    backBtn: 'Back',
    qNameTitle: 'Get your pass',
    qAgeTitle: 'Your age range',
    qAgeSubtitle: 'Pick the group that fits you best.',
    qGenderTitle: 'Gender',
    qContactTitle: 'How do we reach you?',
    qContactSubtitle: 'Used only to send or confirm your pass.',
    qConsentTitle: 'Almost there',
    qConsentSubtitle: 'Confirm to get your entry code.',
    staffTitle: 'Staff check-in',
    staffSubtitle: 'Sign in with the organiser Google account to check guest codes.',
    signInGoogle: 'Sign in with Google',
    signingIn: 'Signing in...',
    signOut: 'Sign out',
    accessDeniedTitle: 'Access denied',
    accessDeniedBody: 'Only the organiser Google account can view guests or check them in.',
    signedInAs: 'Signed in as',
    signInCancelled: 'Sign-in was cancelled. Please try again.',
    counterRegistered: 'Registered',
    counterEntered: 'Entered',
    searchLabel: 'Code or phone number',
    searchPlaceholder: 'NDC-4F7K or +2376...',
    searchButton: 'Find guest',
    searching: 'Searching...',
    searchEmpty: 'Enter a pass code or WhatsApp number.',
    notFoundTitle: 'Not found',
    notFoundBody: 'No guest matches that code or phone number.',
    statusValid: 'Valid entry',
    statusUsed: 'Already used',
    enteredAtLabel: 'Entered at',
    markEntered: 'Mark as entered',
    markingEntered: 'Updating...',
    markedSuccess: 'Guest marked as entered.',
    labelAge: 'Age',
    labelGender: 'Gender',
    labelPhone: 'Phone',
    backupTitle: 'Gate backup',
    exportAll: 'Download guest list (CSV)',
    exportMarketing: 'Download marketing list (CSV)',
    exporting: 'Downloading...',
    exportError: 'Could not download the file. Please try again.',
    backToRegistration: 'Back to registration',
  },
  fr: {
    brandAlt: 'ILE Festival',
    hostLine: 'Hôte : Ndicam Group',
    venueLine: 'Résidence Ndicam, Douala, derrière Mbingo Hospital et Buca Voyages',
    subtitle: 'Ndicam Group, dimanche 3 janvier, Douala',
    fullNameLabel: 'Nom complet',
    fullNamePlaceholder: 'Jeanne Dupont',
    phoneLabel: 'Numéro WhatsApp',
    emailLabel: 'E-mail',
    emailPlaceholder: 'vous@exemple.com',
    optionalTag: 'Facultatif',
    male: 'Homme',
    female: 'Femme',
    entryConsent: "J'accepte que Ndicam Group conserve mes informations pour gérer l'entrée.",
    marketingConsent: 'Envoyez-moi des nouvelles des prochains événements et produits.',
    privacyLine: 'Contactez-nous sur WhatsApp pour consulter ou supprimer vos informations.',
    submit: 'Obtenir mon code',
    submitting: 'Enregistrement...',
    networkError: 'Problème de connexion. Vos informations sont conservées, veuillez réessayer.',
    duplicatePhoneError: 'Ce numéro est déjà inscrit. Veuillez voir notre équipe.',
    staffLink: 'Contrôle équipe',
    passLabel: 'Votre pass',
    passScreenshot: "Faites une capture d'écran. Vous en aurez besoin à l'entrée.",
    passWhatsApp: 'Écrivez-nous sur WhatsApp',
    passSaveNumber: 'Enregistrez notre numéro pour recevoir les mises à jour.',
    registerAnother: 'Inscrire un autre invité',
    errName: 'Veuillez saisir votre nom complet.',
    errAge: "Veuillez sélectionner votre tranche d'âge.",
    errGender: 'Veuillez sélectionner votre genre.',
    errPhone: 'Entrez un numéro WhatsApp valide (ex. +237 6XX XXX XXX).',
    errEmail: 'Veuillez saisir une adresse e-mail valide.',
    errConsent: "Veuillez accepter le stockage de vos informations pour gérer l'entrée.",
    stepOf: (step, total) => `Étape ${step} sur ${total}`,
    continueBtn: 'Continuer',
    backBtn: 'Retour',
    qNameTitle: 'Obtenez votre pass',
    qAgeTitle: "Votre tranche d'âge",
    qAgeSubtitle: 'Choisissez la tranche qui vous correspond.',
    qGenderTitle: 'Genre',
    qContactTitle: 'Comment vous joindre ?',
    qContactSubtitle: 'Utilisé uniquement pour votre pass.',
    qConsentTitle: 'Dernière étape',
    qConsentSubtitle: 'Confirmez pour obtenir votre code.',
    staffTitle: 'Contrôle équipe',
    staffSubtitle: "Connectez-vous avec le compte Google organisateur pour vérifier les pass.",
    signInGoogle: 'Se connecter avec Google',
    signingIn: 'Connexion...',
    signOut: 'Se déconnecter',
    accessDeniedTitle: 'Accès refusé',
    accessDeniedBody: "Seul le compte Google organisateur peut consulter les invités ou valider l'entrée.",
    signedInAs: 'Connecté en tant que',
    signInCancelled: 'Connexion annulée. Veuillez réessayer.',
    counterRegistered: 'Inscrits',
    counterEntered: 'Entrés',
    searchLabel: 'Code ou numéro de téléphone',
    searchPlaceholder: 'NDC-4F7K ou +2376...',
    searchButton: 'Rechercher',
    searching: 'Recherche...',
    searchEmpty: 'Entrez un code pass ou un numéro WhatsApp.',
    notFoundTitle: 'Introuvable',
    notFoundBody: 'Aucun invité ne correspond à ce code ou ce numéro.',
    statusValid: 'Entrée valide',
    statusUsed: 'Déjà utilisé',
    enteredAtLabel: 'Entré à',
    markEntered: 'Marquer comme entré',
    markingEntered: 'Mise à jour...',
    markedSuccess: 'Invité marqué comme entré.',
    labelAge: 'Âge',
    labelGender: 'Genre',
    labelPhone: 'Téléphone',
    backupTitle: 'Sauvegarde entrée',
    exportAll: 'Télécharger la liste (CSV)',
    exportMarketing: 'Télécharger la liste marketing (CSV)',
    exporting: 'Téléchargement...',
    exportError: 'Impossible de télécharger le fichier. Veuillez réessayer.',
    backToRegistration: "Retour à l'inscription",
  },
};

export function formatGender(gender: 'Male' | 'Female', language: Language): string {
  return gender === 'Male' ? COPY[language].male : COPY[language].female;
}
