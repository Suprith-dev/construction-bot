import { API_BASE } from '../lib/utils';

/**
 * Enterprise Fetch Client
 * A centralized API client to mimic Axios interceptors natively.
 * Handles auto-credentials, standardized JSON parsing, and global error throwing.
 */
class ApiClient {
  constructor(baseURL) {
    this.baseURL = baseURL;
  }

  async request(endpoint, options = {}) {
    const url = `${this.baseURL}${endpoint}`;
    
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000); // 30s timeout

    // Default config to automatically include cookies/credentials
    const config = {
      credentials: 'include',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      ...options,
    };

    // If FormData is passed, browser sets Content-Type automatically with boundary.
    if (options.body instanceof FormData) {
      delete config.headers['Content-Type'];
    } else if (options.body && typeof options.body === 'object') {
      config.body = JSON.stringify(options.body);
    }

    try {
      const response = await fetch(url, config);
      clearTimeout(timeoutId);
      const data = await response.json().catch(() => null);

      if (!response.ok) {
        // Global error interceptor
        if (response.status === 401 || response.status === 403) {
          // Standardize session expiry event
          window.dispatchEvent(new CustomEvent('api:unauthorized'));
        }
        const errMsg = data?.error || data?.message || 'An unexpected error occurred.';
        throw {
          status: response.status,
          success: false,
          error: errMsg,
          message: errMsg,
          raw: data
        };
      }

      return data;
    } catch (error) {
      clearTimeout(timeoutId);
      if (error.name === 'AbortError') {
        throw { status: 408, success: false, error: 'Request timed out. Please try again.', message: 'Request timed out. Please try again.' };
      }
      // Re-throw standardized error object
      if (error.status) throw error;
      const errMsg = error.message || 'Network error or server is down.';
      throw {
        status: 500,
        success: false,
        error: errMsg,
        message: errMsg
      };
    }
  }

  get(endpoint, options = {}) {
    return this.request(endpoint, { ...options, method: 'GET' });
  }

  post(endpoint, body, options = {}) {
    return this.request(endpoint, { ...options, method: 'POST', body });
  }

  put(endpoint, body, options = {}) {
    return this.request(endpoint, { ...options, method: 'PUT', body });
  }

  delete(endpoint, options = {}) {
    return this.request(endpoint, { ...options, method: 'DELETE' });
  }
}

export const api = new ApiClient(API_BASE);
