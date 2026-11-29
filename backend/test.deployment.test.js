const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');

process.env.NODE_ENV = 'test';
process.env.FRONTEND_URL = 'https://knowora.vercel.app';
process.env.ALLOWED_ORIGINS = 'https://knowora-*.vercel.app';

const app = require('./src/app');

let server;
let baseUrl;

before(async () => {
  server = await new Promise((resolve) => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test('health is unhealthy until MongoDB is connected', async () => {
  const response = await fetch(`${baseUrl}/api/health`);

  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), {
    status: 'unhealthy',
    service: 'knowora-backend'
  });
});

test('root responds with the backend health status', async () => {
  const response = await fetch(`${baseUrl}/`);

  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), {
    status: 'unhealthy',
    service: 'knowora-backend'
  });
});

test('CORS allows configured Vercel previews and rejects other origins', async () => {
  const allowedOrigin = 'https://knowora-preview.vercel.app';
  const preflight = await fetch(`${baseUrl}/api/documents/upload`, {
    method: 'OPTIONS',
    headers: {
      Origin: allowedOrigin,
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'authorization,content-type'
    }
  });

  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('access-control-allow-origin'), allowedOrigin);
  assert.match(preflight.headers.get('access-control-allow-headers'), /authorization/i);
  assert.equal(preflight.headers.get('access-control-allow-credentials'), null);

  const rejected = await fetch(`${baseUrl}/api/documents/upload`, {
    method: 'OPTIONS',
    headers: {
      Origin: 'https://unapproved.example',
      'Access-Control-Request-Method': 'POST'
    }
  });
  assert.equal(rejected.status, 403);
  assert.equal(rejected.headers.get('access-control-allow-origin'), null);
});
