// All business operations go to the Java server. No records are stored in the browser.
let csrfToken = null;
export function setCsrf(token) { csrfToken = token; }

export async function api(path, method = 'GET', data) {
    const headers = { Accept: 'application/json' };
    if (data !== undefined) headers['Content-Type'] = 'application/json';
    if (!['GET', 'HEAD'].includes(method) && csrfToken) headers['X-CSRF-Token'] = csrfToken;
    const response = await fetch('/api' + path, {
        method, headers, credentials: 'same-origin',
        body: data === undefined ? undefined : JSON.stringify(data)
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
        const error = new Error(result.message || 'Request failed (' + response.status + ').');
        error.status = response.status;
        if (response.status === 401 && path !== '/auth/login' && path !== '/auth/me') {
            window.dispatchEvent(new Event('session-expired'));
        }
        throw error;
    }
    return result;
}

export function params(values) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(values)) {
        if (value !== '' && value !== null && value !== undefined) query.set(key, value);
    }
    return query.size ? '?' + query.toString() : '';
}
