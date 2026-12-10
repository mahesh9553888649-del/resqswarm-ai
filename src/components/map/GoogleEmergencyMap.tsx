import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APILoadingStatus,
  APIProvider,
  InfoWindow,
  Map as GoogleMap,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  Boxes,
  MapPin,
  Search,
  Shield,
  Truck,
  X,
} from 'lucide-react';
import {
  DEFAULT_MAP_CENTER,
  DEFAULT_MAP_ZOOM,
  EMERGENCY_SHELTERS,
  KEY_DISTRICT_PLACES,
  WAREHOUSE_GEO_POSITIONS,
  type GeoPoint,
} from '../../data/demoData';
import type { DemoRoute, FleetVehicle, Incident, ReliefOrder } from '../../types/resqswarm';
import {
  getIncidentGeoPosition,
  getPlaceById,
  getRouteGeoPath,
  getRouteStrokeColor,
  getShelterById,
  getVehicleGeoPosition,
  getVehicleMarkerColor,
  type LocalSearchItem,
  type MapCameraCommand,
  type MapFilterState,
  type MapSelection,
  type SearchedPlace,
} from './mapDataHelpers';
import { ORDER_STATUS_LABELS, VEHICLE_STATUS_LABELS } from '../ui/CommonUI';

interface GoogleEmergencyMapProps {
  apiKey: string;
  incidents: Incident[];
  fleet: FleetVehicle[];
  routes: DemoRoute[];
  matchingRouteIds: Set<string>;
  orders: ReliefOrder[];
  filters: MapFilterState;
  selection: MapSelection;
  onSelect: (sel: MapSelection) => void;
  activeRouteId: string | null;
  onSelectRoute: (routeId: string) => void;
  cameraCommand: MapCameraCommand | null;
  userLocation: GeoPoint | null;
  searchedPlace: SearchedPlace | null;
  onPlaceSelected: (place: SearchedPlace) => void;
  localSearchItems: LocalSearchItem[];
  onLocalItemSelected: (item: LocalSearchItem) => void;
  onAuthOrLoadFailure: () => void;
}

function isQuotaError(err: unknown): boolean {
  const text = String(err ?? '');
  return (
    text.includes('429') ||
    text.includes('RESOURCE_EXHAUSTED') ||
    text.includes('OVER_QUERY_LIMIT') ||
    text.includes('QuotaExceeded')
  );
}

/**
 * Monitors Google Maps loading status and falls back gracefully on auth/load error.
 */
function ApiStatusWatcher({ onFailure }: { onFailure: () => void }) {
  const status = useApiLoadingStatus();
  const notifiedRef = useRef(false);
  const onFailureRef = useRef(onFailure);
  onFailureRef.current = onFailure;

  useEffect(() => {
    if (
      !notifiedRef.current &&
      (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE)
    ) {
      notifiedRef.current = true;
      if (status === APILoadingStatus.AUTH_FAILURE) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
      onFailureRef.current();
    }
  }, [status]);

  return null;
}

/**
 * Imperatively controls Google Map camera for Zoom In/Out, Reset, My Location, and Focus actions.
 */
function CameraController({ cameraCommand }: { cameraCommand: MapCameraCommand | null }) {
  const map = useMap();
  const lastSeqRef = useRef<number>(-1);

  useEffect(() => {
    if (!map || !cameraCommand || cameraCommand.seq === lastSeqRef.current) return;
    lastSeqRef.current = cameraCommand.seq;

    if (cameraCommand.type === 'zoom-in') {
      const current = map.getZoom() ?? DEFAULT_MAP_ZOOM;
      map.setZoom(Math.min(19, current + 1));
    } else if (cameraCommand.type === 'zoom-out') {
      const current = map.getZoom() ?? DEFAULT_MAP_ZOOM;
      map.setZoom(Math.max(6, current - 1));
    } else if (cameraCommand.type === 'reset') {
      map.panTo(DEFAULT_MAP_CENTER);
      map.setZoom(DEFAULT_MAP_ZOOM);
    } else if (cameraCommand.type === 'focus') {
      map.panTo(cameraCommand.position);
      map.setZoom(cameraCommand.zoom ?? 13);
    }
  }, [map, cameraCommand]);

  return null;
}

/**
 * Renders simulated delivery route polylines using imperative google.maps.Polyline instances stored in useRef.
 */
