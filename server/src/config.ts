import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const bool = (v: string | undefined, fallback: boolean) =>
  v === undefined ? fallback : /^(1|true|yes|on)$/i.test(v);

const int = (v: string | undefined, fallback: number) => {
  const n = Number.parseInt(v ?? '', 10);
  return Number.isFinite(n) ? n : fallback;
};

export const NODE_ENV = process.env.NODE_ENV ?? 'development';
export const IS_PROD = NODE_ENV === 'production';
export const PORT = int(process.env.PORT, 4000);

export const DATA_DIR = path.resolve(process.env.DATA_DIR ?? './data');
export const DB_PATH = path.join(DATA_DIR, 'nexus.db');
export const BACKUP_DIR = path.join(DATA_DIR, 'backups');
export const UPLOAD_LIMIT_BYTES = 12 * 1024 * 1024; // 12 MB — plenty for a custom alarm sound

/**
 * New accounts per address per hour. Ten keeps a public server from being
 * used to mass-register; a local test server that signs up a fresh account
 * for every browser test raises it.
 */
export const SIGNUP_LIMIT_PER_HOUR = Math.max(1, int(process.env.SIGNUP_LIMIT_PER_HOUR, 10));

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(BACKUP_DIR, { recursive: true });

/**
 * In production a JWT secret must be supplied explicitly — a server that
 * invents one on boot would silently invalidate every session on restart.
 * In development we persist a generated secret so restarts stay painless.
 */
function resolveJwtSecret(): string {
  const fromEnv = process.env.JWT_SECRET?.trim();
  if (fromEnv) return fromEnv;
  if (IS_PROD) {
    throw new Error(
      'JWT_SECRET is required in production. Generate one with:\n' +
        '  node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))"',
    );
  }
  const devSecretPath = path.join(DATA_DIR, '.dev-jwt-secret');
  if (fs.existsSync(devSecretPath)) return fs.readFileSync(devSecretPath, 'utf8').trim();
  const generated = crypto.randomBytes(48).toString('hex');
  fs.writeFileSync(devSecretPath, generated, { mode: 0o600 });
  console.warn('[config] No JWT_SECRET set — generated a development secret at', devSecretPath);
  return generated;
}

export const JWT_SECRET = resolveJwtSecret();
export const ACCESS_TOKEN_TTL = '30m';
export const REFRESH_TOKEN_TTL_DAYS = 30;

export const ALLOW_SIGNUP = bool(process.env.ALLOW_SIGNUP, true);
export const BACKUP_CRON = process.env.BACKUP_CRON ?? '0 3 * * *';
export const BACKUP_KEEP_DAILY = int(process.env.BACKUP_KEEP_DAILY, 30);
export const BACKUP_KEEP_MONTHLY = int(process.env.BACKUP_KEEP_MONTHLY, 12);

export const CORS_ORIGINS = (process.env.CORS_ORIGIN ?? 'http://localhost:5173')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

/**
 * The origins a Capacitor build sends.
 *
 * A native app is not a web page: its bundle is served from inside the app, so
 * the browser stamps a fixed scheme-based origin on every request — iOS uses
 * `capacitor://localhost` and Android uses `https://localhost`.
 *
 * `http://localhost` is deliberately not here. It looks like it belongs, but
 * plain-http localhost is shared ground: every local dev server and every
 * other app the user runs on their own machine lives there, and listing it
 * would let any of them make credentialed calls to this API. The native shells
 * never use it, so it buys nothing. The web dev server gets its own entry
 * through CORS_ORIGIN instead, port and all.
 *
 * Set NATIVE_ORIGINS=off to refuse these on a server that has no phone clients.
 */
export const NATIVE_ORIGINS =
  process.env.NATIVE_ORIGINS === 'off'
    ? []
    : ['capacitor://localhost', 'ionic://localhost', 'https://localhost'];
