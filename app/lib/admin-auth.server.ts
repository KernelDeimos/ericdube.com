// Admin authentication via the Coherent Constructs OIDC provider, ported from
// the OnlineHolidayCard implementation (/sync/code/2026-12-23_qr-cards) to
// React Router resource routes. Only the comment-moderation admin is gated; the
// public site is untouched.
//
// Flow: authorization code + PKCE (S256) -> token -> userinfo, then an
// allow-list check on the email claim. No JWT/JWKS dependency — the email is
// read from the userinfo endpoint over TLS with the freshly-issued token.
// Sessions are a signed (HMAC-SHA256) cookie, no server store. Everything is a
// no-op unless the OIDC env is configured, so the app is safe (admin simply
// unavailable) by default.
//
// Configure on the server (secrets -> systemd EnvironmentFile, never git):
//   ADMIN_OIDC_ISSUER         (default https://authentication.coherentconstructs.com)
//   ADMIN_OIDC_CLIENT_ID
//   ADMIN_OIDC_CLIENT_SECRET
//   ADMIN_OIDC_REDIRECT_URI   (e.g. https://ericdube.com/auth/callback)
//   ADMIN_SESSION_SECRET      (random, long)
//   ADMIN_EMAILS              (comma-separated allow-list)
import { createHmac, randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { redirect } from 'react-router';

const ISSUER = (process.env.ADMIN_OIDC_ISSUER || 'https://authentication.coherentconstructs.com').replace(/\/+$/, '');
const CLIENT_ID = process.env.ADMIN_OIDC_CLIENT_ID || '';
const CLIENT_SECRET = process.env.ADMIN_OIDC_CLIENT_SECRET || '';
const REDIRECT_URI = process.env.ADMIN_OIDC_REDIRECT_URI || '';
const SESSION_SECRET = process.env.ADMIN_SESSION_SECRET || '';
const ADMIN_EMAILS = new Set(
  (process.env.ADMIN_EMAILS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
);

export const authConfigured = !!(CLIENT_ID && CLIENT_SECRET && REDIRECT_URI && SESSION_SECRET && ADMIN_EMAILS.size);

const LOGIN_COOKIE = 'ed_oidc'; // transient: state + PKCE verifier, during login
const SESSION_COOKIE = 'ed_sess'; // the admin session
const SESSION_TTL = 12 * 3600; // seconds
const LOGIN_TTL = 10 * 60;

// --- signed cookie values ---
function sign(obj: unknown): string {
  const body = Buffer.from(JSON.stringify(obj)).toString('base64url');
  const mac = createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return `${body}.${mac}`;
}
function unsign<T>(value: string | undefined): T | null {
  if (!value || !value.includes('.')) return null;
  const [body, mac] = value.split('.');
  const expected = createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  const a = Buffer.from(mac);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const obj = JSON.parse(Buffer.from(body, 'base64url').toString()) as any;
    if (typeof obj.exp === 'number' && obj.exp < Math.floor(Date.now() / 1000)) return null;
    return obj as T;
  } catch {
    return null;
  }
}

function readCookie(request: Request, name: string): string | undefined {
  const raw = request.headers.get('cookie');
  if (!raw) return undefined;
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i > -1 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return undefined;
}
function isHttps(request: Request): boolean {
  const xf = request.headers.get('x-forwarded-proto');
  if (xf) return xf.split(',')[0].trim() === 'https';
  return new URL(request.url).protocol === 'https:';
}
function cookieHeader(request: Request, name: string, value: string, maxAge: number): string {
  const secure = isHttps(request) ? '; Secure' : '';
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

// --- OIDC discovery (cached) ---
type Endpoints = { authorization: string; token: string; userinfo: string };
let endpoints: Endpoints | null = null;
async function discover(): Promise<Endpoints> {
  if (endpoints) return endpoints;
  const fallback: Endpoints = {
    authorization: `${ISSUER}/authorize`,
    token: `${ISSUER}/token`,
    userinfo: `${ISSUER}/userinfo`,
  };
  try {
    const r = await fetch(`${ISSUER}/.well-known/openid-configuration`);
    if (r.ok) {
      const d = (await r.json()) as Record<string, string>;
      endpoints = {
        authorization: d.authorization_endpoint || fallback.authorization,
        token: d.token_endpoint || fallback.token,
        userinfo: d.userinfo_endpoint || fallback.userinfo,
      };
      return endpoints;
    }
  } catch {
    /* fall through to conventional paths */
  }
  endpoints = fallback;
  return endpoints;
}

// --- session ---
type Session = { email: string; exp: number };
export function currentAdmin(request: Request): string | null {
  if (!authConfigured) return null;
  const s = unsign<Session>(readCookie(request, SESSION_COOKIE));
  return s && ADMIN_EMAILS.has(s.email.toLowerCase()) ? s.email : null;
}

// Begin login: set the transient PKCE/state cookie and redirect to the IdP.
export async function startLogin(request: Request): Promise<Response> {
  if (!authConfigured) throw new Response('Admin authentication is not configured.', { status: 503 });
  const state = randomBytes(16).toString('base64url');
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  const ep = await discover();
  const url = new URL(ep.authorization);
  url.search = new URLSearchParams({
    response_type: 'code',
    client_id: CLIENT_ID,
    redirect_uri: REDIRECT_URI,
    scope: 'openid email',
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  }).toString();
  return redirect(url.toString(), {
    headers: {
      'Set-Cookie': cookieHeader(
        request,
        LOGIN_COOKIE,
        sign({ state, verifier, exp: Math.floor(Date.now() / 1000) + LOGIN_TTL }),
        LOGIN_TTL
      ),
    },
  });
}

// Handle the IdP redirect back: exchange code, read email, set the session.
export async function handleCallback(request: Request): Promise<Response> {
  if (!authConfigured) throw new Response('Admin authentication is not configured.', { status: 503 });
  const clearLogin = cookieHeader(request, LOGIN_COOKIE, '', 0);
  const fail = (msg: string, code = 400) => new Response(msg, { status: code, headers: { 'Set-Cookie': clearLogin } });

  const login = unsign<{ state: string; verifier: string }>(readCookie(request, LOGIN_COOKIE));
  if (!login) return fail('Login expired or invalid. Start again at /auth/login.');
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  if (!code || url.searchParams.get('state') !== login.state) return fail('Login state mismatch. Try again.');

  try {
    const ep = await discover();
    const tok = await fetch(ep.token, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: REDIRECT_URI,
        client_id: CLIENT_ID,
        client_secret: CLIENT_SECRET,
        code_verifier: login.verifier,
      }),
    });
    if (!tok.ok) return fail('Token exchange failed.', 502);
    const { access_token } = (await tok.json()) as { access_token?: string };
    if (!access_token) return fail('No access token returned.', 502);
    const ui = await fetch(ep.userinfo, { headers: { authorization: `Bearer ${access_token}` } });
    if (!ui.ok) return fail('Could not read your profile from the provider.', 502);
    const info = (await ui.json()) as { email?: string; email_verified?: boolean };
    const email = (info.email || '').toLowerCase();
    if (!email || info.email_verified === false || !ADMIN_EMAILS.has(email)) {
      return fail('That account is not permitted here.', 403);
    }
    const session = sign({ email, exp: Math.floor(Date.now() / 1000) + SESSION_TTL } satisfies Session);
    const headers = new Headers();
    headers.append('Set-Cookie', clearLogin);
    headers.append('Set-Cookie', cookieHeader(request, SESSION_COOKIE, session, SESSION_TTL));
    headers.set('Location', '/pages/moderate');
    return new Response(null, { status: 302, headers });
  } catch (e) {
    console.error('[admin-auth]', e instanceof Error ? e.message : e);
    return fail('Sign-in failed. Try again.', 502);
  }
}

export function logout(request: Request): Response {
  return redirect('/', { headers: { 'Set-Cookie': cookieHeader(request, SESSION_COOKIE, '', 0) } });
}

// For a gated loader/action: returns the admin email, or throws a redirect to
// login (or a 503 if auth isn't configured on this server).
export function requireAdmin(request: Request): string {
  if (!authConfigured) throw new Response('Admin authentication is not configured on this server.', { status: 503 });
  const email = currentAdmin(request);
  if (!email) throw redirect('/auth/login');
  return email;
}