function RoutePolylines({
  routes,
  matchingRouteIds,
  visible,
  activeRouteId,
  selectedRouteId,
  onSelectRoute,
}: {
  routes: DemoRoute[];
  matchingRouteIds: Set<string>;
  visible: boolean;
  activeRouteId: string | null;
  selectedRouteId: string | null;
  onSelectRoute: (routeId: string) => void;
}) {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const onSelectRouteRef = useRef(onSelectRoute);
  onSelectRouteRef.current = onSelectRoute;

  const routeSignature = useMemo(
    () =>
      routes
        .map((r) => `${r.id}:${r.hazardStatus}:${matchingRouteIds.has(r.id) ? 1 : 0}`)
        .join('|'),
    [routes, matchingRouteIds]
  );

  useEffect(() => {
    // Clean up previous polylines
    polylinesRef.current.forEach((line) => line.setMap(null));
    polylinesRef.current = [];

    if (!map || !mapsLib || !visible) return;

    const created: google.maps.Polyline[] = [];

    routes.forEach((route) => {
      const path = getRouteGeoPath(route);
      const isMatched = matchingRouteIds.has(route.id);
      const isSelected = selectedRouteId === route.id || activeRouteId === route.id;
      const color = getRouteStrokeColor(route.hazardStatus);

      const isBlocked = route.hazardStatus === 'Blocked';
      const line = new mapsLib.Polyline({
        map,
        path,
        strokeColor: color,
        strokeWeight: isSelected ? 5.5 : isMatched ? 3.5 : 2,
        strokeOpacity: isBlocked ? 0 : isSelected ? 0.95 : isMatched ? 0.72 : 0.25,
        clickable: true,
        zIndex: isSelected ? 40 : isMatched ? 20 : 10,
        icons: isBlocked
          ? [
              {
                icon: {
                  path: 'M 0,-1 0,1',
                  strokeOpacity: isSelected ? 0.95 : 0.75,
                  strokeColor: color,
                  scale: isSelected ? 3.5 : 2.5,
                },
                offset: '0',
                repeat: '14px',
              },
            ]
          : undefined,
      });

      line.addListener('click', () => {
        onSelectRouteRef.current(route.id);
      });

      created.push(line);
    });

    polylinesRef.current = created;

    return () => {
      created.forEach((line) => line.setMap(null));
      polylinesRef.current = [];
    };
  }, [map, mapsLib, visible, routeSignature, activeRouteId, selectedRouteId, routes, matchingRouteIds]);

  return null;
}

/**
 * Modern Places API (New) autocomplete search box with session tokens + instant local RESQSWARM place search.
 * Strictly avoids legacy AutocompleteService / PlacesService.
 */
