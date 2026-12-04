import assert from 'node:assert/strict';
import test from 'node:test';
import { buildApiUrl, buildEndpointPath, resolveApiConfig } from './api.js';

test('requires a configured API URL', () => {
  assert.match(resolveApiConfig('', true).configError, /VITE_API_URL/);
});

test('normalizes root, trailing slash, and repeated /api segments', () => {
  assert.equal(resolveApiConfig('https://api.example.test/', true).baseURL, 'https://api.example.test/api');
  assert.equal(resolveApiConfig('https://api.example.test/api///', true).baseURL, 'https://api.example.test/api');
  assert.equal(resolveApiConfig('https://api.example.test/api/api', true).baseURL, 'https://api.example.test/api');
});

test('rejects insecure production URLs, embedded credentials, and unexpected paths', () => {
  assert.match(resolveApiConfig('http://api.example.test/api', true).configError, /HTTPS/);
  assert.match(resolveApiConfig('https://localhost:5000/api', true).configError, /localhost/);
  assert.match(resolveApiConfig('https://user:pass@api.example.test/api', true).configError, /credentials/);
  assert.match(resolveApiConfig('https://api.example.test/v1/api', true).configError, /service root/);
});

test('allows an explicit HTTP localhost URL in development', () => {
  assert.equal(
    resolveApiConfig('http://localhost:5000/api', false).baseURL,
    'http://localhost:5000/api'
  );
});

test('normalizes endpoint paths, collapses duplicate /api, and rejects invalid segments', () => {
  assert.equal(
    buildApiUrl('https://api.example.test/api', '/api/auth/login'),
    'https://api.example.test/api/auth/login'
  );
  assert.equal(
    buildEndpointPath('https://api.example.test/api', 'chat/stream'),
    '/chat/stream'
  );
  assert.throws(
    () => buildEndpointPath('https://api.example.test/api', '/conversations/undefined'),
    /Invalid API endpoint path/
  );
});
