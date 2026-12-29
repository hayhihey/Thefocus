import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateAssetLinksJson,
  generateCapacitorConfigTs,
  generateTwaManifestJson,
  normalizePackageId,
} from './androidPackaging';

test('normalizePackageId enforces valid reverse-DNS Android package names', () => {
  assert.equal(normalizePackageId('Com.FocusFlow.NG!'), 'com.focusflow.ng');
  assert.equal(normalizePackageId('invalid'), 'com.focusflow.ai');
});

test('generateTwaManifestJson produces valid Google Play Bubblewrap manifest', () => {
  const json = generateTwaManifestJson({
    packageId: 'com.focusflow.nigeria',
    appName: 'FocusFlow AI',
    versionName: '1.2.0',
    versionCode: 3,
    hostedUrl: 'https://focusflow.example.com/app',
  });
  const parsed = JSON.parse(json);
  assert.equal(parsed.packageId, 'com.focusflow.nigeria');
  assert.equal(parsed.host, 'focusflow.example.com');
  assert.equal(parsed.iconUrl, 'https://focusflow.example.com/pwa-512x512.png');
  assert.equal(parsed.maskableIconUrl, 'https://focusflow.example.com/pwa-maskable-512x512.png');
  assert.equal(parsed.appVersionCode, 3);
});

test('generateCapacitorConfigTs and generateAssetLinksJson embed packageId cleanly', () => {
  const cap = generateCapacitorConfigTs({
    packageId: 'com.focusflow.ai',
    appName: 'FocusFlow AI',
    versionName: '1.0.0',
    versionCode: 1,
    hostedUrl: 'https://focusflow.example.com',
  });
  assert.ok(cap.includes("appId: 'com.focusflow.ai'"));
  assert.ok(cap.includes("url: 'https://focusflow.example.com'"));

  const links = JSON.parse(
    generateAssetLinksJson({
      packageId: 'com.focusflow.ai',
      appName: 'FocusFlow AI',
      versionName: '1.0.0',
      versionCode: 1,
      hostedUrl: 'https://focusflow.example.com',
      sha256Fingerprint: 'AA:BB:CC',
    })
  );
  assert.equal(links[0].target.package_name, 'com.focusflow.ai');
  assert.equal(links[0].target.sha256_cert_fingerprints[0], 'AA:BB:CC');
});
