'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import Map, { AttributionControl, Layer, Marker, Source } from 'react-map-gl';
import {
  FRESHNESS_LEVEL_LABELS,
  FreshnessBar,
  EXPLORE_FILTER_CHIPS,
  EXPLORE_MIN_FRESHNESS_CHIPS,
  GlassCard,
  MAP_SEARCH,
  MaterialIcon,
  PLACE_CATEGORY_ICONS,
  PLACE_CATEGORY_LABELS,
  PLACE_TAG_LABELS,
  filterValidPlaceTags,
  useResolvedThemeId,
  type MaterialIconName,
  type PlaceCategory,
  type FreshnessLevelId,
} from '@freshy/ui';
import type { PlaceDto } from '../lib/api';
import { getThemeTokens } from '@freshy/theme/tokens';
import {
  freshnessBarState,
  directionsUrl,
  formatDistance,
  fetchPlacesClient,
  isPlaceVerified,
} from '../lib/api';
import { formatPlaceDistanceFromUser } from '../lib/place-distance';
import type { UserCoords } from '../lib/location-context';
import { mapStyleUrl, type MapStyleId } from '../lib/map-styles';
import { cappedSearchRadiusKm } from '../lib/map-zoom';
import { circlePolygonGeoJson } from '../lib/map-circle';
import { locationStatusMessage } from '../lib/location-messages';
import { useUserLocation } from '../lib/use-user-location';
import { FilterChipScrollRow } from './FilterChipScrollRow';
import { useVerifiedOnlyFilter } from '../lib/use-verified-only-filter';
import { useMinFreshnessFilter } from '../lib/use-min-freshness-filter';
import { minFreshnessScore } from '../lib/min-freshness-filter-storage';
import { AppMobileHeader, AppTopNav } from './AppNav';
import { SearchRadiusControl } from './SearchRadiusControl';
import { PlaceMapMarker, UserLocationMarker, VerifiedBadge, freshnessLabel } from './map-markers';
import { PlaceLink } from './PlaceLink';
import { exploreSearchOrigin, nearbyPlacesForList } from '../lib/explore-nearby-places';
import { PlacePhoto } from './PlacePhoto';

const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? '';

function readThemeColor(role: string): string {
  if (typeof window === 'undefined') return '';
  return getComputedStyle(document.documentElement).getPropertyValue(`--color-${role}`).trim();
}

type MapSearchAnchor = { latitude: number; longitude: number; zoom: number };

function mapViewDiffersFromSearch(view: MapSearchAnchor, search: MapSearchAnchor): boolean {
  return (
    Math.abs(view.latitude - search.latitude) > 0.0005 ||
    Math.abs(view.longitude - search.longitude) > 0.0005 ||
    Math.abs(view.zoom - search.zoom) > 0.1
  );
}

function exploreEmptyMessage(category?: PlaceCategory): string {
  if (category) {
    const label = PLACE_CATEGORY_LABELS[category];
    return `No ${label.toLowerCase()} fresh enough in this area yet. Try expanding your search radius or changing the filters.`;
  }
  return 'No fresh places in this area yet. Try expanding your search radius or changing the filters.';
}

function chipIcon(category?: PlaceCategory): MaterialIconName | null {
  if (!category) return null;
  return (PLACE_CATEGORY_ICONS[category] ?? null) as MaterialIconName | null;
}

