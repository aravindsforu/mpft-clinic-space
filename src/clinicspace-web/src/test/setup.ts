// Runs before every test file.
import '@testing-library/jest-dom/vitest' // adds checks like toBeDisabled() and toBeInTheDocument()
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

afterEach(() => {
  cleanup()                 // remove whatever the test rendered
  sessionStorage.clear()    // forget form drafts and "terms viewed" between tests
  vi.unstubAllGlobals()     // put the real fetch back
})
