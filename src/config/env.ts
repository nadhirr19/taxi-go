/**
 * Typed, validated access to environment variables.
 *
 * Import `env` anywhere instead of touching `import.meta.env` directly.
 * Required variables are validated at module load so misconfiguration
 * surfaces immediately rather than as a runtime error deep in the app.
 */

interface AppEnv {
  supabaseUrl: string;
  supabaseAnonKey: string;
  appName: string;
  serviceCity: string;
  serviceCenter: { lat: number; lng: number };
}

function required(key: string): string {
  const value = import.meta.env[key];
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(
      `[env] Missing required environment variable "${key}". ` +
        `Copy .env.example to .env and fill it in.`,
    );
  }
  return value;
}

function optionalNumber(key: string, fallback: number): number {
  const raw = import.meta.env[key];
  if (raw === undefined || raw === '') return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export const env: AppEnv = {
  supabaseUrl: required('VITE_SUPABASE_URL'),
  supabaseAnonKey: required('VITE_SUPABASE_ANON_KEY'),
  appName: import.meta.env.VITE_APP_NAME ?? 'Taxi Go',
  serviceCity: import.meta.env.VITE_SERVICE_CITY ?? 'Kelibia',
  serviceCenter: {
    lat: optionalNumber('VITE_SERVICE_CENTER_LAT', 36.8478),
    lng: optionalNumber('VITE_SERVICE_CENTER_LNG', 11.0936),
  },
};
