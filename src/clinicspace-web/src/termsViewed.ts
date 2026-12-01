// Remembers, for this browser tab, that the user has opened the terms and conditions page.
// The new request form only enables Submit once the terms have been opened AND the box is ticked.
const key = 'clinicspace.termsViewed'

export function markTermsViewed() {
  try { sessionStorage.setItem(key, 'yes') } catch { /* storage unavailable: ignore */ }
}

export function hasViewedTerms(): boolean {
  try { return sessionStorage.getItem(key) === 'yes' } catch { return false }
}

export function clearTermsViewed() {
  try { sessionStorage.removeItem(key) } catch { /* ignore */ }
}
