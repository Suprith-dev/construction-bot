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
    
    // Default config to automatically include cookies/credentials
    const config = {
      credentials: 'include',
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
      const data = await response.json().catch(() => null);

      if (!response.ok) {
        // Global error interceptor
        if (response.status === 401 || response.status === 403) {
          // Standardize session expiry event
          window.dispatchEvent(new CustomEvent('api:unauthorized'));
        }
        throw {
          status: response.status,
          success: false,
          error: data?.error || data?.message || 'An unexpected error occurred.',
          raw: data
        };
      }

      return data;
    } catch (error) {
      // Re-throw standardized error object
      if (error.status) throw error;
      throw {
        status: 500,
        success: false,
        error: error.message || 'Network error or server is down.'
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
