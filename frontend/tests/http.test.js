import test from 'node:test';
import assert from 'node:assert/strict';
import { requestHttp } from '../src/api/http.js';

test('Axios request sends authorization, status change, and parses JSON', async () => {
  const result = await requestHttp('https://backend.example/api/v1/orders/uji/status', 'demo-token', {
    method: 'PATCH',
    body: JSON.stringify({ status: 'Dicuci' }),
    adapter: async (config) => {
      assert.equal(config.method, 'patch');
      assert.equal(config.headers.Authorization, 'Bearer demo-token');
      assert.equal(JSON.parse(config.data).status, 'Dicuci');
      return { status: 200, headers: { 'content-type': 'application/json' }, data: '{"data":{"status":"Dicuci"}}' };
    }
  });
  assert.equal(result.data.status, 'Dicuci');
});

test('Axios preserves CSV blobs and reads structured errors from download requests', async () => {
  const csv = new Blob(['no_order,total\nDEMO,10000'], { type: 'text/csv' });
  const result = await requestHttp('https://backend.example/export', 'demo', {
    responseType: 'blob',
    adapter: async () => ({ status: 200, headers: { 'content-type': 'text/csv' }, data: csv })
  });
  assert.equal(await result.text(), await csv.text());
  await assert.rejects(requestHttp('https://backend.example/export', 'demo', {
    responseType: 'blob',
    adapter: async () => ({ status: 403, headers: { 'content-type': 'application/json' }, data: new Blob(['{"message":"Owner diperlukan"}']) })
  }), error => error.status === 403 && error.message === 'Owner diperlukan');
});
