import test from 'node:test';
import assert from 'node:assert/strict';
import { OWNER_PIN_FALLBACK, defaultOwnerPin } from '../src/config/defaults.js';

test('owner PIN default comes from env only when it is exactly 6 characters', () => {
  const previous = process.env.OWNER_PIN;
  try {
    process.env.OWNER_PIN = '123456';
    assert.equal(defaultOwnerPin(), '123456');

    process.env.OWNER_PIN = '1234';
    assert.equal(defaultOwnerPin(), OWNER_PIN_FALLBACK);

    process.env.OWNER_PIN = '12a456';
    assert.equal(defaultOwnerPin(), OWNER_PIN_FALLBACK);

    delete process.env.OWNER_PIN;
    assert.equal(defaultOwnerPin(), '123456');
  } finally {
    if (previous === undefined) delete process.env.OWNER_PIN;
    else process.env.OWNER_PIN = previous;
  }
});
