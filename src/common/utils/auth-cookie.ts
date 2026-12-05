import { Request } from 'express';

export const AUTH_COOKIE = 'ktg_token';

/** Ambil token dari header Cookie (tanpa pustaka tambahan). */
export function tokenFromCookie(req: Request): string | null {
  const pair = (req.headers.cookie || '')
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${AUTH_COOKIE}=`));
  return pair ? decodeURIComponent(pair.slice(AUTH_COOKIE.length + 1)) : null;
}