function ExplorePreviewCard({
  place,
  userLocation,
  variant = 'mobile',
}: {
  place: PlaceDto;
  userLocation: UserCoords | null;
  variant?: 'mobile' | 'desktop';
}) {
  const freshness = freshnessBarState(place.aggregatedFreshnessLevel);
  const distanceLabel = formatPlaceDistanceFromUser(place, userLocation);

  if (variant === 'desktop') {
    const validTags = filterValidPlaceTags(place.tags ?? []);
    const freshnessLabelClass =
      freshness.tone === 'green'
        ? 'text-success'
        : freshness.tone === 'blue'
          ? 'text-primary'
          : 'text-on-surface-variant';

    return (
      <div className="glass-panel pointer-events-auto overflow-hidden rounded-2xl border border-glass-border shadow-2xl">
        <div className="relative h-48 overflow-hidden bg-gradient-to-br from-primary-container/40 to-secondary-container/30">
          <PlacePhoto
            photoUrl={place.photoUrl}
            category={place.category as PlaceCategory}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
          />
        </div>
        <div className="p-6">
          <h1 className="font-headline-lg font-bold text-on-surface">{place.name}</h1>
          {place.address ? (
            <p className="mt-1 flex items-center gap-1 text-on-surface-variant">
              <MaterialIcon name="location_on" size={16} />
              {place.address}
            </p>
          ) : null}
          <p className="mt-2 flex flex-wrap gap-1.5 text-sm text-on-surface-variant">
            {validTags.length > 0
              ? validTags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-secondary-container px-2 py-0.5 text-xs font-medium text-on-secondary-container"
                  >
                    {PLACE_TAG_LABELS[tag]}
                  </span>
                ))
              : '—'}
          </p>
          <div className="mt-6 flex items-center gap-3">
            {place.aggregatedFreshnessLevel &&
            FRESHNESS_LEVEL_LABELS[place.aggregatedFreshnessLevel] ? (
              <span className={`text-sm font-bold ${freshnessLabelClass}`}>
                {FRESHNESS_LEVEL_LABELS[place.aggregatedFreshnessLevel]}
              </span>
            ) : (
              <span className="text-sm font-bold text-on-surface-variant">—</span>
            )}
            <div className="flex flex-1">
              <FreshnessBar segments={freshness.segments} tone={freshness.tone} />
            </div>
          </div>
          <div className="mt-6 flex gap-3">
            <a
              href={directionsUrl({
                latitude: place.latitude,
                longitude: place.longitude,
                address: place.address,
              })}
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary py-3 font-bold text-on-primary shadow-lg shadow-primary/20 transition-all hover:brightness-110 active:scale-[0.98]"
            >
              <MaterialIcon name="directions" />
              Get Directions
            </a>
            <PlaceLink
              slug={place.slug}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-secondary-container py-3 font-bold text-on-secondary-container transition-colors hover:bg-secondary-container/80"
            >
              <MaterialIcon name="menu_book" />
              Details
            </PlaceLink>
          </div>
        </div>
      </div>
    );
  }

  return (
    <PlaceLink slug={place.slug}>
      <GlassCard className="flex items-center gap-4 rounded-2xl border border-glass-border p-4 shadow-2xl transition hover:shadow-md">
        <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-gradient-to-br from-primary-container/50 to-secondary-container/40">
          <PlacePhoto
            photoUrl={place.photoUrl}
            category={place.category as PlaceCategory}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
          />
        </div>
        <div className="flex-1">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-headline-lg-mobile leading-tight text-on-surface">
                {place.name}
              </h2>
              <p className="flex items-center gap-1 font-body-sm text-secondary">
                {distanceLabel ? (
                  <>
                    <MaterialIcon name="location_on" size={14} />
                    {distanceLabel}
                  </>
                ) : null}
              </p>
            </div>
          </div>
          <div className="mt-2 flex items-center gap-4">
            <div className="flex flex-1 flex-col gap-1">
              <span className="text-[10px] font-bold uppercase text-primary">
                {freshnessLabel(place.aggregatedFreshnessLevel)} FRESHNESS
              </span>
              <FreshnessBar segments={freshness.segments} tone={freshness.tone} />
            </div>
            <div className="rounded bg-secondary-container px-2 py-1 text-[9px] font-bold uppercase text-on-secondary-container">
              {filterValidPlaceTags(place.tags ?? [])
                .slice(0, 1)
                .map((tag) => PLACE_TAG_LABELS[tag])
                .join('') ||
                PLACE_CATEGORY_LABELS[place.category as PlaceCategory] ||
                place.category}
            </div>
          </div>
        </div>
      </GlassCard>
    </PlaceLink>
  );
}

