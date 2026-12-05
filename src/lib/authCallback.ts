export const PRODUCTION_SITE_URL = 'https://imsmarthere07.github.io/net-jrf-smart-prep/';

export function getAuthRedirectUrl(route: '/auth/callback' | '/reset-password'): string {
  if (typeof window !== 'undefined' && window.location) {
    const isLocal =
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    if (isLocal) {
      return `${window.location.origin}${window.location.pathname}#${route}`;
    }
    // Always use the canonical production URL when deployed
    if (window.location.hostname === 'imsmarthere07.github.io') {
      return `${PRODUCTION_SITE_URL}#${route}`;
    }
    return `${window.location.origin}${window.location.pathname}#${route}`;
  }
  return `${PRODUCTION_SITE_URL}#${route}`;
}

export interface ParsedAuthCallback {
  code: string | null;
  tokenHash: string | null;
  accessToken: string | null;
  refreshToken: string | null;
  type: string | null;
  error: string | null;
  errorCode: string | null;
  errorDescription: string | null;
}

export function parseAuthCallbackParams(search: string, hash: string): ParsedAuthCallback {
  const searchParams = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);

  // Hash may be "#/auth/callback?code=..." or "#access_token=...&type=signup"
  let hashQuery = '';
  let hashFragmentParams = '';
  const qIdx = hash.indexOf('?');
  if (qIdx !== -1) {
    hashQuery = hash.slice(qIdx + 1);
  }
  const cleanHash = hash.startsWith('#') ? hash.slice(1) : hash;
  if (!cleanHash.startsWith('/')) {
    hashFragmentParams = cleanHash;
  } else if (cleanHash.includes('#')) {
    hashFragmentParams = cleanHash.slice(cleanHash.indexOf('#') + 1);
  }

  const hQueryParams = new URLSearchParams(hashQuery);
  const hFragParams = new URLSearchParams(hashFragmentParams);

  const pick = (key: string): string | null =>
    searchParams.get(key) || hQueryParams.get(key) || hFragParams.get(key);

  return {
    code: pick('code'),
    tokenHash: pick('token_hash'),
    accessToken: pick('access_token'),
    refreshToken: pick('refresh_token'),
    type: pick('type'),
    error: pick('error'),
    errorCode: pick('error_code'),
    errorDescription: pick('error_description'),
  };
}

export function hasAuthCallbackInUrl(search: string, hash: string): boolean {
  const p = parseAuthCallbackParams(search, hash);
  return Boolean(p.code || p.tokenHash || p.accessToken || p.error || p.errorCode);
}

export function mapAuthCallbackError(errorCode?: string | null, errorDescription?: string | null): {
  title: string;
  message: string;
  canResend: boolean;
} {
  const code = (errorCode || '').toLowerCase();
  const desc = (errorDescription || '').toLowerCase();

  if (code === 'otp_expired' || desc.includes('expired')) {
    return {
      title: 'Verification Link Expired',
      message: 'Your verification link has expired. Please request a new verification email below.',
      canResend: true,
    };
  }

  if (desc.includes('already') && desc.includes('confirm')) {
    return {
      title: 'Email Already Verified',
      message: 'This email address is already verified. You can sign in directly.',
      canResend: false,
    };
  }

  if (code === 'access_denied' || desc.includes('denied') || desc.includes('cancel')) {
    return {
      title: 'Verification Cancelled',
      message: 'Email verification was cancelled. You can sign in or request a new verification email.',
      canResend: true,
    };
  }

  return {
    title: 'Verification Failed',
    message: 'The verification link is invalid or could not be processed. Please request a new verification email.',
    canResend: true,
  };
}
