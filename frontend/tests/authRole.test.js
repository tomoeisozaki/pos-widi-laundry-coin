import { test } from 'node:test';
import assert from 'node:assert/strict';
import { homeForRole, resolveRole } from '../src/lib/authRole.js';

test('app_metadata.role diprioritaskan di atas user_metadata yang bisa diubah klien', () => {
  assert.equal(resolveRole({
    email: 'kasir@example.com',
    app_metadata: { role: 'kasir' },
    user_metadata: { role: 'owner' }
  }), 'kasir');

  assert.equal(resolveRole({
    email: 'owner@example.com',
    app_metadata: { role: 'owner' },
    user_metadata: { role: 'kasir' }
  }), 'owner');
});

test('jatuh ke user_metadata.role lalu email bila app_metadata kosong', () => {
  assert.equal(resolveRole({ email: 'a@example.com', user_metadata: { role: 'owner' } }), 'owner');
  assert.equal(resolveRole({ email: 'owner@example.com' }), 'owner');
  assert.equal(resolveRole({ email: 'kasir@example.com' }), 'kasir');
  assert.equal(resolveRole(null), 'kasir');
});

test('homeForRole mengarahkan tiap role ke halaman awalnya', () => {
  assert.equal(homeForRole('owner'), '/laporan');
  assert.equal(homeForRole('kasir'), '/kasir');
  assert.equal(homeForRole('lainnya'), '/kasir');
});
