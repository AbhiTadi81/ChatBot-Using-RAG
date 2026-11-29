import axios from 'axios';

const RAW_ENV_URL = (import.meta.env.VITE_API_URL || '').trim();
const IS_PROD = import.meta.env.PROD;
const LOCALHOST_REGEX = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/i;

const resolveApiConfig = () => {
  if (!RAW_ENV_URL) {
    if (IS_PROD) {
      return {
        baseURL: '',
        configError:
          'Frontend API URL is not configured (VITE_API_URL). Configure VITE_API_URL in Vercel Environment Variables and redeploy.'
      };
    }
    return { baseURL: '/api', configError: '' };
  }

  const normalized = RAW_ENV_URL.replace(/\/+$/, '');

  if (IS_PROD && LOCALHOST_REGEX.test(normalized)) {
    return {
      baseURL: '',
      configError:
        'Invalid production configuration: VITE_API_URL cannot point to localhost in a deployed build. Update VITE_API_URL in Vercel Environment Variables to your public HTTPS backend URL and redeploy.'
    };
  }

  if (normalized === '/api' || normalized.startsWith('/')) {
    return { baseURL: normalized || '/api', configError: '' };
  }

  try {
    const parsed = new URL(normalized);
    if (parsed.pathname === '' || parsed.pathname === '/') {
      parsed.pathname = '/api';
    }
    return {
      baseURL: parsed.toString().replace(/\/+$/, ''),
      configError: ''
    };
  } catch {
    return {
      baseURL: '',
      configError: `Invalid VITE_API_URL format: "${RAW_ENV_URL}". Expected an https:// URL ending in /api.`
    };
  }
};

const { baseURL: API_BASE_URL, configError: API_CONFIG_ERROR } = resolveApiConfig();

if (API_CONFIG_ERROR) {
  console.error(`[Knowora Config Error] ${API_CONFIG_ERROR}`);
}

const buildEndpointPath = (rawPath = '') => {
  const path = String(rawPath).trim();
  if (!path || /(^|\/)(undefined|null)(\/|$)/i.test(path)) {
    throw new Error(`Invalid API endpoint path: "${path}"`);
  }
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  if (API_BASE_URL.endsWith('/api') && (normalizedPath === '/api' || normalizedPath.startsWith('/api/'))) {
    return normalizedPath.slice(4) || '/';
  }
  return normalizedPath;
};

const formatApiError = (error, targetUrl = API_BASE_URL) => {
  if (API_CONFIG_ERROR) {
    return API_CONFIG_ERROR;
  }

  if (error?.code === 'ECONNABORTED' || error?.name === 'TimeoutError' || /timeout/i.test(error?.message || '')) {
    return 'Request timed out while waiting for the backend server. The server may be waking up — please retry.';
  }

  if (!error?.response) {
    return `Unable to reach the backend API (${targetUrl}). Verify the backend service is live, uses HTTPS, and permits this domain via CORS.`;
  }

  const contentType = error.response.headers?.['content-type'] || '';
  if (typeof contentType === 'string' && contentType.includes('text/html')) {
    return `Received HTML instead of JSON from ${targetUrl}. Verify VITE_API_URL points directly to your backend /api endpoint.`;
  }

  const status = error.response.status;
  if ([502, 503, 504].includes(status)) {
    return 'The backend or AI service is temporarily unavailable. Please wait a moment and try again.';
  }

  return error.response.data?.message || error.message || 'An unexpected request error occurred.';
};

const api = axios.create({
  baseURL: API_BASE_URL || undefined,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Request interceptor to attach JWT token & validate endpoint construction
api.interceptors.request.use(
  (config) => {
    if (API_CONFIG_ERROR) {
      return Promise.reject(new Error(API_CONFIG_ERROR));
    }

    if (config.url && !/^https?:\/\//i.test(config.url)) {
      config.url = buildEndpointPath(config.url);
    }

    const token = localStorage.getItem('beyond_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to classify network/CORS/timeout failures & handle expired sessions cleanly
api.interceptors.response.use(
  (response) => {
    const contentType = response.headers?.['content-type'] || '';
    if (
      response.config?.responseType !== 'blob' &&
      typeof contentType === 'string' &&
      contentType.includes('text/html')
    ) {
      const htmlErr = new Error(
        `Received HTML instead of JSON from ${API_BASE_URL}. Verify VITE_API_URL points to your hosted backend /api endpoint.`
      );
      return Promise.reject(htmlErr);
    }
    return response;
  },
  (error) => {
    if (!error.response || [502, 503, 504].includes(error.response?.status)) {
      error.message = formatApiError(error);
    }

    const reqUrl = error.config?.url || '';
    const isCredentialAttempt = reqUrl.includes('/auth/login') || reqUrl.includes('/auth/register');

    if (error.response && error.response.status === 401 && !isCredentialAttempt) {
      if (localStorage.getItem('beyond_token')) {
        localStorage.removeItem('beyond_token');
        localStorage.removeItem('beyond_user');
        const publicPaths = ['/login', '/register', '/forgot-password', '/reset-password', '/verify-otp', '/'];
        if (!publicPaths.includes(window.location.pathname)) {
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(error);
  }
);

export default api;
export { API_BASE_URL, API_CONFIG_ERROR, formatApiError };
