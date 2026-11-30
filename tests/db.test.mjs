import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';

test('attempt requests send an anonymous JWT and the session header without a Lawn secret', async () => {
 const originalEnv = { ...process.env };
 const originalFetch = globalThis.fetch;
 try {
  process.env.NEON_DATA_API_URL = 'https://database.example/rest/v1';
  delete process.env.LAWN_WRITE_SECRET;
  const requests = [];
  globalThis.fetch = async (url, init) => {
   requests.push({ url, init });
   if (String(url).endsWith('/auth/token/anonymous')) return Response.json({ token: 'anon-jwt', expires_at: Math.floor(Date.now() / 1000) + 900 });
   return Response.json([{ id: 'attempt-id' }]);
  };
  const source = ts.transpileModule(
   fs.readFileSync(new URL('../src/lib/db.ts', import.meta.url), 'utf8').replace("import 'server-only';", ''),
   { compilerOptions: { module: ts.ModuleKind.ESNext } }
  ).outputText;
  const { rest, attempts } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
  assert.deepEqual(await rest('roadwise_attempts', {
   method: 'POST', body: JSON.stringify({ session_id: 'session-id' })
  }, 'session-id'), [{ id: 'attempt-id' }]);
  await attempts('session-id');
  assert.equal(requests.length, 3);
  assert.equal(String(requests[0].url), 'https://database.example/auth/token/anonymous');
  assert.equal(requests[1].init.method, 'POST');
  for (const { url, init } of requests.slice(1)) {
   assert.ok(String(url).startsWith('https://database.example/rest/v1/roadwise_attempts'));
   assert.equal(init.headers.Authorization, 'Bearer anon-jwt');
   assert.equal(init.headers.apikey, undefined);
   assert.equal(init.headers['x-roadwise-session'], 'session-id');
   assert.equal('x-lawn-secret' in init.headers, false);
  }
 } finally {
  globalThis.fetch = originalFetch;
  for (const key of ['NEON_DATA_API_URL', 'LAWN_WRITE_SECRET']) {
   if (originalEnv[key] === undefined) delete process.env[key];
   else process.env[key] = originalEnv[key];
  }
 }
});
