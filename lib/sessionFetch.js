export const SESSION_INVALID_EVENT = 'pathshala:session-invalid';
const TOKEN_KEY = 'jainPathshalaToken';

// Preserve the fetch response for the caller, but let the app handle an invalid session centrally.
export async function sessionFetch(url, options) {
  const authorization = new Headers(options?.headers).get('Authorization');
  const token = authorization?.startsWith('Bearer ') ? authorization.slice(7) : null;
  const response = await fetch(url, options);

  if (response.status !== 401 || !token) return response;

  // Changing a password also returns 401 when the current password is wrong.
  if (String(url).split('?')[0] === '/api/change-password') {
    const data = await response.clone().json().catch(() => ({}));
    if (data.error === 'Incorrect') return response;
  }

  // An old request must never log out a newly signed-in or switched session.
  if (localStorage.getItem(TOKEN_KEY) === token) {
    window.dispatchEvent(new Event(SESSION_INVALID_EVENT));
  }
  return response;
}
