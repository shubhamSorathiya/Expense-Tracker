import { SyncError } from './engine';
import type { Transport } from './engine';
import type { SyncRequest, SyncResponse } from './protocol';

/**
 * Talk to the Apps Script web app.
 *
 * `text/plain` is deliberate, not sloppiness: it keeps the request CORS-simple
 * so the browser skips the preflight OPTIONS call, which Apps Script web apps
 * do not answer. `redirect: follow` is also required — Apps Script serves the
 * real response from a googleusercontent.com redirect.
 */
export function appsScriptTransport(endpoint: string, timeoutMs = 30_000): Transport {
  return async (request: SyncRequest): Promise<SyncResponse> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    let response: Response;
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(request),
        signal: controller.signal,
      });
    } catch (error) {
      if ((error as Error).name === 'AbortError') {
        throw new SyncError('The Sheet took too long to answer.', 'timeout');
      }
      if (!navigator.onLine) {
        throw new SyncError('You are offline. Changes are saved here and will sync later.', 'offline');
      }
      throw new SyncError(
        'Could not reach the Sheet. Check the deployment is set to “Anyone”, and that the URL ends in /exec.',
        'unreachable',
      );
    } finally {
      clearTimeout(timer);
    }

    if (!response.ok) {
      throw new SyncError(`The Sheet replied with HTTP ${response.status}.`, `http_${response.status}`);
    }

    const text = await response.text();
    try {
      return JSON.parse(text) as SyncResponse;
    } catch {
      // Apps Script serves an HTML sign-in page when the deployment is
      // restricted, which is the single most common setup mistake.
      const looksLikeLogin = /<html/i.test(text) && /sign in|accounts\.google/i.test(text);
      throw new SyncError(
        looksLikeLogin
          ? 'The Sheet asked for a Google sign-in. Re-deploy with “Who has access: Anyone”.'
          : 'That URL did not return sync data. Check you copied the Web app /exec URL.',
        'bad_endpoint',
      );
    }
  };
}
