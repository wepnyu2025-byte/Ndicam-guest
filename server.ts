import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import type {NextFunction, Request, Response} from 'express';
import {getApp, getApps, initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';

dotenv.config();

type Gender = 'Male' | 'Female';
type Language = 'en' | 'fr';

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId?: string;
}

interface AuthedRequest extends Request {
  staffEmail?: string;
  staffUid?: string;
}

const PORT = Number(process.env.PORT || 3000);
const HOST = '0.0.0.0';
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const ALLOWED_AGE_RANGES = new Set(['18-24', '25-34', '35-44', '45+']);
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'wepnyu2025@gmail.com').trim().toLowerCase();

const firebaseConfigPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(
  fs.readFileSync(firebaseConfigPath, 'utf8')
) as FirebaseAppletConfig;

const adminApp = getApps().length
  ? getApp()
  : initializeApp({projectId: firebaseConfig.projectId});
const adminAuth = getAuth(adminApp);

const registerRateWindow = new Map<string, {count: number; resetAt: number}>();
const RATE_LIMIT_MAX = 30;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;

function checkRegistrationRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = registerRateWindow.get(ip);
  if (!entry || entry.resetAt <= now) {
    registerRateWindow.set(ip, {count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS});
    return true;
  }
  if (entry.count >= RATE_LIMIT_MAX) {
    return false;
  }
  entry.count += 1;
  return true;
}

function normalizePhone(raw: string): {phone: string; phoneKey: string} | null {
  const cleaned = raw.trim().replace(/[\s\-()]/g, '');
  if (!cleaned) {
    return null;
  }
  let phone: string | null = null;
  if (/^6\d{8}$/.test(cleaned)) {
    phone = `+237${cleaned}`;
  } else if (/^2376\d{8}$/.test(cleaned)) {
    phone = `+${cleaned}`;
  } else if (/^\+\d{8,15}$/.test(cleaned)) {
    phone = cleaned;
  }
  if (!phone) {
    return null;
  }
  return {phone, phoneKey: phone.slice(1)};
}

function isValidEmail(email: string): boolean {
  if (!email) {
    return true;
  }
  if (email.length > 120) {
    return false;
  }
  return EMAIL_PATTERN.test(email);
}

function generateCode(): string {
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += CODE_ALPHABET[crypto.randomInt(0, CODE_ALPHABET.length)];
  }
  return `NDC-${suffix}`;
}

function sanitizeForSheet(value: unknown): string {
  const str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

function escapeCsvCell(value: unknown): string {
  const safe = sanitizeForSheet(value);
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function getBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return null;
  }
  const token = header.slice(7).trim();
  return token || null;
}

// Verifies the Firebase Google ID token cryptographically (no IAM role needed)
// and enforces that only the verified organiser Google account may proceed.
async function requireAdminToken(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const token = getBearerToken(req);
  if (!token) {
    res.status(401).json({
      errorCode: 'UNAUTHORIZED',
      message: 'Google sign-in is required.',
    });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const email = (decoded.email || '').trim().toLowerCase();
    const isVerified = decoded.email_verified === true;

    if (!isVerified || email !== ADMIN_EMAIL) {
      res.status(403).json({
        errorCode: 'FORBIDDEN',
        message: 'Only the organiser Google account may access staff tools.',
      });
      return;
    }

    req.staffEmail = email;
    req.staffUid = decoded.uid;
    next();
  } catch {
    res.status(401).json({
      errorCode: 'INVALID_TOKEN',
      message: 'Your session is invalid or expired. Please sign in again.',
    });
  }
}

