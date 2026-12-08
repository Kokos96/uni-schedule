import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  isTrustedPushEndpointUrl,
  sendWebPushOnce,
  type VapidConfig,
} from '../src/push/webPush';

describe('W1B-01 (V5-007): Trusted Web Push Endpoint Allowlist, Redirect & Timeout Hardening', () => {
  it('accepts standard Google FCM, Apple Safari/iOS, Mozilla Firefox, Microsoft WNS, Opera, Samsung & Huawei endpoints', () => {
    const allowed = [
      'https://fcm.googleapis.com/fcm/send/abc123',
      'https://android.googleapis.com/gcm/send/legacy-token',
      'https://web.push.apple.com/QAz123456',
      'https://sg2p.push.apple.com/web/sub1',
      'https://updates.push.services.mozilla.com/wpush/v2/gAAAAAB',
      'https://wns2-bn3p.notify.windows.com/w/?token=xyz',
      'https://push.push.opera.com/v1/abc',
      'https://eu.push.samsungosp.com/v1/sub',
      'https://push-api.cloud.huawei.com/v1/sub',
    ];
    for (const url of allowed) {
      assert.equal(isTrustedPushEndpointUrl(url), true, `Expected trusted push endpoint to pass: ${url}`);
    }
  });

  it('rejects arbitrary domains, lookalike suffixes, HTTP, ports, credentials, IP literals, and empty paths', () => {
    const rejected = [
      'https://evil.example.com/hook',
      'https://fcm.googleapis.com.evil.com/fcm/send/abc',
      'https://notfcm.googleapis.com/fcm/send/abc',
      'http://fcm.googleapis.com/fcm/send/abc',
      'https://fcm.googleapis.com:8443/fcm/send/abc',
      'https://user:pass@fcm.googleapis.com/fcm/send/abc',
      'https://fcm.googleapis.com/',
      'https://127.0.0.1/push',
      'https://169.254.169.254/latest/meta-data',
      'https://[::1]/push',
      'https://localhost/push',
      'https://push.example/sub-1',
    ];
    for (const url of rejected) {
      assert.equal(isTrustedPushEndpointUrl(url), false, `Expected untrusted endpoint to be rejected: ${url}`);
    }
  });

  it('blocks outbound fetch & VAPID signing for untrusted endpoints in sendWebPushOnce (defense-in-depth)', async () => {
    let fetchCalled = false;
    const origFetch = globalThis.fetch;
    globalThis.fetch = (async () => {
      fetchCalled = true;
      return new Response('', { status: 201 });
    }) as typeof fetch;

    try {
      const res = await sendWebPushOnce(
        { endpoint: 'https://attacker.example.com/steal-vapid', p256dh: 'dummy', auth: 'dummy' },
        { title: 'Test', body: 'Body' },
        { publicKey: 'dummy', privateKey: 'dummy', subject: 'mailto:test@example.com' } as VapidConfig
      );
      assert.equal(fetchCalled, false, 'fetch() must NEVER be invoked for untrusted push endpoint');
      assert.equal(res.ok, false);
      assert.equal(res.status, 400);
      assert.equal(res.expired, true);
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it('passes redirect: error and AbortSignal timeout to fetch for trusted push endpoints', async () => {
    const keyPair = (await crypto.subtle.generateKey(
      { name: 'ECDSA', namedCurve: 'P-256' },
      true,
      ['sign', 'verify']
    )) as CryptoKeyPair;
    const pubRaw = new Uint8Array(await crypto.subtle.exportKey('raw', keyPair.publicKey));
    const privJwk = await crypto.subtle.exportKey('jwk', keyPair.privateKey);
    const toB64Url = (b: Uint8Array) =>
      Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const vapid: VapidConfig = {
      publicKey: toB64Url(pubRaw),
      privateKey: privJwk.d!,
      subject: 'mailto:admin@uni-schedule.app',
    };

    const subPair = (await crypto.subtle.generateKey(
      { name: 'ECDH', namedCurve: 'P-256' },
      true,
      ['deriveBits']
    )) as CryptoKeyPair;
    const subPub = new Uint8Array(await crypto.subtle.exportKey('raw', subPair.publicKey));
    const subAuth = crypto.getRandomValues(new Uint8Array(16));

    let capturedInit: RequestInit | undefined;
    const origFetch = globalThis.fetch;
    globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      capturedInit = init;
      return new Response(null, { status: 201 });
    }) as typeof fetch;

    try {
      const res = await sendWebPushOnce(
        {
          endpoint: 'https://fcm.googleapis.com/fcm/send/trusted-test-sub',
          p256dh: toB64Url(subPub),
          auth: toB64Url(subAuth),
        },
        { title: 'Hello', body: 'Secure push' },
        vapid
      );
      assert.equal(res.ok, true);
      assert.equal(capturedInit?.redirect, 'error', 'Web Push fetch MUST disable redirects');
      assert.ok(capturedInit?.signal instanceof AbortSignal, 'Web Push fetch MUST pass an AbortSignal timeout');
    } finally {
      globalThis.fetch = origFetch;
    }
  });
});
