import axios from 'axios';

// In-flight GET request deduplication cache
const inFlightGetRequests = new Map();

function getRequestDeduplicationKey(config) {
  const method = (config.method || 'get').toLowerCase();
  if (method !== 'get' && method !== 'head') return null;
  const url = config.url || '';
  const params = config.params ? JSON.stringify(config.params) : '';
  return `${method}:${url}:${params}`;
}

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api',
  timeout: 15000, // 15-second timeout to prevent indefinite hangs
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request Interceptor: Attach Bearer token when present & deduplicate concurrent GETs
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    // Concurrent GET deduplication
    const dedupKey = getRequestDeduplicationKey(config);
    if (dedupKey && inFlightGetRequests.has(dedupKey)) {
      // Return the existing pending promise
      return inFlightGetRequests.get(dedupKey);
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Helper to determine if an error is eligible for safe retry
function isRetryableError(error, config) {
  const method = (config?.method || 'get').toLowerCase();
  // Strictly only retry read-only safe idempotent methods
  if (method !== 'get' && method !== 'head') {
    return false;
  }

  // Max 2 retries (total 3 attempts)
  if ((config.__retryCount || 0) >= 2) {
    return false;
  }

  // Network disconnection, HTTP/2 ping failure, or timeout
  if (!error.response) {
    return true; // e.g. ERR_NETWORK, ECONNABORTED, ERR_HTTP2_PING_FAILED, ERR_CONNECTION_RESET
  }

  const status = error.response.status;
  // Transient server errors or rate limiting
  if (status === 429 || status === 502 || status === 503 || status === 504) {
    return true;
  }

  // Never retry client errors (400, 401, 403, 404, etc.) or persistent 500
  return false;
}

// Calculate backoff delay with jitter
function calculateBackoffDelay(retryCount, retryAfterHeader) {
  if (retryAfterHeader) {
    const seconds = parseInt(retryAfterHeader, 10);
    if (!isNaN(seconds) && seconds > 0 && seconds <= 10) {
      return seconds * 1000;
    }
  }
  // Exponential backoff: ~500ms for attempt 1, ~1200ms for attempt 2, plus random jitter
  const baseDelay = 400 * Math.pow(2, retryCount);
  const jitter = Math.random() * 200;
  return Math.min(baseDelay + jitter, 3000);
}

// Response Interceptor: Handle 401 Unauthorized, parse Blob error payloads & controlled retry
api.interceptors.response.use(
  (response) => {
    const dedupKey = getRequestDeduplicationKey(response.config);
    if (dedupKey) {
      inFlightGetRequests.delete(dedupKey);
    }
    return response;
  },
  async (error) => {
    const config = error.config;
    if (config) {
      const dedupKey = getRequestDeduplicationKey(config);
      if (dedupKey) {
        inFlightGetRequests.delete(dedupKey);
      }
    }

    // If error response data is a Blob (common when downloading binary endpoints), parse into JSON
    if (error.response?.data instanceof Blob) {
      try {
        const text = await error.response.data.text();
        const json = JSON.parse(text);
        error.response.data = json;
        if (json.message) {
          error.message = json.message;
        }
      } catch (_) {
        // Blob is not JSON; preserve original response data
      }
    }

    // Controlled retry for eligible transient read-only errors
    if (config && isRetryableError(error, config)) {
      config.__retryCount = (config.__retryCount || 0) + 1;
      const retryAfter = error.response?.headers?.['retry-after'];
      const delay = calculateBackoffDelay(config.__retryCount, retryAfter);

      await new Promise((resolve) => setTimeout(resolve, delay));
      return api(config);
    }

    // Clean 401 Unauthorized handling
    if (error.response && error.response.status === 401) {
      localStorage.removeItem('token');
      window.dispatchEvent(new Event('auth:unauthorized'));
    }

    return Promise.reject(error);
  }
);

export default api;
