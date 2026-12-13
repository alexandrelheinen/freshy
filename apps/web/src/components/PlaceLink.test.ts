import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ROUTES } from '@freshy/ui';

describe('PlaceLink navigation target', () => {
  it('points at the Cloudflare-rewritten place detail path', () => {
    assert.equal(
      ROUTES.place('mcdonalds-clichy-jean-jaures'),
      '/places/mcdonalds-clichy-jean-jaures',
    );
    assert.match(ROUTES.place('any-slug'), /^\/places\/[^/]+$/);
  });
});
