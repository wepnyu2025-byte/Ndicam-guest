export type Language = 'en' | 'fr';

export type Gender = 'Male' | 'Female';

export type AgeRange = '18-24' | '25-34' | '35-44' | '45+';

export const AGE_RANGES: readonly AgeRange[] = ['18-24', '25-34', '35-44', '45+'];

export interface PassData {
  code: string;
  name: string;
}

export interface StaffGuest {
  code: string;
  name: string;
  age: string;
  gender: Gender;
  phone: string;
  email: string;
  marketingConsent: boolean;
  language: Language;
  status: 'registered' | 'entered';
  createdAt: string;
  enteredAt: string;
}

export interface StaffSummary {
  registered: number;
  entered: number;
}
