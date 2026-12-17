// The emailed manage link carries a token in the URL fragment (#t=…), which browsers never send to
// a server. One token covers every node of the owner's email address, so the overview and each
// node page share it. It is kept for this tab only and removed from the address bar.

const STORAGE_KEY = 'smv-manage'

/** Reads the token from the URL fragment (and stores it) or from this tab's storage. */
export function takeManageToken(): string {
  const fromHash = new URLSearchParams(window.location.hash.slice(1)).get('t')
  if (fromHash) {
    try {
      sessionStorage.setItem(STORAGE_KEY, fromHash)
    } catch {
      // Storage blocked: the token still works for this page view.
    }
    history.replaceState(history.state, '', window.location.pathname + window.location.search)
    return fromHash
  }
  try {
    return sessionStorage.getItem(STORAGE_KEY) ?? ''
  } catch {
    return ''
  }
}

export function forgetManageToken(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // ignore
  }
}

export const EXPIRED_LINK_MESSAGE =
  'Hallintalinkki on vanhentunut tai virheellinen. Pyydä uusi linkki.'
export const NO_LINK_MESSAGE = 'Tämä sivu avautuu sähköpostiin lähetetyllä hallintalinkillä.'
