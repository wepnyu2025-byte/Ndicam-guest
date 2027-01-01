export function normalizePhoneClient(raw: string): string | null {
  const cleaned = raw.trim().replace(/[\s\-()]/g, '');
  if (!cleaned) {
    return null;
  }
  if (/^6\d{8}$/.test(cleaned)) {
    return `+237${cleaned}`;
  }
  if (/^2376\d{8}$/.test(cleaned)) {
    return `+${cleaned}`;
  }
  if (/^\+\d{8,15}$/.test(cleaned)) {
    return cleaned;
  }
  return null;
}

export function isValidEmailClient(email: string): boolean {
  const trimmed = email.trim();
  if (!trimmed) {
    return true;
  }
  if (trimmed.length > 120) {
    return false;
  }
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}
