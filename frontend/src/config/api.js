const LOCALHOST_REGEX = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/i;

export const resolveApiConfig = (rawUrl, isProduction) => {
  const configuredUrl = String(rawUrl || '').trim();
  if (!configuredUrl) {
    return {
      baseURL: '',
      configError:
        'Frontend API URL is not configured (VITE_API_URL). Configure it in the deployment environment and redeploy.'
    };
  }

  try {
    const parsed = new URL(configuredUrl);
    if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) {
      throw new Error('URL must be an HTTP(S) URL without embedded credentials.');
    }

    if (parsed.search || parsed.hash) {
      throw new Error('URL must not contain a query string or fragment.');
    }

    if (isProduction && (parsed.protocol !== 'https:' || LOCALHOST_REGEX.test(parsed.origin))) {
      throw new Error('Production API URL must use HTTPS and cannot target localhost.');
    }

    const apiPath = parsed.pathname.replace(/\/+$/, '').replace(/(?:\/api)+$/i, '');
    if (apiPath && apiPath !== '/') {
      throw new Error('API URL must point to the service root or its /api path.');
    }
    parsed.pathname = '/api';

    return {
      baseURL: parsed.toString().replace(/\/+$/, ''),
      configError: ''
    };
  } catch (error) {
    return {
      baseURL: '',
      configError: `Invalid VITE_API_URL: ${error.message}`
    };
  }
};

export const buildEndpointPath = (baseURL = '', rawPath = '') => {
  const path = String(rawPath).trim();
  if (!path || /(^|\/)(undefined|null)(\/|$)/i.test(path)) {
    throw new Error(`Invalid API endpoint path: "${path}"`);
  }
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  if (
    String(baseURL).replace(/\/+$/, '').endsWith('/api') &&
    (normalizedPath === '/api' || normalizedPath.startsWith('/api/'))
  ) {
    return normalizedPath.slice(4) || '/';
  }
  return normalizedPath;
};

export const buildApiUrl = (baseURL = '', rawPath = '') => {
  const cleanBase = String(baseURL).trim().replace(/\/+$/, '');
  const endpointPath = buildEndpointPath(cleanBase, rawPath);
  return `${cleanBase}${endpointPath}`;
};
