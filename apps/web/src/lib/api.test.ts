import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CATEGORY_PLACES_PAGE_SIZE,
  buildCategoryPlacesPageFromList,
  buildCategoryPlacesSearchParams,
  buildPlacesSearchParams,
  directionsUrl,
  filterPlacesByMinFreshnessLevel,
  filterPlacesByVerifiedOnly,
  formatDistance,
  formatDistanceWithWalk,
  formatRelativeTime,
  formatWalkTime,
  freshnessBarState,
  mergeDraftPlacesIntoResults,
  normalizePlaceDetailReviews,
  placeMatchesMinFreshnessFilter,
  isPlaceVerified,
} from './api';

describe('@freshy/web api helpers', () => {
  it('formats sub-kilometer distances in meters', () => {
    assert.equal(formatDistance(0.25), '250m');
  });

  it('formats walk time from distance', () => {
    assert.equal(formatWalkTime(0.25), '3 mins walk');
    assert.equal(formatDistanceWithWalk(0.25), '250m • 3 mins walk');
  });

  it('formats relative review timestamps', () => {
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    assert.equal(formatRelativeTime(yesterday), 'Yesterday');
  });

  it('maps freshness level to bar segments', () => {
    assert.equal(freshnessBarState('VERY_COLD_AC').segments, 3);
    assert.equal(freshnessBarState('GOOD_VENTILATION').segments, 1);
    assert.equal(freshnessBarState('NATURALLY_FRESH').tone, 'green');
  });

  it('normalizes missing place reviews without throwing', () => {
    assert.deepEqual(normalizePlaceDetailReviews({ reviews: null }), {
      reviews: [],
      total: 0,
      average: null,
    });
    assert.deepEqual(normalizePlaceDetailReviews({}), {
      reviews: [],
      total: 0,
      average: null,
    });
    assert.deepEqual(
      normalizePlaceDetailReviews({
        reviews: [
          {
            id: 'r1',
            comment: null,
            acStrength: 4,
            createdAt: '2026-01-01T00:00:00.000Z',
            user: { displayName: 'A', username: 'a', avatarUrl: null },
          },
          {
            id: 'r2',
            comment: null,
            acStrength: 2,
            createdAt: '2026-01-02T00:00:00.000Z',
            user: { displayName: 'B', username: 'b', avatarUrl: null },
          },
        ],
      }),
      {
        reviews: [
          {
            id: 'r1',
            comment: null,
            acStrength: 4,
            createdAt: '2026-01-01T00:00:00.000Z',
            user: { displayName: 'A', username: 'a', avatarUrl: null },
          },
          {
            id: 'r2',
            comment: null,
            acStrength: 2,
            createdAt: '2026-01-02T00:00:00.000Z',
            user: { displayName: 'B', username: 'b', avatarUrl: null },
          },
        ],
        total: 2,
        average: 3,
      },
    );
  });

  it('builds directions URL from address when available', () => {
    const url = directionsUrl({
      latitude: 48.9042,
      longitude: 2.3064,
      address: 'Rue Martre, 92110 Clichy',
    });
    assert.match(url, /destination=Rue%20Martre/);
    assert.doesNotMatch(url, /48\.9042/);
  });

  it('builds directions URL from coordinates when address is missing', () => {
    const url = directionsUrl({ latitude: 48.9042, longitude: 2.3064, address: null });
    assert.equal(url, 'https://www.google.com/maps/dir/?api=1&destination=48.9042,2.3064');
  });

  it('omits verifiedOnly from places query unless the filter is enabled', () => {
    const off = buildPlacesSearchParams({
      lat: 48.9042,
      lng: 2.3064,
      radius: 5,
      verifiedOnly: false,
    });
    assert.equal(off.has('verifiedOnly'), false);

    const on = buildPlacesSearchParams({
      lat: 48.9042,
      lng: 2.3064,
      radius: 5,
      verifiedOnly: true,
    });
    assert.equal(on.get('verifiedOnly'), 'true');
  });

  it('treats only published places as verified on Explore', () => {
    assert.equal(isPlaceVerified({ status: 'PUBLISHED' }), true);
    assert.equal(isPlaceVerified({ status: 'DRAFT' }), false);
    assert.equal(isPlaceVerified({ status: 'IMPORTED' }), false);
    assert.equal(isPlaceVerified({}), false);
  });

  it('filters category list results when verified-only is enabled', () => {
    const places = [
      {
        id: '1',
        slug: 'published-cafe',
        name: 'Published Cafe',
        description: null,
        category: 'CAFE',
        latitude: 48.9,
        longitude: 2.3,
        address: null,
        aggregatedFreshnessLevel: 'MODEST_AC' as const,
        status: 'PUBLISHED' as const,
      },
      {
        id: '2',
        slug: 'imported-cafe',
        name: 'Imported Cafe',
        description: null,
        category: 'CAFE',
        latitude: 48.9,
        longitude: 2.3,
        address: null,
        aggregatedFreshnessLevel: 'MODEST_AC' as const,
        status: 'IMPORTED' as const,
      },
    ];

    const filtered = filterPlacesByVerifiedOnly(places, true);
    assert.equal(filtered.length, 1);
    assert.equal(filtered[0]?.slug, 'published-cafe');
  });

  it('merges draft places without duplicating slugs already returned by the API', () => {
    const published = [
      {
        id: '1',
        slug: 'cafe-a',
        name: 'Cafe A',
        description: null,
        category: 'CAFE',
        latitude: 48.9,
        longitude: 2.3,
        address: null,
        aggregatedFreshnessLevel: 'MODEST_AC' as const,
        status: 'PUBLISHED' as const,
      },
    ];
    const drafts = [
      {
        id: '2',
        slug: 'cafe-draft',
        name: 'Draft Cafe',
        description: null,
        category: 'CAFE',
        latitude: 48.91,
        longitude: 2.31,
        address: null,
        aggregatedFreshnessLevel: 'MODEST_AC' as const,
        status: 'DRAFT' as const,
      },
      {
        id: '3',
        slug: 'cafe-a',
        name: 'Cafe A Duplicate',
        description: null,
        category: 'CAFE',
        latitude: 48.9,
        longitude: 2.3,
        address: null,
        aggregatedFreshnessLevel: 'MODEST_AC' as const,
        status: 'DRAFT' as const,
      },
    ];

    const merged = mergeDraftPlacesIntoResults(published, drafts);
    assert.equal(merged.length, 2);
    assert.equal(
      merged.some((place) => place.slug === 'cafe-draft'),
      true,
    );
  });

  it('uses fifteen places per page for category list defaults', () => {
    assert.equal(CATEGORY_PLACES_PAGE_SIZE, 15);
  });

  it('includes a trimmed name query on category list requests', () => {
    const search = buildCategoryPlacesSearchParams({
      lat: 48.9,
      lng: 2.3,
      radius: 5,
      category: 'CAFE',
      q: '  monceau  ',
    });
    assert.equal(search.get('q'), 'monceau');
  });

  it('paginates category places by distance for fallback list views', () => {
    const page = buildCategoryPlacesPageFromList(
      [
        {
          id: '1',
          slug: 'near',
          name: 'Near Bar',
          description: null,
          category: 'BAR',
          latitude: 48.9,
          longitude: 2.3,
          address: null,
          aggregatedFreshnessLevel: 'MODEST_AC',
          distanceKm: 0.5,
        },
        {
          id: '2',
          slug: 'far',
          name: 'Far Bar',
          description: null,
          category: 'BAR',
          latitude: 49.5,
          longitude: 2.8,
          address: null,
          aggregatedFreshnessLevel: 'MODEST_AC',
          distanceKm: 12,
        },
      ],
      { page: 1, limit: 1, radiusKm: 3 },
    );

    assert.equal(page.items.length, 1);
    assert.equal(page.items[0]?.slug, 'near');
    assert.equal(page.total, 2);
    assert.equal(page.nearbyCount, 1);
  });

  it('excludes level 0 places when minimum freshness is higher', () => {
    const places = [
      {
        id: '1',
        slug: 'cold',
        name: 'Cold Spot',
        description: null,
        category: 'CAFE',
        latitude: 48.9,
        longitude: 2.3,
        address: null,
        aggregatedFreshnessLevel: 'VERY_COLD_AC' as const,
      },
      {
        id: '2',
        slug: 'none',
        name: 'No Cooling',
        description: null,
        category: 'CAFE',
        latitude: 48.9,
        longitude: 2.3,
        address: null,
        aggregatedFreshnessLevel: 'NONE' as const,
      },
    ];

    assert.equal(placeMatchesMinFreshnessFilter(places[1]!, 2), false);
    assert.equal(filterPlacesByMinFreshnessLevel(places, 2).length, 1);
    assert.equal(filterPlacesByMinFreshnessLevel(places, 2)[0]?.slug, 'cold');
  });
});
