import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeRequests } from './requestState.js';

const req = (status, extra = {}) => ({ status, error: null, retry: () => {}, ...extra });

test('one failed request makes the whole screen an error, with that error', () => {
  const error = new Error('Cannot reach the server.');
  const merged = mergeRequests(req('ready'), req('error', { error }));
  assert.equal(merged.status, 'error');
  assert.equal(merged.error, error);
});

test('still loading while any request is loading', () => {
  assert.equal(mergeRequests(req('ready'), req('loading')).status, 'loading');
  assert.equal(mergeRequests(req('loading'), req('empty')).status, 'loading');
});

test('the first request decides empty or ready: a room with no bookings is still ready', () => {
  assert.equal(mergeRequests(req('ready'), req('empty')).status, 'ready');
  assert.equal(mergeRequests(req('empty'), req('ready')).status, 'empty');
});

test('retry repeats every request', () => {
  let count = 0;
  mergeRequests(req('error', { retry: () => count++ }), req('ready', { retry: () => count++ })).retry();
  assert.equal(count, 2);
});