function NearbyListItem({
  place,
  isSelected,
  onSelect,
  itemRef,
}: {
  place: PlaceDto;
  isSelected: boolean;
  onSelect: () => void;
  itemRef?: RefObject<HTMLButtonElement | null>;
}) {
  const freshness = freshnessBarState(place.aggregatedFreshnessLevel);
  const verified = isPlaceVerified(place);
  const distanceKm = place.distanceKm;

  return (
    <button
      ref={isSelected ? itemRef : undefined}
      type="button"
      onClick={onSelect}
      className={`w-full rounded-lg p-3 text-left transition-colors ${
        isSelected
          ? 'border border-primary/20 bg-primary-container/30 hover:bg-primary-container/40'
          : 'hover:bg-surface-container'
      }`}
    >
      <div className="flex gap-3">
        <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-gradient-to-br from-primary-container/40 to-secondary-container/30">
          <PlacePhoto
            photoUrl={place.photoUrl}
            category={place.category as PlaceCategory}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
          />
          {verified ? <VerifiedBadge className="absolute right-0 top-0" size={14} /> : null}
        </div>
        <div className="flex-1">
          <div className="flex items-start justify-between">
            <h3 className="text-sm font-semibold text-on-surface">{place.name}</h3>
          </div>
          {place.description ? (
            <p className="mt-1 line-clamp-1 text-xs text-on-surface-variant">{place.description}</p>
          ) : null}
          <div className="mt-2 flex items-center gap-2">
            {place.aggregatedFreshnessLevel ? (
              <div className="w-16">
                <FreshnessBar segments={freshness.segments} tone={freshness.tone} />
              </div>
            ) : null}
            {distanceKm != null ? (
              <span className="text-[10px] text-outline">• {formatDistance(distanceKm)} away</span>
            ) : null}
          </div>
        </div>
      </div>
    </button>
  );
}