async function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({limit: '256kb'}));

  // Public server-side validation and cryptographically random access-code generation.
  // Persistence & atomic phone uniqueness lock are executed in Firestore with hardened rules.
  app.post('/api/prepare-registration', (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkRegistrationRateLimit(clientIp)) {
      res.status(429).json({
        errorCode: 'RATE_LIMITED',
        message: 'Too many requests. Please wait a minute and try again.',
      });
      return;
    }

    const body = req.body as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') {
      res.status(400).json({errorCode: 'INVALID_BODY', message: 'Invalid request.'});
      return;
    }

    const language: Language = body.language === 'fr' ? 'fr' : 'en';
    const name = typeof body.name === 'string' ? body.name.trim().replace(/\s+/g, ' ') : '';
    const age = typeof body.age === 'string' ? body.age.trim() : '';
    const gender = typeof body.gender === 'string' ? body.gender : '';
    const rawPhone = typeof body.phone === 'string' ? body.phone : '';
    const email = typeof body.email === 'string' ? body.email.trim() : '';
    const entryConsent = body.entryConsent === true;
    const marketingConsent = body.marketingConsent === true;

    if (name.length < 2 || name.length > 100) {
      res.status(400).json({
        errorCode: 'INVALID_NAME',
        message:
          language === 'fr'
            ? 'Veuillez saisir votre nom complet.'
            : 'Please enter your full name.',
      });
      return;
    }

    if (!ALLOWED_AGE_RANGES.has(age)) {
      res.status(400).json({
        errorCode: 'INVALID_AGE',
        message:
          language === 'fr'
            ? "Veuillez sélectionner votre tranche d'âge."
            : 'Please select your age range.',
      });
      return;
    }

    if (gender !== 'Male' && gender !== 'Female') {
      res.status(400).json({
        errorCode: 'INVALID_GENDER',
        message:
          language === 'fr'
            ? 'Veuillez sélectionner votre genre.'
            : 'Please select your gender.',
      });
      return;
    }

    const normalized = normalizePhone(rawPhone);
    if (!normalized) {
      res.status(400).json({
        errorCode: 'INVALID_PHONE',
        message:
          language === 'fr'
            ? 'Entrez un numéro WhatsApp valide (ex. +237 6XX XXX XXX).'
            : 'Enter a valid WhatsApp number (e.g. +237 6XX XXX XXX).',
      });
      return;
    }

    if (!isValidEmail(email)) {
      res.status(400).json({
        errorCode: 'INVALID_EMAIL',
        message:
          language === 'fr'
            ? 'Veuillez saisir une adresse e-mail valide.'
            : 'Please enter a valid email address.',
      });
      return;
    }

    if (!entryConsent) {
      res.status(400).json({
        errorCode: 'CONSENT_REQUIRED',
        message:
          language === 'fr'
            ? "Veuillez accepter le stockage de vos informations pour gérer l'entrée."
            : 'Please agree to store your details to manage entry.',
      });
      return;
    }

    res.json({
      code: generateCode(),
      name,
      age,
      gender: gender as Gender,
      phone: normalized.phone,
      phoneKey: normalized.phoneKey,
      email,
      entryConsent: true,
      marketingConsent,
      language,
    });
  });

  // Server-side verification gate for /staff access.
  app.post('/api/staff/verify', requireAdminToken, (req: AuthedRequest, res: Response) => {
    res.json({
      authorized: true,
      email: req.staffEmail,
      uid: req.staffUid,
    });
  });

  // Server-side CSV export enforcing owner verification and spreadsheet formula escaping.
  app.post('/api/staff/export-csv', requireAdminToken, (req: AuthedRequest, res: Response) => {
    const body = req.body as Record<string, unknown> | null;
    const exportType = body?.type === 'marketing' ? 'marketing' : 'all';
    const rawGuests = Array.isArray(body?.guests) ? body.guests : [];

    const filtered =
      exportType === 'marketing'
        ? rawGuests.filter(
            (item) =>
              item &&
              typeof item === 'object' &&
              (item as Record<string, unknown>).marketingConsent === true
          )
        : rawGuests;

    const header = [
      'created_at',
      'code',
      'name',
      'age',
      'gender',
      'phone',
      'email',
      'marketing_consent',
      'language',
      'status',
      'entered_at',
    ];

    const lines = [
      header.join(','),
      ...filtered.slice(0, 5000).map((item) => {
        const g = (item || {}) as Record<string, unknown>;
        return [
          g.createdAt || '',
          g.code || '',
          g.name || '',
          g.age || '',
          g.gender || '',
          g.phone || '',
          g.email || '',
          g.marketingConsent === true ? 'yes' : 'no',
          g.language === 'fr' ? 'fr' : 'en',
          g.status === 'entered' ? 'entered' : 'registered',
          g.enteredAt || '',
        ]
          .map(escapeCsvCell)
          .join(',');
      }),
    ];

    const filename =
      exportType === 'marketing' ? 'ndicam-marketing-list.csv' : 'ndicam-guests-list.csv';

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(lines.join('\r\n'));
  });

  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, {maxAge: '1h'}));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`Ndicam registration server listening on http://${HOST}:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
