// One place for every call to the API. It adds the CSRF header and turns
// error responses (Problem Details) into an ApiError the pages can show.

export type FieldErrors = Record<string, string>

export class ApiError extends Error {
  status: number
  fieldErrors: FieldErrors

  constructor(status: number, message: string, fieldErrors: FieldErrors = {}) {
    super(message)
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

function readCookie(name: string): string | undefined {
  const cookie = document.cookie.split('; ').find((c) => c.startsWith(name + '='))
  return cookie ? decodeURIComponent(cookie.substring(name.length + 1)) : undefined
}

// Asks the API for a new CSRF token. It arrives as the XSRF-TOKEN cookie.
export async function refreshCsrfToken(): Promise<void> {
  await fetch('/api/auth/csrf')
}

export async function api<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const method = options.method ?? 'GET'
  const headers: Record<string, string> = {}

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }

  // Anything that changes data must send the CSRF token back in a header.
  if (method !== 'GET') {
    if (!readCookie('XSRF-TOKEN')) await refreshCsrfToken()
    headers['X-XSRF-TOKEN'] = readCookie('XSRF-TOKEN') ?? ''
  }

  const response = await fetch(path, {
    method,
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  })

  if (response.status === 204) return undefined as T

  const data = await response.json().catch(() => null)

  if (!response.ok) {
    // Validation errors look like { errors: { costCode: ["Enter a cost code"] } }.
    const fieldErrors: FieldErrors = {}
    for (const [field, messages] of Object.entries(data?.errors ?? {})) {
      fieldErrors[field] = (messages as string[])[0]
    }
    throw new ApiError(response.status, data?.title ?? 'Something went wrong. Try again.', fieldErrors)
  }

  return data as T
}
