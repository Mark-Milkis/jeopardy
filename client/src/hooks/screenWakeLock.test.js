import assert from 'node:assert/strict';
import test from 'node:test';
import { setImmediate as flush } from 'node:timers/promises';
import { keepScreenAwake } from './screenWakeLock.ts';

class Sentinel extends EventTarget {
  released = false;
  async release() {
    if (this.released) return;
    this.released = true;
    this.dispatchEvent(new Event('release'));
  }
}

function mockBrowser(t) {
  globalThis.document = new EventTarget();
  document.visibilityState = 'visible';
  const request = t.mock.fn(async () => new Sentinel());
  navigator.wakeLock = { request };
  t.after(() => {
    delete navigator.wakeLock;
    delete globalThis.document;
  });
  return request;
}

function visibility(state) {
  document.visibilityState = state;
  document.dispatchEvent(new Event('visibilitychange'));
}

test('acquires once after StrictMode replay and renews after hiding or OS release', async t => {
  const request = mockBrowser(t);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const cleanupFirstMount = keepScreenAwake();
  cleanupFirstMount();
  const stop = keepScreenAwake();
  await flush();
  assert.equal(request.mock.callCount(), 1);
  assert.deepEqual(request.mock.calls[0].arguments, ['screen']);
  const first = await request.mock.calls[0].result;
  visibility('hidden');
  assert.ok(first.released);
  assert.equal(request.mock.callCount(), 1);

  visibility('visible');
  await flush();
  assert.equal(request.mock.callCount(), 2);
  const second = await request.mock.calls[1].result;
  await second.release();
  t.mock.timers.tick(1000);
  await flush();
  assert.equal(request.mock.callCount(), 3);
  const third = await request.mock.calls[2].result;
  stop();
  assert.ok(third.released);
  visibility('visible');
  document.dispatchEvent(new Event('pointerdown'));
  t.mock.timers.tick(5000);
  assert.equal(request.mock.callCount(), 3);
});

test('waits for visibility and retries denied requests on input without flooding the browser', async t => {
  const request = mockBrowser(t);
  const deny = async () => { throw new DOMException('Denied', 'NotAllowedError'); };
  request.mock.mockImplementationOnce(deny, 0);
  request.mock.mockImplementationOnce(deny, 1);
  t.mock.method(console, 'warn', () => {});
  visibility('hidden');
  const stop = keepScreenAwake();
  await flush();
  assert.equal(request.mock.callCount(), 0);
  visibility('visible');
  await flush();
  document.dispatchEvent(new Event('pointerdown'));
  await flush();
  document.dispatchEvent(new Event('keydown'));
  assert.equal(request.mock.callCount(), 2);
  visibility('hidden');
  visibility('visible');
  await flush();
  assert.equal(request.mock.callCount(), 3);
  stop();
});

test('serializes requests across visibility changes and releases late grants after unmount', async t => {
  const request = mockBrowser(t);
  const initial = Promise.withResolvers();
  const retry = Promise.withResolvers();
  request.mock.mockImplementationOnce(() => initial.promise, 0);
  request.mock.mockImplementationOnce(() => retry.promise, 1);
  t.mock.method(console, 'warn', () => {});
  const stop = keepScreenAwake();
  await flush();
  visibility('hidden');
  visibility('visible');
  document.dispatchEvent(new Event('keydown'));
  assert.equal(request.mock.callCount(), 1);
  initial.reject(new DOMException('Hidden', 'NotAllowedError'));
  await flush();
  assert.equal(request.mock.callCount(), 2);
  stop();
  const late = new Sentinel();
  retry.resolve(late);
  await flush();
  assert.ok(late.released);
  assert.equal(request.mock.callCount(), 2);
});
