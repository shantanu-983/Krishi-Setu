import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  DEV_DEFAULT_API_BASE_URL,
  resolveApiBaseUrl,
  validateProductionApiBaseUrl,
} from './apiBaseUrl.js';

describe('Frontend Production API URL Build Guard', () => {
  it('retains localhost fallback for development builds and dev mode', () => {
    assert.equal(validateProductionApiBaseUrl('', false), DEV_DEFAULT_API_BASE_URL);
    assert.equal(validateProductionApiBaseUrl(undefined, false), DEV_DEFAULT_API_BASE_URL);
    assert.equal(resolveApiBaseUrl(undefined), DEV_DEFAULT_API_BASE_URL);
    assert.equal(
      resolveApiBaseUrl('https://api.krishisetu.in/api/v1/'),
      'https://api.krishisetu.in/api/v1'
    );
  });

  it('accepts a valid HTTPS non-localhost URL in production builds', () => {
    assert.equal(
      validateProductionApiBaseUrl('https://api.krishisetu.example.com/api/v1/', true),
      'https://api.krishisetu.example.com/api/v1'
    );
  });

  it('rejects missing, HTTP, localhost, 127.0.0.1, and malformed URLs in production builds', () => {
    assert.throws(() => validateProductionApiBaseUrl('', true), /must be set/);
    assert.throws(() => validateProductionApiBaseUrl(undefined, true), /must be set/);
    assert.throws(
      () => validateProductionApiBaseUrl('http://api.krishisetu.example.com/api/v1', true),
      /must use HTTPS/
    );
    assert.throws(
      () => validateProductionApiBaseUrl('https://localhost:3000/api/v1', true),
      /must not point to localhost/
    );
    assert.throws(
      () => validateProductionApiBaseUrl('https://127.0.0.1:3000/api/v1', true),
      /must not point to localhost/
    );
    assert.throws(
      () => validateProductionApiBaseUrl('not-a-valid-url', true),
      /not a valid absolute URL/
    );
  });
});