export function ExploreMapClient({ initialPlaces }: { initialPlaces: PlaceDto[] }) {
  const [places, setPlaces] = useState(initialPlaces);
  const [placesLoadError, setPlacesLoadError] = useState<string | null>(null);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(initialPlaces[0]?.slug ?? null);
  const [activeCategory, setActiveCategory] = useState<PlaceCategory | undefined>();
  const {
    location: userLocation,
    denied: locationDenied,
    locationError,
    requestLocation,
    mapCenter,
    mapZoom,
    setMapCenter,
    zoomForSearchRadius,
  } = useUserLocation();
  const { verifiedOnly } = useVerifiedOnlyFilter();
  const { minFreshnessLevel, setMinFreshnessLevel } = useMinFreshnessFilter();
  const minFreshnessScoreValue = useMemo(
    () => minFreshnessScore(minFreshnessLevel),
    [minFreshnessLevel],
  );
  const resolvedTheme = useResolvedThemeId();
  const searchPulseColor = useMemo(() => {
    const color = readThemeColor('outline-variant');
    return color || getThemeTokens(resolvedTheme).colors['outline-variant'];
  }, [resolvedTheme]);
  const [viewState, setViewState] = useState<MapSearchAnchor>(() => ({
    latitude: mapCenter.lat,
    longitude: mapCenter.lng,
    zoom: mapZoom,
  }));
  const [searchAnchor, setSearchAnchor] = useState<MapSearchAnchor>(() => ({
    latitude: mapCenter.lat,
    longitude: mapCenter.lng,
    zoom: mapZoom,
  }));
  const [mapStyleId, setMapStyleId] = useState<MapStyleId>('streets');
  const streetsMapStyle = mapStyleId === 'streets' ? resolvedTheme : 'default';
  const [searchPulse, setSearchPulse] = useState<{
    latitude: number;
    longitude: number;
    radiusKm: number;
  } | null>(null);
  const selectedListItemRef = useRef<HTMLButtonElement>(null);

  const activeSearchRadiusKm = useMemo(
    () =>
      cappedSearchRadiusKm(
        searchAnchor.latitude,
        searchAnchor.zoom,
        MAP_SEARCH.maxRadiusKm,
        MAP_SEARCH.minRadiusKm,
      ),
    [searchAnchor],
  );

  const needsResearch = mapViewDiffersFromSearch(viewState, searchAnchor);

  const displaySearchRadiusKm = useMemo(
    () =>
      cappedSearchRadiusKm(
        viewState.latitude,
        viewState.zoom,
        MAP_SEARCH.maxRadiusKm,
        MAP_SEARCH.minRadiusKm,
      ),
    [viewState.latitude, viewState.zoom],
  );

  const selected = useMemo(() => {
    if (!selectedSlug) return places[0] ?? null;
    return places.find((p) => p.slug === selectedSlug) ?? null;
  }, [places, selectedSlug]);

  const searchOrigin = useMemo(() => exploreSearchOrigin(searchAnchor), [searchAnchor]);

  const nearbyPlaces = useMemo(
    () => nearbyPlacesForList(places, selectedSlug, 5, searchOrigin),
    [places, selectedSlug, searchOrigin],
  );

  useEffect(() => {
    selectedListItemRef.current?.scrollIntoView({ block: 'nearest' });
  }, [selectedSlug]);

  const loadPlaces = useCallback(
    async (opts: {
      lat: number;
      lng: number;
      zoom: number;
      category?: string;
      verifiedOnly?: boolean;
      minFreshnessLevel?: number;
    }) => {
      const radius = cappedSearchRadiusKm(
        opts.lat,
        opts.zoom,
        MAP_SEARCH.maxRadiusKm,
        MAP_SEARCH.minRadiusKm,
      );
      const places = await fetchPlacesClient({
        lat: opts.lat,
        lng: opts.lng,
        radius,
        category: opts.category,
        verifiedOnly: opts.verifiedOnly,
        minFreshnessLevel: opts.minFreshnessLevel,
      });
      if (places === null) {
        setPlacesLoadError('Could not load places for this area. Try again in a moment.');
        return;
      }
      setPlacesLoadError(null);
      setPlaces(places);
      if (places[0] && !places.some((p) => p.slug === selectedSlug)) {
        setSelectedSlug(places[0].slug);
      }
    },
    [selectedSlug],
  );

  const runSearch = useCallback(
    (anchor: MapSearchAnchor) => {
      setSearchAnchor(anchor);
      setMapCenter({ lat: anchor.latitude, lng: anchor.longitude }, anchor.zoom);
      const radiusKm = cappedSearchRadiusKm(
        anchor.latitude,
        anchor.zoom,
        MAP_SEARCH.maxRadiusKm,
        MAP_SEARCH.minRadiusKm,
      );
      setSearchPulse({
        latitude: anchor.latitude,
        longitude: anchor.longitude,
        radiusKm,
      });
      const origin = exploreSearchOrigin(anchor);
      void loadPlaces({
        lat: origin.lat,
        lng: origin.lng,
        zoom: anchor.zoom,
        category: activeCategory,
        verifiedOnly,
        minFreshnessLevel: minFreshnessScoreValue,
      });
    },
    [activeCategory, loadPlaces, setMapCenter, verifiedOnly, minFreshnessScoreValue],
  );

  useEffect(() => {
    if (!searchPulse) return;
    const timer = window.setTimeout(() => setSearchPulse(null), 1000);
    return () => window.clearTimeout(timer);
  }, [searchPulse]);

  const skipFilterReload = useRef(true);
  const appliedUserOrigin = useRef(false);

  const searchAtUserLocation = useCallback(
    (coords: UserCoords) => {
      const zoom = zoomForSearchRadius(coords.lat);
      const anchor = { latitude: coords.lat, longitude: coords.lng, zoom };
      setViewState(anchor);
      runSearch(anchor);
    },
    [runSearch, zoomForSearchRadius],
  );

  useEffect(() => {
    if (userLocation) {
      appliedUserOrigin.current = true;
      searchAtUserLocation(userLocation);
      return;
    }
    runSearch(searchAnchor);
    // Initial load: granted GPS becomes the fetch, sort, and label origin.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!userLocation || appliedUserOrigin.current) return;
    appliedUserOrigin.current = true;
    searchAtUserLocation(userLocation);
  }, [searchAtUserLocation, userLocation]);

  useEffect(() => {
    if (skipFilterReload.current) {
      skipFilterReload.current = false;
      return;
    }
    void loadPlaces({
      lat: searchOrigin.lat,
      lng: searchOrigin.lng,
      zoom: searchAnchor.zoom,
      category: activeCategory,
      verifiedOnly,
      minFreshnessLevel: minFreshnessScoreValue,
    });
  }, [
    activeCategory,
    loadPlaces,
    searchAnchor,
    searchOrigin,
    verifiedOnly,
    minFreshnessScoreValue,
  ]);

  const decreaseSearchRadius = () =>
    setViewState((v) => {
      const next = { ...v, zoom: Math.min(v.zoom + 1, 18) };
      setMapCenter({ lat: next.latitude, lng: next.longitude }, next.zoom);
      return next;
    });
  const increaseSearchRadius = () =>
    setViewState((v) => {
      const next = { ...v, zoom: Math.max(v.zoom - 1, 2) };
      setMapCenter({ lat: next.latitude, lng: next.longitude }, next.zoom);
      return next;
    });
  const researchHere = () => runSearch(viewState);
  const recenter = () => {
    if (userLocation) {
      searchAtUserLocation(userLocation);
    } else {
      requestLocation();
    }
  };
  const toggleMapStyle = () => setMapStyleId((id) => (id === 'streets' ? 'satellite' : 'streets'));

  const handleMapMoveEnd = useCallback(
    (latitude: number, longitude: number, zoom: number) => {
      setMapCenter({ lat: latitude, lng: longitude }, zoom);
    },
    [setMapCenter],
  );

  const mapContent = MAPBOX_TOKEN ? (
    <Map
      mapboxAccessToken={MAPBOX_TOKEN}
      attributionControl={false}
      {...viewState}
      onMove={(evt) => setViewState(evt.viewState)}
      onMoveEnd={(evt) =>
        handleMapMoveEnd(evt.viewState.latitude, evt.viewState.longitude, evt.viewState.zoom)
      }
      style={{ width: '100%', height: '100%' }}
      mapStyle={mapStyleUrl(mapStyleId, streetsMapStyle)}
    >
      <AttributionControl position="top-right" compact />
      {searchPulse ? (
        <Source
          id="search-radius-pulse"
          type="geojson"
          data={circlePolygonGeoJson(
            searchPulse.latitude,
            searchPulse.longitude,
            searchPulse.radiusKm,
          )}
        >
          <Layer
            id="search-radius-pulse-fill"
            type="fill"
            paint={{
              'fill-color': searchPulseColor,
              'fill-opacity': 0.18,
            }}
          />
          <Layer
            id="search-radius-pulse-outline"
            type="line"
            paint={{
              'line-color': searchPulseColor,
              'line-opacity': 0.35,
              'line-width': 2,
            }}
          />
        </Source>
      ) : null}
      {userLocation ? (
        <Marker latitude={userLocation.lat} longitude={userLocation.lng} anchor="center">
          <UserLocationMarker variant="mobile" />
        </Marker>
      ) : null}
      {places.map((place) => (
        <Marker
          key={place.id}
          latitude={place.latitude}
          longitude={place.longitude}
          anchor="bottom"
          onClick={(e) => {
            e.originalEvent.stopPropagation();
            setSelectedSlug(place.slug);
          }}
        >
          <div className="hidden md:block">
            <PlaceMapMarker
              place={place}
              isSelected={place.slug === selectedSlug}
              variant="desktop"
              onClick={() => setSelectedSlug(place.slug)}
            />
          </div>
          <div className="md:hidden">
            <PlaceMapMarker
              place={place}
              isSelected={place.slug === selectedSlug}
              variant="mobile"
              onClick={() => setSelectedSlug(place.slug)}
            />
          </div>
        </Marker>
      ))}
    </Map>
  ) : (
    <div className="absolute inset-0 bg-gradient-to-br from-secondary-container via-surface to-primary-container/30" />
  );

  const filterChips = (
    <div className="space-y-2">
      <FilterChipScrollRow aria-label="Place category filters">
        <button
          type="button"
          onClick={() => setActiveCategory(undefined)}
          aria-label="All places"
          aria-pressed={activeCategory == null}
          className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 shadow-sm transition-colors ${
            activeCategory == null
              ? 'bg-primary text-on-primary'
              : 'bg-surface-container-high text-on-surface-variant hover:bg-secondary-container'
          }`}
        >
          <MaterialIcon name="explore" size={18} />
          <span className="whitespace-nowrap text-sm font-medium">All</span>
        </button>
        {EXPLORE_FILTER_CHIPS.map((chip) => {
          const isActive = activeCategory === chip.category;
          const icon = chipIcon(chip.category);
          return (
            <button
              key={chip.label}
              type="button"
              onClick={() => setActiveCategory(chip.category)}
              aria-label={chip.label}
              aria-pressed={isActive}
              className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 shadow-sm transition-colors ${
                isActive
                  ? 'bg-primary text-on-primary'
                  : 'glass border border-glass-border text-secondary hover:bg-glass-surface md:bg-surface-container-high md:text-on-surface-variant md:hover:bg-secondary-container'
              }`}
            >
              {icon ? <MaterialIcon name={icon} size={18} /> : null}
              <span className="whitespace-nowrap text-sm font-medium">{chip.label}</span>
            </button>
          );
        })}
      </FilterChipScrollRow>
      <FilterChipScrollRow aria-label="Minimum freshness filters">
        <button
          type="button"
          onClick={() => setMinFreshnessLevel(null)}
          aria-label="Any freshness level"
          aria-pressed={minFreshnessLevel == null}
          className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 shadow-sm transition-colors ${
            minFreshnessLevel == null
              ? 'bg-primary text-on-primary'
              : 'bg-surface-container-high text-on-surface-variant hover:bg-secondary-container'
          }`}
        >
          <MaterialIcon name="ac_unit" size={18} />
          <span className="whitespace-nowrap text-sm font-medium">Any freshness</span>
        </button>
        {EXPLORE_MIN_FRESHNESS_CHIPS.map((chip) => {
          const isActive = minFreshnessLevel === chip.level;
          const bar = freshnessBarState(chip.level);
          return (
            <button
              key={chip.level}
              type="button"
              onClick={() => setMinFreshnessLevel(chip.level as FreshnessLevelId)}
              aria-label={`Minimum freshness: ${chip.label}`}
              aria-pressed={isActive}
              className={`flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 shadow-sm transition-colors ${
                isActive
                  ? 'bg-primary text-on-primary'
                  : 'glass border border-glass-border text-secondary hover:bg-glass-surface md:bg-surface-container-high md:text-on-surface-variant md:hover:bg-secondary-container'
              }`}
            >
              <span className="inline-flex w-10">
                <FreshnessBar segments={bar.segments} tone={bar.tone} />
              </span>
              <span className="whitespace-nowrap text-sm font-medium">{chip.label}+</span>
            </button>
          );
        })}
      </FilterChipScrollRow>
    </div>
  );

  const exploreLocationMessage =
    locationDenied || locationError
      ? locationStatusMessage({
          permissionDenied: locationDenied,
          locationError,
          searchRadiusKm: activeSearchRadiusKm,
          usingGps: userLocation != null,
        })
      : null;

  const mobileResearchButton = needsResearch ? (
    <div className="flex justify-center pt-1">
      <button
        type="button"
        onClick={researchHere}
        className="pointer-events-auto whitespace-nowrap rounded-full bg-primary px-6 py-2.5 font-label-caps text-on-primary shadow-lg transition-opacity hover:brightness-110 active:scale-[0.98]"
      >
        Research in this area
      </button>
    </div>
  ) : null;

  const desktopResearchButton = needsResearch ? (
    <div className="pointer-events-none absolute left-1/2 top-24 z-map-overlay hidden -translate-x-1/2 md:block">
      <button
        type="button"
        onClick={researchHere}
        className="pointer-events-auto whitespace-nowrap rounded-full bg-primary px-6 py-2.5 font-label-caps text-on-primary shadow-lg transition-opacity hover:brightness-110 active:scale-[0.98]"
      >
        Research in this area
      </button>
    </div>
  ) : null;

  const mobileFilterSection = (
    <div className="space-y-1.5">
      {filterChips}
      {mobileResearchButton}
    </div>
  );

  return (
    <div className="relative h-dvh overflow-hidden" data-page="explore">
      <AppMobileHeader active="explore" />
      <AppTopNav active="explore" />

      <main className="relative h-full w-full overflow-hidden pt-app-header">
        <div className="absolute inset-0">{mapContent}</div>

        {exploreLocationMessage ? (
          <>
            <div className="top-below-app-header absolute left-4 right-4 z-map-overlay mx-auto max-w-md rounded-xl border border-outline-variant/30 bg-surface/95 p-4 text-center shadow-lg backdrop-blur md:hidden">
              <p className="font-body-sm text-on-surface-variant">{exploreLocationMessage}</p>
              <p className="mt-2 font-body-sm text-on-surface-variant">
                You can also pan the map to search another area.
              </p>
              <button
                type="button"
                onClick={requestLocation}
                className="mt-3 rounded-lg bg-primary px-4 py-2 font-label-caps text-on-primary"
              >
                Use my location
              </button>
            </div>
            <div className="pointer-events-auto absolute right-14 top-20 z-map-overlay hidden max-w-[11rem] text-right md:block lg:right-16 lg:max-w-[12rem]">
              <p className="text-[10px] leading-snug text-on-surface-variant/90">
                {exploreLocationMessage}
              </p>
              <button
                type="button"
                onClick={requestLocation}
                className="mt-1 text-[10px] font-medium text-primary hover:underline"
              >
                Use my location
              </button>
            </div>
          </>
        ) : null}

        {desktopResearchButton}

        {/* Mobile: category chips stay fixed; research CTA floats below without shifting layout */}
        <div className="top-below-app-header absolute left-0 z-map-overlay w-full px-margin-mobile md:hidden">
          {mobileFilterSection}
        </div>

        {/* Desktop: left sidebar; detail card lives here on md-lg, floats right on xl+ */}
        <div className="pointer-events-none absolute left-4 top-20 z-map-overlay hidden max-h-[calc(100vh-13rem)] w-[min(20rem,calc(100vw-2rem))] flex-col gap-4 md:flex lg:left-6 lg:w-80 xl:max-h-[calc(100vh-12rem)] xl:w-96">
          <div className="glass-panel pointer-events-auto rounded-xl border border-glass-border p-4 shadow-xl">
            {filterChips}
          </div>
          <div className="glass-panel pointer-events-auto flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-glass-border shadow-xl">
            <div className="flex items-center justify-between border-b border-outline-variant/20 p-4">
              <h2 className="font-title-md text-on-surface">Nearby Places</h2>
              {nearbyPlaces.length > 0 ? (
                <span className="rounded bg-primary-container px-2 py-0.5 text-xs font-bold text-primary">
                  {nearbyPlaces.length} closest
                </span>
              ) : null}
            </div>
            <div className="hide-scrollbar flex-1 space-y-2 overflow-y-auto p-2">
              {placesLoadError ? (
                <p className="p-4 text-center text-sm text-error">{placesLoadError}</p>
              ) : nearbyPlaces.length === 0 ? (
                <p className="p-4 text-center text-sm text-on-surface-variant">
                  {exploreEmptyMessage(activeCategory)}
                </p>
              ) : (
                nearbyPlaces.map((place) => (
                  <NearbyListItem
                    key={place.id}
                    place={place}
                    isSelected={place.slug === selectedSlug}
                    onSelect={() => setSelectedSlug(place.slug)}
                    itemRef={selectedListItemRef}
                  />
                ))
              )}
            </div>
          </div>
          {selected ? (
            <div className="pointer-events-auto max-h-[min(40vh,22rem)] min-h-0 shrink-0 overflow-y-auto xl:hidden">
              <ExplorePreviewCard place={selected} userLocation={userLocation} variant="desktop" />
            </div>
          ) : null}
        </div>

        {/* Mobile: bottom overlay stack */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-map-overlay flex max-h-[min(46dvh,calc(100dvh-var(--app-header-offset)-10rem))] flex-col gap-2 px-margin-mobile pb-safe-area md:hidden">
          <div className="grid shrink-0 grid-cols-[3rem_1fr_3rem] items-end gap-2">
            <div aria-hidden="true" />
            <div className="pointer-events-auto flex justify-center">
              <SearchRadiusControl
                radiusKm={displaySearchRadiusKm}
                onDecrease={decreaseSearchRadius}
                onIncrease={increaseSearchRadius}
              />
            </div>
            <div className="pointer-events-auto flex flex-col gap-2">
              <button
                type="button"
                onClick={toggleMapStyle}
                className="glass flex h-12 w-12 items-center justify-center rounded-full border border-glass-border shadow-lg transition-transform active:scale-95"
                aria-label={
                  mapStyleId === 'streets' ? 'Switch to satellite view' : 'Switch to map view'
                }
              >
                <MaterialIcon
                  name={mapStyleId === 'streets' ? 'satellite_alt' : 'map'}
                  className="text-primary"
                />
              </button>
              <button
                type="button"
                onClick={recenter}
                className="glass flex h-12 w-12 items-center justify-center rounded-full border border-glass-border shadow-lg transition-transform active:scale-95"
                aria-label="My location"
              >
                <MaterialIcon name="my_location" className="text-primary" />
              </button>
            </div>
          </div>
          {selected && !exploreLocationMessage ? (
            <div className="pointer-events-auto min-h-0 flex-1 overflow-y-auto">
              <ExplorePreviewCard place={selected} userLocation={userLocation} variant="mobile" />
            </div>
          ) : null}
        </div>

        {/* Desktop: right detail card (xl+); md-lg uses sidebar panel above */}
        {selected ? (
          <div className="pointer-events-none absolute bottom-8 right-6 z-map-overlay hidden max-h-[calc(100vh-10rem)] w-[min(24rem,calc(100vw-26rem))] overflow-y-auto xl:block xl:right-8">
            <ExplorePreviewCard place={selected} userLocation={userLocation} variant="desktop" />
          </div>
        ) : null}

        {/* Desktop: map controls centered in the map corridor */}
        <div className="pointer-events-none absolute bottom-8 left-1/2 z-map-overlay hidden -translate-x-1/2 md:flex">
          <div className="glass-panel pointer-events-auto flex items-center gap-4 rounded-full border border-glass-border px-6 py-3 shadow-xl">
            <button
              type="button"
              onClick={recenter}
              className="flex h-10 w-10 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:text-primary"
              aria-label="My location"
            >
              <MaterialIcon name="my_location" />
            </button>
            <div className="h-6 w-px bg-outline-variant/30" />
            <button
              type="button"
              onClick={toggleMapStyle}
              className="flex h-10 w-10 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:text-primary"
              aria-label={
                mapStyleId === 'streets' ? 'Switch to satellite view' : 'Switch to map view'
              }
            >
              <MaterialIcon name={mapStyleId === 'streets' ? 'satellite_alt' : 'map'} />
            </button>
            <div className="h-6 w-px bg-outline-variant/30" />
            <SearchRadiusControl
              radiusKm={displaySearchRadiusKm}
              onDecrease={decreaseSearchRadius}
              onIncrease={increaseSearchRadius}
              variant="panel"
            />
          </div>
        </div>
      </main>
    </div>
  );
}