function PlacesSearchControl({
  localSearchItems,
  onLocalItemSelected,
  onPlaceSelected,
}: {
  localSearchItems: LocalSearchItem[];
  onLocalItemSelected: (item: LocalSearchItem) => void;
  onPlaceSelected: (place: SearchedPlace) => void;
}) {
  const placesLib = useMapsLibrary('places');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const trimmed = query.trim();

  const localMatches = useMemo(() => {
    if (!trimmed) return localSearchItems.slice(0, 6);
    const q = trimmed.toLowerCase();
    return localSearchItems
      .filter(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.categoryLabel.toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [localSearchItems, trimmed]);

  useEffect(() => {
    if (!placesLib) return;
    if (trimmed.length < 2) {
      lastFetchedKeyRef.current = null;
      setSuggestions([]);
      setSearchError(null);
      setIsLoading(false);
      return;
    }

    const requestKey = `places:${trimmed}`;
    if (lastFetchedKeyRef.current === requestKey) return;

    let cancelled = false;
    let completed = false;

    const timerId = window.setTimeout(() => {
      if (cancelled) return;
      lastFetchedKeyRef.current = requestKey;

      const { AutocompleteSessionToken, AutocompleteSuggestion } = placesLib;
      if (!sessionTokenRef.current) {
        sessionTokenRef.current = new AutocompleteSessionToken();
      }

      setIsLoading(true);
      setSearchError(null);

      AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: trimmed,
        sessionToken: sessionTokenRef.current,
        includedRegionCodes: ['in'],
        locationBias: {
          center: DEFAULT_MAP_CENTER,
          radius: 50000,
        },
        internalUsageAttributionIds: ['gmp_mcp_codeassist_v1_aistudio'],
      })
        .then((res) => {
          if (cancelled) return;
          completed = true;
          setSuggestions((res.suggestions ?? []).slice(0, 5));
          setIsLoading(false);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          completed = true;
          setSuggestions([]);
          setIsLoading(false);
          if (isQuotaError(err)) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          }
          setSearchError('Could not load online place suggestions. You can still search RESQSWARM places.');
        });
    }, 320);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      if (!completed && lastFetchedKeyRef.current === requestKey) {
        lastFetchedKeyRef.current = null;
        setIsLoading(false);
      }
    };
  }, [placesLib, trimmed]);

  const handleSelectPrediction = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      if (!placesLib || !suggestion.placePrediction) return;
      const place = suggestion.placePrediction.toPlace();

      try {
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location', 'viewport'],
        });

        const loc = place.location;
        if (loc) {
          onPlaceSelected({
            name: place.displayName || suggestion.placePrediction.text.text,
            address: place.formattedAddress || 'Andhra Pradesh, India',
            position: { lat: loc.lat(), lng: loc.lng() },
            source: 'google_places',
          });
        }
        setQuery(place.displayName || suggestion.placePrediction.text.text);
        setOpen(false);
        setSuggestions([]);
        sessionTokenRef.current = null;
        lastFetchedKeyRef.current = null;
      } catch (err: unknown) {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setSearchError('Could not open place details right now.');
      }
    },
    [placesLib, onPlaceSelected]
  );

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative flex items-center">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
        <input
          type="text"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder="Search Rajampet, Nandalur, depots, shelters, or any place..."
          aria-label="Search for a place on the emergency map"
          className="w-full pl-9 pr-8 py-2 text-xs bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setSuggestions([]);
              setSearchError(null);
            }}
            aria-label="Clear search"
            className="absolute right-2 p-1 text-slate-400 hover:text-slate-700"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {open && (localMatches.length > 0 || suggestions.length > 0 || isLoading || searchError) && (
        <div className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-md shadow-lg z-40 max-h-80 overflow-y-auto divide-y divide-slate-100">
          {localMatches.length > 0 && (
            <div>
              <p className="px-3 py-1.5 text-[10px] font-semibold text-slate-500 bg-slate-50">
                RESQSWARM Locations (DEMO DATA)
              </p>
              {localMatches.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onLocalItemSelected(item);
                    setQuery(item.name);
                    setOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-slate-50 flex items-start justify-between gap-2 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-900 truncate">{item.name}</p>
                    <p className="text-[11px] text-slate-500 truncate">{item.subtitle}</p>
                  </div>
                  <span className="text-[10px] font-medium text-slate-500 shrink-0 mt-0.5">
                    {item.categoryLabel}
                  </span>
                </button>
              ))}
            </div>
          )}

          {trimmed.length >= 2 && (
            <div>
              <p className="px-3 py-1.5 text-[10px] font-semibold text-slate-500 bg-slate-50">
                Google Maps Places
              </p>
              {isLoading && (
                <p className="px-3 py-2 text-xs text-slate-500">Searching places…</p>
              )}
              {searchError && (
                <p className="px-3 py-2 text-xs text-amber-800 bg-amber-50">{searchError}</p>
              )}
              {!isLoading && !searchError && suggestions.length === 0 && (
                <p className="px-3 py-2 text-xs text-slate-500">No extra Google Places found.</p>
              )}
              {suggestions.map((sug) => {
                const pred = sug.placePrediction;
                if (!pred) return null;
                return (
                  <button
                    key={pred.placeId || pred.text.text}
                    type="button"
                    onClick={() => void handleSelectPrediction(sug)}
                    className="w-full text-left px-3 py-2 hover:bg-slate-50 flex items-center gap-2 transition-colors"
                  >
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="text-xs text-slate-800 truncate">{pred.text.text}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function GoogleEmergencyMap({
  apiKey,
  incidents,
  fleet,
  routes,
  matchingRouteIds,
  orders,
  filters,
  selection,
  onSelect,
  activeRouteId,
  onSelectRoute,
  cameraCommand,
  userLocation,
  searchedPlace,
  onPlaceSelected,
  localSearchItems,
  onLocalItemSelected,
  onAuthOrLoadFailure,
}: GoogleEmergencyMapProps) {
  const [infoOpen, setInfoOpen] = useState(false);

  const openIncidents = useMemo(
    () => incidents.filter((i) => i.status !== 'Resolved'),
    [incidents]
  );

  // Determine active InfoWindow position and content
  const activePopup = useMemo(() => {
    if (!infoOpen) return null;

    if (selection.kind === 'incident') {
      const idx = openIncidents.findIndex((i) => i.id === selection.id);
      if (idx === -1) return null;
      const inc = openIncidents[idx];
      return {
        position: getIncidentGeoPosition(inc, idx, openIncidents),
        tag: `Emergency (${inc.severity}) · DEMO DATA`,
        tagColor: 'text-red-700',
        title: `${inc.id}: ${inc.name}`,
        location: inc.location,
        detail: `${inc.affectedPeople.toLocaleString()} people affected · ${inc.type}`,
      };
    }

    if (selection.kind === 'warehouse') {
      const info = WAREHOUSE_GEO_POSITIONS[selection.name];
      if (!info) return null;
      return {
        position: info.position,
        tag: 'Supply Centre · DEMO DATA',
        tagColor: 'text-blue-700',
        title: selection.name,
        location: info.address,
        detail: 'Click "Open Available Supplies" in the details panel below to inspect stock.',
      };
    }

    if (selection.kind === 'vehicle') {
      const idx = fleet.findIndex((v) => v.id === selection.id);
      if (idx === -1) return null;
      const veh = fleet[idx];
      const linkedOrder = veh.assignedOrderId
        ? orders.find((o) => o.id === veh.assignedOrderId) ?? null
        : null;
      return {
        position: getVehicleGeoPosition(veh, idx, orders),
        tag: `${VEHICLE_STATUS_LABELS[veh.status]} · DEMO DATA`,
        tagColor: veh.status === 'Available' ? 'text-emerald-700' : 'text-orange-700',
        title: `${veh.vehicleCode} (${veh.vehicleType})`,
        location: `Sample spot: ${veh.currentLocation}`,
        detail: linkedOrder
          ? `Driver: ${veh.driverName} · Delivery ${linkedOrder.id} (${ORDER_STATUS_LABELS[linkedOrder.status]}) to ${linkedOrder.destination}`
          : `Driver: ${veh.driverName} · Carries up to ${veh.capacityKg.toLocaleString()} kg`,
      };
    }

    if (selection.kind === 'shelter') {
      const shelter = getShelterById(selection.id);
      if (!shelter) return null;
      return {
        position: shelter.position,
        tag: `Emergency Shelter · ${shelter.status}`,
        tagColor: 'text-red-800',
        title: shelter.name,
        location: shelter.area,
        detail: `Occupancy: ${shelter.currentOccupancy} / ${shelter.capacityPeople} people · ${shelter.notes}`,
      };
    }

    if (selection.kind === 'place') {
      const place = getPlaceById(selection.id);
      if (!place) return null;
      return {
        position: place.position,
        tag: `${place.subtitle} · DEMO DATA`,
        tagColor: 'text-slate-700',
        title: place.name,
        location: `${place.position.lat.toFixed(4)}, ${place.position.lng.toFixed(4)}`,
        detail: place.description,
      };
    }

    if (selection.kind === 'searched') {
      return {
        position: selection.place.position,
        tag: selection.place.source === 'google_places' ? 'Searched Place' : 'RESQSWARM Location',
        tagColor: 'text-slate-700',
        title: selection.place.name,
        location: selection.place.address,
        detail: `${selection.place.position.lat.toFixed(5)}, ${selection.place.position.lng.toFixed(5)}`,
      };
    }

    if (selection.kind === 'user-location') {
      return {
        position: selection.position,
        tag: 'Your Current Location',
        tagColor: 'text-sky-700',
        title: 'Browser Location',
        location: `${selection.position.lat.toFixed(5)}, ${selection.position.lng.toFixed(5)}`,
        detail: 'Shared via browser location permission.',
      };
    }

    return null;
  }, [infoOpen, selection, openIncidents, fleet, orders]);

  const handleMarkerSelect = (sel: MapSelection) => {
    onSelect(sel);
    setInfoOpen(true);
  };

  return (
    <APIProvider apiKey={apiKey} language="en" region="IN" libraries={['marker', 'places']}>
      <ApiStatusWatcher onFailure={onAuthOrLoadFailure} />

      <div className="relative w-full h-full">
        {/* Floating Top-Left Search Bar inside Google Map Provider so Places API (New) hook works */}
        <div className="absolute top-3 left-3 z-20 w-[calc(100%-6.5rem)] max-w-md">
          <PlacesSearchControl
            localSearchItems={localSearchItems}
            onLocalItemSelected={(item) => {
              onLocalItemSelected(item);
              setInfoOpen(true);
            }}
            onPlaceSelected={(place) => {
              onPlaceSelected(place);
              setInfoOpen(true);
            }}
          />
        </div>

        <GoogleMap
          mapId="DEMO_MAP_ID"
          defaultCenter={DEFAULT_MAP_CENTER}
          defaultZoom={DEFAULT_MAP_ZOOM}
          gestureHandling="greedy"
          disableDefaultUI={true}
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          style={{ width: '100%', height: '100%' }}
          onClick={() => setInfoOpen(false)}
        >
          <CameraController cameraCommand={cameraCommand} />

          <RoutePolylines
            routes={routes}
            matchingRouteIds={matchingRouteIds}
            visible={filters.showRoutes}
            activeRouteId={activeRouteId}
            selectedRouteId={selection.kind === 'route' ? selection.id : null}
            onSelectRoute={(routeId) => {
              onSelectRoute(routeId);
              onSelect({ kind: 'route', id: routeId });
              setInfoOpen(false);
            }}
          />

          {/* Key District Locations: Rajampet, Nandalur, Cheyyeru Basin */}
          {KEY_DISTRICT_PLACES.map((place) => {
            const isSelected = selection.kind === 'place' && selection.id === place.id;
            return (
              <AdvancedMarker
                key={place.id}
                position={place.position}
                title={`${place.name} — ${place.subtitle} (DEMO DATA)`}
                zIndex={isSelected ? 60 : 15}
                onClick={() => handleMarkerSelect({ kind: 'place', id: place.id })}
              >
                <div
                  className={`px-2 py-0.5 rounded bg-[#0F172A] text-white text-[10px] font-semibold border border-white shadow-sm whitespace-nowrap cursor-pointer ${
                    isSelected ? 'ring-2 ring-orange-500' : ''
                  }`}
                >
                  {place.name}
                </div>
              </AdvancedMarker>
            );
          })}

          {/* Supply Centres (Blue Markers) */}
          {filters.showWarehouses &&
            Object.entries(WAREHOUSE_GEO_POSITIONS).map(([name, info]) => {
              const isSelected = selection.kind === 'warehouse' && selection.name === name;
              return (
                <AdvancedMarker
                  key={`wh-${name}`}
                  position={info.position}
                  title={`${name} — Supply Centre (DEMO DATA)`}
                  zIndex={isSelected ? 70 : 30}
                  onClick={() => handleMarkerSelect({ kind: 'warehouse', name })}
                >
                  <div
                    className={`flex items-center gap-1 px-2 py-1 rounded bg-[#2563EB] text-white border-2 border-white shadow-md cursor-pointer ${
                      isSelected ? 'ring-2 ring-slate-900 scale-105' : ''
                    }`}
                  >
                    <Boxes className="w-3.5 h-3.5 shrink-0" />
                    <span className="text-[10px] font-semibold whitespace-nowrap hidden sm:inline">
                      {info.shortName}
                    </span>
                  </div>
                </AdvancedMarker>
              );
            })}

          {/* Emergency Shelters (Dark Red Shelter Markers) */}
          {filters.showShelters &&
            EMERGENCY_SHELTERS.map((shelter) => {
              const isSelected = selection.kind === 'shelter' && selection.id === shelter.id;
              return (
                <AdvancedMarker
                  key={shelter.id}
                  position={shelter.position}
                  title={`${shelter.name} — Emergency Shelter (DEMO DATA)`}
                  zIndex={isSelected ? 65 : 25}
                  onClick={() => handleMarkerSelect({ kind: 'shelter', id: shelter.id })}
                >
                  <div
                    className={`w-7 h-7 rounded bg-[#991B1B] text-white border-2 border-white shadow-md flex items-center justify-center cursor-pointer ${
                      isSelected ? 'ring-2 ring-slate-900 scale-110' : ''
                    }`}
                  >
                    <Shield className="w-3.5 h-3.5" />
                  </div>
                </AdvancedMarker>
              );
            })}

          {/* Emergency Locations (Red Markers) */}
          {filters.showEmergencies &&
            openIncidents.map((inc, idx) => {
              const pos = getIncidentGeoPosition(inc, idx, openIncidents);
              const isSelected = selection.kind === 'incident' && selection.id === inc.id;
              return (
                <AdvancedMarker
                  key={inc.id}
                  position={pos}
                  title={`${inc.id}: ${inc.name} (${inc.severity}) — DEMO DATA`}
                  zIndex={isSelected ? 80 : 45}
                  onClick={() => handleMarkerSelect({ kind: 'incident', id: inc.id })}
                >
                  <div
                    className={`flex items-center gap-1 px-2 py-1 rounded-full bg-[#DC2626] text-white border-2 border-white shadow-md cursor-pointer ${
                      isSelected ? 'ring-2 ring-slate-900 scale-105' : ''
                    }`}
                  >
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span className="text-[10px] font-mono font-bold whitespace-nowrap">
                      {inc.id}
                    </span>
                  </div>
                </AdvancedMarker>
              );
            })}

          {/* Vehicles (Green = Available, Orange = Delivering Supplies) */}
          {filters.showVehicles &&
            fleet.map((veh, idx) => {
              const pos = getVehicleGeoPosition(veh, idx, orders);
              const isSelected = selection.kind === 'vehicle' && selection.id === veh.id;
              const bgHex = getVehicleMarkerColor(veh);
              const shortCode = veh.vehicleCode.split('-').pop() ?? veh.id;

              return (
                <AdvancedMarker
                  key={veh.id}
                  position={pos}
                  title={`${veh.vehicleCode} (${VEHICLE_STATUS_LABELS[veh.status]}) — DEMO DATA`}
                  zIndex={isSelected ? 75 : 35}
                  onClick={() => handleMarkerSelect({ kind: 'vehicle', id: veh.id })}
                >
                  <div
                    style={{ backgroundColor: bgHex }}
                    className={`flex items-center gap-1 px-2 py-1 rounded-full text-white border-2 border-white shadow-md cursor-pointer ${
                      isSelected ? 'ring-2 ring-slate-900 scale-105' : ''
                    }`}
                  >
                    <Truck className="w-3 h-3 shrink-0" />
                    <span className="text-[10px] font-mono font-bold whitespace-nowrap">
                      {shortCode}
                    </span>
                  </div>
                </AdvancedMarker>
              );
            })}

          {/* Searched Place Marker */}
          {searchedPlace && (
            <AdvancedMarker
              position={searchedPlace.position}
              title={searchedPlace.name}
              zIndex={85}
              onClick={() => handleMarkerSelect({ kind: 'searched', place: searchedPlace })}
            >
              <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-900 text-white border-2 border-white shadow-md cursor-pointer">
                <MapPin className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                <span className="text-[10px] font-semibold whitespace-nowrap max-w-[140px] truncate">
                  {searchedPlace.name}
                </span>
              </div>
            </AdvancedMarker>
          )}

          {/* Browser Current Location Marker */}
          {userLocation && (
            <AdvancedMarker
              position={userLocation}
              title="Your Current Location"
              zIndex={90}
              onClick={() => handleMarkerSelect({ kind: 'user-location', position: userLocation })}
            >
              <div className="w-5 h-5 rounded-full bg-sky-600 border-[3px] border-white shadow-md ring-2 ring-sky-600/40 cursor-pointer" />
            </AdvancedMarker>
          )}

          {/* Synchronized InfoWindow */}
          {activePopup && (
            <InfoWindow
              position={activePopup.position}
              maxWidth={270}
              onCloseClick={() => setInfoOpen(false)}
            >
              <div className="text-xs text-slate-800 space-y-1 pr-1">
                <p className={`text-[11px] font-semibold ${activePopup.tagColor}`}>
                  {activePopup.tag}
                </p>
                <p className="text-sm font-semibold text-slate-900 leading-snug">
                  {activePopup.title}
                </p>
                <p className="text-[11px] text-slate-600">{activePopup.location}</p>
                <p className="text-[11px] text-slate-700 pt-1 border-t border-slate-100 leading-relaxed">
                  {activePopup.detail}
                </p>
              </div>
            </InfoWindow>
          )}
        </GoogleMap>
      </div>
    </APIProvider>
  );
}
