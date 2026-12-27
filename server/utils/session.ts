import type { DecodedIdToken } from 'firebase-admin/auth'
import type { H3Event } from 'h3'
import { getUserById } from './db'

const COOKIE = 'cs_firebase_session'
const SESSION_MS = 5 * 24 * 60 * 60 * 1000
const isProd = process.env.NODE_ENV === 'production'

const invalidAuth = (error: unknown) => {
  const code = typeof error === 'object' && error && 'code' in error ? String(error.code) : ''
  return [
    'auth/argument-error', 'auth/invalid-id-token', 'auth/id-token-expired', 'auth/id-token-revoked',
    'auth/invalid-session-cookie', 'auth/session-cookie-expired', 'auth/session-cookie-revoked',
    'auth/user-disabled', 'auth/user-not-found',
  ].includes(code)
}

export function assertSameOrigin(event: H3Event) {
  const origin = getRequestHeader(event, 'origin')
  const expected = getRequestURL(event, { xForwardedHost: true, xForwardedProto: true }).origin
  if (!origin || origin !== expected) {
    throw createError({ statusCode: 403, statusMessage: 'Origem da requisição não permitida.' })
  }
}

export async function startSession(event: H3Event, token: string) {
  let identity: DecodedIdToken
  let cookie: string
  try {
    identity = await getAdminAuth().verifyIdToken(token, true)
    if (!identity.auth_time || Date.now() / 1000 - identity.auth_time > 300) {
      throw createError({ statusCode: 401, statusMessage: 'Entre novamente para iniciar a sessão.' })
    }
    cookie = await getAdminAuth().createSessionCookie(token, { expiresIn: SESSION_MS })
  } catch (error) {
    if (invalidAuth(error)) throw createError({ statusCode: 401, statusMessage: 'Sessão inválida. Entre novamente.' })
    throw error
  }
  setCookie(event, COOKIE, cookie, {
    httpOnly: true, sameSite: 'lax', secure: isProd, path: '/', maxAge: SESSION_MS / 1000,
  })
  return identity
}

export function endSession(event: H3Event) {
  deleteCookie(event, COOKIE, { path: '/', httpOnly: true, sameSite: 'lax', secure: isProd })
}

export async function getSessionIdentity(event: H3Event): Promise<DecodedIdToken | null> {
  const cookie = getCookie(event, COOKIE)
  if (!cookie) return null
  try {
    return await getAdminAuth().verifySessionCookie(cookie, true)
  } catch (error) {
    if (invalidAuth(error)) return null
    throw error
  }
}

export async function getSessionUser(event: H3Event) {
  const identity = await getSessionIdentity(event)
  return identity ? getUserById(identity.uid) : null
}

export async function requireUser(event: H3Event) {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(getMethod(event))) assertSameOrigin(event)
  const user = await getSessionUser(event)
  if (!user) throw createError({ statusCode: 401, statusMessage: 'Faça login para continuar.' })
  return user
}

export const clientIp = (event: H3Event) => getRequestIP(event, { xForwardedFor: true }) || 'ip-desconhecido'
