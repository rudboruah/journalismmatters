export const TOKEN_KEY = 'jm_desk_token'

/** Dispatched on `window` whenever the API rejects the stored token. */
export const UNAUTHORIZED_EVENT = 'jm:desk-unauthorized'

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token)
}

export function clearToken(): void {
  try {
    localStorage.removeItem(TOKEN_KEY)
  } catch {
    /* storage unavailable; nothing to clear */
  }
}

export function isAuthenticated(): boolean {
  return Boolean(getToken())
}
