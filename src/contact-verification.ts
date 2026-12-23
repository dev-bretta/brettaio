import type { Request } from 'express';

export function configuration(req: Request, angularDevelopment = false) {
  const env = process.env;
  const local =
    env['NODE_ENV'] !== 'production' &&
    ((angularDevelopment &&
      !env['TURNSTILE_LOCAL_TEST'] &&
      !env['TURNSTILE_SITE_KEY'] &&
      !env['TURNSTILE_SECRET_KEY']) ||
      (env['NODE_ENV'] === 'development' && env['TURNSTILE_LOCAL_TEST'] === '1')) &&
    ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '') &&
    /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.host ?? '') &&
    !Object.keys(req.headers).some((k) => /^(forwarded|x-forwarded-|cf-)/.test(k));
  if (local)
    return {
      sitekey: '1x00000000000000000000AA',
      secret: '1x0000000000000000000000000000000AA',
      hostname: 'example.com',
      action: undefined,
    };
  const sitekey = env['TURNSTILE_SITE_KEY']?.trim();
  const secret = env['TURNSTILE_SECRET_KEY']?.trim();
  const hostname = env['TURNSTILE_HOSTNAME']?.trim() || 'bretta.io';
  if (
    !sitekey ||
    !secret ||
    sitekey === secret ||
    [sitekey, secret].some((key) => /^[123]x0{15}/.test(key))
  )
    return null;
  return { sitekey, secret, hostname, action: 'contact' };
}

export async function verifyContact(config: ReturnType<typeof configuration>, token: unknown) {
  if (!config) return 'unavailable';
  if (typeof token !== 'string' || !token.trim() || token.length > 2048) return 'invalid';
  try {
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
      body: new URLSearchParams({ secret: config.secret, response: token }),
    });
    if (!response.ok) return 'unavailable';
    const result = (await response.json()) as {
      success: boolean;
      hostname: string;
      action?: string;
      'error-codes'?: string[];
    };
    if (result.success === true)
      return result.hostname === config.hostname && result.action === config.action
        ? 'verified'
        : 'invalid';
    if (result['error-codes']?.includes('timeout-or-duplicate')) return 'expired';
    return result['error-codes']?.includes('invalid-input-response') ? 'invalid' : 'unavailable';
  } catch {
    return 'unavailable';
  }
}
