import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  Compass,
  Info,
  LocateFixed,
  MapPin,
  Maximize2,
  Minimize2,
  Minus,
  Navigation,
  Play,
  Plus,
  Search,
  Shield,
  Truck,
  X,
} from 'lucide-react';
import { useResqSwarm } from '../context/ResqSwarmContext';
import {
  DEMO_DESTINATIONS,
  getStockStatus,
  KEY_DISTRICT_PLACES,
  WAREHOUSE_GEO_POSITIONS,
  WAREHOUSE_LOCATIONS,
  type GeoPoint,
} from '../data/demoData';
import type { DemoRoute } from '../types/resqswarm';
import {
  HazardStatusText,
  IncidentStatusText,
  ORDER_STATUS_LABELS,
  OrderStatusText,
  SeverityText,
  StockStatusText,
  VEHICLE_STATUS_LABELS,
  VehicleStatusText,
} from '../components/ui/CommonUI';
import { GoogleEmergencyMap } from '../components/map/GoogleEmergencyMap';
import { LeafletEmergencyMap } from '../components/map/LeafletEmergencyMap';
import {
  buildLocalSearchItems,
  getPlaceById,
  getShelterById,
  type LocalSearchItem,
  type MapCameraCommand,
  type MapCameraCommandInput,
  type MapFilterState,
  type MapSelection,
  type SearchedPlace,
} from '../components/map/mapDataHelpers';

function LocalOnlySearchBox({
  items,
  onSelectItem,
}: {
  items: LocalSearchItem[];
  onSelectItem: (item: LocalSearchItem) => void;
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 7);
    return items
      .filter(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.categoryLabel.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [items, query]);

  return (
    <div ref={boxRef} className="relative w-full">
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
          placeholder="Search Rajampet, Nandalur, depots, shelters, vehicles..."
          aria-label="Search for a location on the map"
          className="w-full pl-9 pr-8 py-2 text-xs bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Clear search"
            className="absolute right-2 p-1 text-slate-400 hover:text-slate-700"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {open && (
        <div className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-md shadow-lg z-40 max-h-72 overflow-y-auto divide-y divide-slate-100">
          <p className="px-3 py-1.5 text-[10px] font-semibold text-slate-500 bg-slate-50">
            RESQSWARM Locations (DEMO DATA)
          </p>
          {matches.length === 0 ? (
            <p className="px-3 py-3 text-xs text-slate-500">
              No matching places found. Try Rajampet, Nandalur, Cheyyeru, or Kadapa.
            </p>
          ) : (
            matches.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectItem(item);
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
            ))
          )}
        </div>
      )}
    </div>
  );
}

export function RoutePlanningPage() {
  const {
    state,
    setActivePage,
    setRoutePrefillDraft,
    openSimulationModal,
    pushToast,
  } = useResqSwarm();

  const googleMapsApiKey = (
    (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) ?? ''
  ).trim();
  const hasGoogleKey = googleMapsApiKey.length > 0;

  const [mapEngine, setMapEngine] = useState<'google' | 'osm'>(hasGoogleKey ? 'google' : 'osm');
  const [googleFailed, setGoogleFailed] = useState(false);

  const [selectedDestination, setSelectedDestination] = useState<string>('All');
  const [selectedWarehouse, setSelectedWarehouse] = useState<string>('All');
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>(
    state.fleet.find((v) => v.status === 'Available')?.id ?? state.fleet[0]?.id ?? ''
  );
  const [focusedRouteId, setFocusedRouteId] = useState<string>('RTE-01');
  const [mapSelection, setMapSelection] = useState<MapSelection>({ kind: 'incident', id: 'INC-101' });

  const [filters, setFilters] = useState<MapFilterState>({
    showEmergencies: true,
    showWarehouses: true,
    showVehicles: true,
    showRoutes: true,
    showShelters: true,
  });

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [cameraCommand, setCameraCommand] = useState<MapCameraCommand | null>(null);
  const cmdSeqRef = useRef(0);

  const [userLocation, setUserLocation] = useState<GeoPoint | null>(null);
  const [locatingUser, setLocatingUser] = useState(false);
  const [searchedPlace, setSearchedPlace] = useState<SearchedPlace | null>(null);

  // Switch cleanly to OpenStreetMap if Google Maps reports quota/auth failure
  useEffect(() => {
    const handleQuota = () => {
      setGoogleFailed(true);
      setMapEngine('osm');
    };
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuota);
  }, []);

  // Allow Escape key to close Full-Screen Map mode
  useEffect(() => {
    if (!isFullscreen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isFullscreen]);

  const sendCameraCommand = useCallback((cmd: MapCameraCommandInput) => {
    cmdSeqRef.current += 1;
    setCameraCommand({ ...cmd, seq: cmdSeqRef.current });
  }, []);

  const handleGoogleFailure = useCallback(() => {
    setGoogleFailed(true);
    setMapEngine('osm');
    pushToast({
      type: 'info',
      title: 'Switched to OpenStreetMap',
      description: 'Google Maps tiles were unavailable, so OpenStreetMap is active now.',
    });
  }, [pushToast]);

  const handleShowMyLocation = useCallback(() => {
    if (!navigator.geolocation) {
      pushToast({
        type: 'warning',
        title: 'Location not supported',
        description: 'Your browser does not support sharing your current location.',
      });
      return;
    }

    setLocatingUser(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords: GeoPoint = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setUserLocation(coords);
        setMapSelection({ kind: 'user-location', position: coords });
        sendCameraCommand({ type: 'focus', position: coords, zoom: 14 });
        setLocatingUser(false);
        pushToast({
          type: 'success',
          title: 'Current location shown',
          description: 'Centered the map on your browser location.',
        });
      },
      (err) => {
        setLocatingUser(false);
        const msg =
          err.code === err.PERMISSION_DENIED
            ? 'Please allow location permission in your browser to see your current spot.'
            : 'Could not read your current location right now. Please try again.';
        pushToast({
          type: 'warning',
          title: 'Location unavailable',
          description: msg,
        });
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, [pushToast, sendCameraCommand]);

  const selectedVehicleForEta =
    state.fleet.find((v) => v.id === selectedVehicleId) ?? state.fleet[0] ?? null;

  const vehicleSpeedMultiplier = useMemo(() => {
    if (!selectedVehicleForEta) return 1;
    const t = selectedVehicleForEta.vehicleType.toLowerCase();
    if (t.includes('tanker') || t.includes('large') || t.includes('heavy')) return 1.15;
    if (t.includes('pickup') || t.includes('fast')) return 0.9;
    return 1.0;
  }, [selectedVehicleForEta]);

  const matchingRoutes = useMemo(() => {
    return state.routes
      .filter((r) => {
        if (selectedDestination !== 'All' && r.destination !== selectedDestination) return false;
        if (selectedWarehouse !== 'All' && r.originWarehouse !== selectedWarehouse) return false;
        return true;
      })
      .sort((a, b) => {
        const order = { Safe: 0, Caution: 1, Blocked: 2 };
        if (order[a.hazardStatus] !== order[b.hazardStatus]) {
          return order[a.hazardStatus] - order[b.hazardStatus];
        }
        return a.estimatedTimeMin - b.estimatedTimeMin;
      });
  }, [state.routes, selectedDestination, selectedWarehouse]);

  const matchingRouteIds = useMemo(
    () => new Set(matchingRoutes.map((r) => r.id)),
    [matchingRoutes]
  );

  const activeRoute: DemoRoute | null =
    matchingRoutes.find((r) => r.id === focusedRouteId) ?? matchingRoutes[0] ?? null;

  const destinationOptions = useMemo(() => {
    const incidentLocs = state.incidents.map((i) => i.location);
    return Array.from(new Set([...DEMO_DESTINATIONS, ...incidentLocs]));
  }, [state.incidents]);

  const localSearchItems = useMemo(
    () => buildLocalSearchItems(state.incidents, state.fleet, state.orders),
    [state.incidents, state.fleet, state.orders]
  );

  const handleLocalItemSelected = useCallback(
    (item: LocalSearchItem) => {
      setMapSelection(item.selection);
      sendCameraCommand({ type: 'focus', position: item.position, zoom: 13 });
    },
    [sendCameraCommand]
  );

  const handleGooglePlaceSelected = useCallback(
    (place: SearchedPlace) => {
      setSearchedPlace(place);
      setMapSelection({ kind: 'searched', place });
      sendCameraCommand({ type: 'focus', position: place.position, zoom: 13 });
    },
    [sendCameraCommand]
  );

  const handleAssignToOrder = (route: DemoRoute) => {
    if (route.hazardStatus === 'Blocked') {
      pushToast({
        type: 'warning',
        title: 'Road Blocked (DEMO DATA)',
        description: 'Please pick a Safe or Use Caution road before creating a delivery.',
      });
      return;
    }

    const matchingIncident = state.incidents.find(
      (i) => i.location === route.destination && i.status !== 'Resolved'
    );
    const usableVehicle =
      selectedVehicleForEta && selectedVehicleForEta.status === 'Available'
        ? selectedVehicleForEta.id
        : state.fleet.find((v) => v.status === 'Available')?.id;

    setRoutePrefillDraft({
      incidentId: matchingIncident?.id,
      routeId: route.id,
      vehicleId: usableVehicle,
    });
    setActivePage('orders');
    pushToast({
      type: 'info',
      title: 'Route selected for delivery',
      description: `${route.name} is ready in Supply Deliveries.`,
    });
  };

  // Resolve selected details for the inspector card
  const inspectedIncident =
    mapSelection.kind === 'incident'
      ? state.incidents.find((i) => i.id === mapSelection.id) ?? null
      : null;
  const inspectedVehicle =
    mapSelection.kind === 'vehicle'
      ? state.fleet.find((v) => v.id === mapSelection.id) ?? null
      : null;
  const inspectedRoute =
    mapSelection.kind === 'route'
      ? state.routes.find((r) => r.id === mapSelection.id) ?? activeRoute
      : null;
  const inspectedWarehouse = mapSelection.kind === 'warehouse' ? mapSelection.name : null;
  const inspectedShelter =
    mapSelection.kind === 'shelter' ? getShelterById(mapSelection.id) : null;
  const inspectedPlace =
    mapSelection.kind === 'place' ? getPlaceById(mapSelection.id) : null;
  const inspectedSearched =
    mapSelection.kind === 'searched' ? mapSelection.place : null;
  const inspectedUserLoc =
    mapSelection.kind === 'user-location' ? mapSelection.position : null;

  // Quick-jump key district locations requested by user
  const quickLocations = useMemo(
    () => [
      ...KEY_DISTRICT_PLACES.map((p) => ({
        key: p.id,
        label: p.name,
        position: p.position,
        selection: { kind: 'place', id: p.id } as MapSelection,
      })),
      ...Object.entries(WAREHOUSE_GEO_POSITIONS).map(([name, info]) => ({
        key: name,
        label: info.shortName,
        position: info.position,
        selection: { kind: 'warehouse', name } as MapSelection,
      })),
    ],
    []
  );

  const openEmergencyCount = state.incidents.filter((i) => i.status !== 'Resolved').length;
  const availableVehicleCount = state.fleet.filter((v) => v.status === 'Available').length;
  const deliveringVehicleCount = state.fleet.filter(
    (v) => v.status === 'In Transit' || v.status === 'Assigned'
  ).length;

  const usingGoogle = mapEngine === 'google' && hasGoogleKey && !googleFailed;

  const renderDetailsContent = () => (
    <div className="text-xs">
      {inspectedIncident && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono font-semibold text-slate-500">
                  {inspectedIncident.id}
                </span>
                <SeverityText severity={inspectedIncident.severity} />
                <span className="text-slate-300">·</span>
                <IncidentStatusText status={inspectedIncident.status} />
              </div>
              <h4 className="text-sm font-semibold text-slate-900 mt-1">
                {inspectedIncident.name}
              </h4>
              <p className="text-slate-600 mt-0.5">
                Location: <strong className="text-slate-800">{inspectedIncident.location}</strong> ·{' '}
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {inspectedIncident.affectedPeople.toLocaleString()}
                </span>{' '}
                people affected (DEMO DATA)
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsFullscreen(false);
                  openSimulationModal(inspectedIncident.id);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-orange-600 hover:bg-orange-700 rounded-md"
              >
                <Play className="w-3.5 h-3.5" />
                Test Response
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsFullscreen(false);
                  setActivePage('incidents');
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md"
              >
                Open Emergencies
              </button>
            </div>
          </div>
          <p className="text-slate-600 leading-relaxed">{inspectedIncident.description}</p>
          <div className="pt-2 border-t border-slate-100">
            <span className="block text-[11px] font-semibold text-slate-700 mb-1.5">
              Supplies Needed
            </span>
            <div className="flex flex-wrap gap-2">
              {inspectedIncident.requiredSupplies.map((req, idx) => (
                <span
                  key={idx}
                  className="px-2.5 py-1 bg-slate-50 border border-slate-200 rounded text-[11px] text-slate-800 font-mono tabular-nums"
                >
                  {req.quantity} {req.unit} {req.itemName}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {inspectedWarehouse && (() => {
        const items = state.inventory.filter((i) => i.warehouseLocation === inspectedWarehouse);
        const totalUnits = items.reduce((s, i) => s + i.availableQuantity, 0);
        const geo = WAREHOUSE_GEO_POSITIONS[inspectedWarehouse];
        return (
          <div className="space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-slate-900">{inspectedWarehouse}</h4>
                {geo && <p className="text-[11px] text-slate-500 mt-0.5">{geo.address}</p>}
                <p className="text-slate-600 mt-1">
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {items.length}
                  </span>{' '}
                  item types stored ·{' '}
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {totalUnits.toLocaleString()}
                  </span>{' '}
                  total units in stock
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsFullscreen(false);
                  setActivePage('inventory');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md"
              >
                <Boxes className="w-3.5 h-3.5" />
                Open Available Supplies
              </button>
            </div>
            <div className="divide-y divide-slate-100 border border-slate-200 rounded">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="px-3 py-2 flex items-center justify-between gap-2"
                >
                  <span className="text-slate-800">{item.itemName}</span>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono font-semibold tabular-nums text-slate-900">
                      {item.availableQuantity} {item.unit}
                    </span>
                    <StockStatusText status={getStockStatus(item)} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })()}

      {inspectedVehicle && (() => {
        const linkedOrder = inspectedVehicle.assignedOrderId
          ? state.orders.find((o) => o.id === inspectedVehicle.assignedOrderId) ?? null
          : null;
        return (
          <div className="space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-semibold text-slate-900">
                    {inspectedVehicle.vehicleCode}
                  </span>
                  <VehicleStatusText status={inspectedVehicle.status} />
                </div>
                <p className="text-slate-700 mt-0.5">
                  {inspectedVehicle.vehicleType} · Driver:{' '}
                  <strong className="text-slate-900">{inspectedVehicle.driverName}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsFullscreen(false);
                  setActivePage('fleet');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md"
              >
                <Truck className="w-3.5 h-3.5" />
                Manage Vehicles
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
              <div>
                <span className="block text-slate-500">Load Limit</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5 block">
                  {inspectedVehicle.capacityKg.toLocaleString()} kg
                </span>
              </div>
              <div>
                <span className="block text-slate-500">Sample Position (DEMO DATA)</span>
                <span className="font-medium text-slate-800 mt-0.5 block">
                  {inspectedVehicle.currentLocation}
                </span>
              </div>
              <div>
                <span className="block text-slate-500">Delivery Status</span>
                <span className="font-medium text-slate-800 mt-0.5 block">
                  {linkedOrder ? (
                    <span className="inline-flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono font-semibold">{linkedOrder.id}</span>
                      <OrderStatusText status={linkedOrder.status} />
                      <span className="text-slate-500">→ {linkedOrder.destination}</span>
                    </span>
                  ) : (
                    'Ready for new assignment'
                  )}
                </span>
              </div>
            </div>
          </div>
        );
      })()}

      {inspectedShelter && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <span className="text-[11px] font-semibold text-red-800">
                Emergency Shelter · {inspectedShelter.status}
              </span>
              <h4 className="text-sm font-semibold text-slate-900 mt-0.5">
                {inspectedShelter.name}
              </h4>
              <p className="text-slate-600 mt-0.5">{inspectedShelter.area}</p>
            </div>
            <span className="font-mono tabular-nums text-xs font-semibold text-slate-900">
              {inspectedShelter.currentOccupancy} / {inspectedShelter.capacityPeople} people
            </span>
          </div>
          <p className="text-slate-600 leading-relaxed">{inspectedShelter.notes}</p>
        </div>
      )}

      {inspectedPlace && (
        <div className="space-y-2">
          <span className="text-[11px] font-semibold text-slate-500">
            {inspectedPlace.subtitle} · DEMO DATA
          </span>
          <h4 className="text-sm font-semibold text-slate-900">{inspectedPlace.name}</h4>
          <p className="text-slate-600 leading-relaxed">{inspectedPlace.description}</p>
          <p className="font-mono text-[11px] text-slate-500 tabular-nums">
            Coordinates: {inspectedPlace.position.lat.toFixed(4)}° N,{' '}
            {inspectedPlace.position.lng.toFixed(4)}° E
          </p>
        </div>
      )}

      {inspectedSearched && (
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[11px] font-semibold text-slate-500">
                {inspectedSearched.source === 'google_places'
                  ? 'Google Maps Search Result'
                  : 'RESQSWARM Location'}
              </span>
              <h4 className="text-sm font-semibold text-slate-900 mt-0.5">
                {inspectedSearched.name}
              </h4>
              <p className="text-slate-600 mt-0.5">{inspectedSearched.address}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSearchedPlace(null);
                const firstOpen = state.incidents.find((i) => i.status !== 'Resolved');
                setMapSelection(
                  firstOpen
                    ? { kind: 'incident', id: firstOpen.id }
                    : { kind: 'place', id: 'LOC-RAJAMPET' }
                );
              }}
              className="text-xs text-slate-500 hover:text-slate-900 underline"
            >
              Clear Pin
            </button>
          </div>
          <p className="font-mono text-[11px] text-slate-500 tabular-nums">
            Coordinates: {inspectedSearched.position.lat.toFixed(5)},{' '}
            {inspectedSearched.position.lng.toFixed(5)}
          </p>
        </div>
      )}

      {inspectedUserLoc && (
        <div className="space-y-2">
          <span className="text-[11px] font-semibold text-sky-700">
            Your Current Location (Live Browser Permission)
          </span>
          <h4 className="text-sm font-semibold text-slate-900">Operator Device Position</h4>
          <p className="font-mono text-[11px] text-slate-600 tabular-nums">
            {inspectedUserLoc.lat.toFixed(5)}° N, {inspectedUserLoc.lng.toFixed(5)}° E
          </p>
          <p className="text-slate-600">
            This pin shows your real browser location only. Emergency sites, supply centres, vehicles, and routes on the map remain DEMO DATA.
          </p>
        </div>
      )}

      {inspectedRoute && mapSelection.kind === 'route' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-slate-500 font-semibold">
                  {inspectedRoute.id}
                </span>
                <HazardStatusText status={inspectedRoute.hazardStatus} />
                <span className="text-[11px] text-slate-400">· DEMO DATA</span>
              </div>
              <h4 className="text-sm font-semibold text-slate-900 mt-1">
                {inspectedRoute.name}
              </h4>
              <p className="text-slate-600 mt-0.5">
                {inspectedRoute.originWarehouse} → {inspectedRoute.destination}
              </p>
            </div>
            <button
              type="button"
              disabled={inspectedRoute.hazardStatus === 'Blocked'}
              onClick={() => {
                setIsFullscreen(false);
                handleAssignToOrder(inspectedRoute);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 disabled:text-slate-500 rounded-md whitespace-nowrap"
            >
              <Navigation className="w-3.5 h-3.5" />
              Use This Route
            </button>
          </div>
          <p className="text-slate-600">{inspectedRoute.hazardNotes}</p>
          <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-slate-100 font-mono tabular-nums text-slate-700">
            <span>Distance: {inspectedRoute.distanceKm} km</span>
            <span>·</span>
            <span>
              Sample Driving Time: About{' '}
              {Math.round(inspectedRoute.estimatedTimeMin * vehicleSpeedMultiplier)} min
            </span>
          </div>
        </div>
      )}

      {!inspectedIncident &&
        !inspectedVehicle &&
        !(inspectedRoute && mapSelection.kind === 'route') &&
        !inspectedWarehouse &&
        !inspectedShelter &&
        !inspectedPlace &&
        !inspectedSearched &&
        !inspectedUserLoc && (
          <div className="py-2 text-slate-500">
            Select any emergency, supply centre, vehicle, shelter, or delivery route on the map to
            inspect its details.
          </div>
        )}
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Control Room Map Workspace (Normal or Full-Screen) */}
      <section
        aria-label="RESQSWARM Interactive Emergency Control Map"
        className={
          isFullscreen
            ? 'fixed inset-0 z-50 bg-white flex flex-col w-screen h-screen'
            : 'bg-white border border-slate-200 rounded-md overflow-hidden flex flex-col'
        }
      >
        {/* Top Navy Control-Room Bar */}
        <div className="bg-[#0F172A] text-white px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shrink-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
            <h2 className="text-sm font-semibold text-white whitespace-nowrap">
              RESQSWARM Control Room Map
            </h2>
            <span className="text-slate-500 hidden sm:inline">|</span>
            <span className="text-[11px] font-mono text-orange-300 font-semibold whitespace-nowrap">
              DEMO DATA
            </span>
            <span className="text-xs text-slate-300 truncate">
              Rajampet · Nandalur · Cheyyeru Basin · Kadapa (Sample locations &amp; simulated routes)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Map Provider Switcher (Google Maps preferred when key available, OpenStreetMap fallback) */}
            <div className="inline-flex items-center bg-slate-800 border border-slate-700 rounded-md p-0.5 text-[11px]">
              {hasGoogleKey && !googleFailed && (
                <button
                  type="button"
                  onClick={() => setMapEngine('google')}
                  className={`px-2.5 py-1 rounded font-medium transition-colors whitespace-nowrap ${
                    usingGoogle
                      ? 'bg-white text-slate-900'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Google Maps
                </button>
              )}
              <button
                type="button"
                onClick={() => setMapEngine('osm')}
                className={`px-2.5 py-1 rounded font-medium transition-colors whitespace-nowrap ${
                  !usingGoogle
                    ? 'bg-white text-slate-900'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                OpenStreetMap
              </button>
            </div>

            <button
              type="button"
              onClick={handleShowMyLocation}
              disabled={locatingUser}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 rounded-md transition-colors whitespace-nowrap disabled:opacity-60"
            >
              <LocateFixed className="w-3.5 h-3.5 text-orange-400" />
              {locatingUser ? 'Finding Location…' : 'My Location'}
            </button>

            <button
              type="button"
              onClick={() => setIsFullscreen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-orange-600 hover:bg-orange-700 text-white rounded-md transition-colors whitespace-nowrap"
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5" />
                  Exit Full Screen
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5" />
                  Full Screen
                </>
              )}
            </button>
          </div>
        </div>

        {/* Layer Filter & Quick Location Jump Strip */}
        <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-col xl:flex-row xl:items-center justify-between gap-2.5 shrink-0">
          {/* Show / Hide Layer Filters */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-[11px] font-semibold text-slate-500 mr-1">Layers:</span>
            <button
              type="button"
              onClick={() =>
                setFilters((f) => ({ ...f, showEmergencies: !f.showEmergencies }))
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-xs font-medium transition-colors whitespace-nowrap ${
                filters.showEmergencies
                  ? 'bg-red-50 border-red-300 text-red-900'
                  : 'bg-white border-slate-200 text-slate-400'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-red-600 inline-block" />
              Emergencies ({openEmergencyCount})
            </button>

            <button
              type="button"
              onClick={() =>
                setFilters((f) => ({ ...f, showWarehouses: !f.showWarehouses }))
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-xs font-medium transition-colors whitespace-nowrap ${
                filters.showWarehouses
                  ? 'bg-blue-50 border-blue-300 text-blue-900'
                  : 'bg-white border-slate-200 text-slate-400'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-sm bg-blue-600 inline-block" />
              Supply Centres (3)
            </button>

            <button
              type="button"
              onClick={() =>
                setFilters((f) => ({ ...f, showVehicles: !f.showVehicles }))
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-xs font-medium transition-colors whitespace-nowrap ${
                filters.showVehicles
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                  : 'bg-white border-slate-200 text-slate-400'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block" />
              Vehicles ({state.fleet.length})
            </button>

            <button
              type="button"
              onClick={() =>
                setFilters((f) => ({ ...f, showShelters: !f.showShelters }))
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-xs font-medium transition-colors whitespace-nowrap ${
                filters.showShelters
                  ? 'bg-red-50/70 border-red-200 text-red-900'
                  : 'bg-white border-slate-200 text-slate-400'
              }`}
            >
              <Shield className="w-3 h-3 text-red-800" />
              Shelters (4)
            </button>

            <button
              type="button"
              onClick={() =>
                setFilters((f) => ({ ...f, showRoutes: !f.showRoutes }))
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-xs font-medium transition-colors whitespace-nowrap ${
                filters.showRoutes
                  ? 'bg-slate-900 border-slate-900 text-white'
                  : 'bg-white border-slate-200 text-slate-400'
              }`}
            >
              Routes ({matchingRoutes.length})
            </button>
          </div>

          {/* Quick Jump to Key Locations */}
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="text-slate-500 font-medium">Jump to:</span>
            {quickLocations.map((loc) => (
              <button
                key={loc.key}
                type="button"
                onClick={() => {
                  setMapSelection(loc.selection);
                  sendCameraCommand({ type: 'focus', position: loc.position, zoom: 13 });
                }}
                className="px-2 py-1 bg-white hover:bg-slate-100 border border-slate-200 rounded text-slate-700 font-medium transition-colors whitespace-nowrap"
              >
                {loc.label}
              </button>
            ))}
          </div>
        </div>

        {/* Main Interactive Map Canvas (uses most of the screen) */}
        <div
          className={`relative w-full bg-slate-100 ${
            isFullscreen ? 'flex-1 min-h-0' : 'h-[66vh] min-h-[540px] lg:h-[72vh]'
          }`}
        >
          {/* OpenStreetMap Local Search Box (Google Maps renders its Places + Local search box inside APIProvider) */}
          {!usingGoogle && (
            <div className="absolute top-3 left-3 z-[400] w-[calc(100%-6.5rem)] max-w-md">
              <LocalOnlySearchBox
                items={localSearchItems}
                onSelectItem={handleLocalItemSelected}
              />
            </div>
          )}

          {/* Right-Side Control Room Zoom & Reset Buttons */}
          <div className="absolute top-3 right-3 z-[400] flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => sendCameraCommand({ type: 'zoom-in' })}
              aria-label="Zoom in"
              title="Zoom in"
              className="w-9 h-9 bg-white hover:bg-slate-50 text-slate-900 border border-slate-300 rounded-md shadow-sm flex items-center justify-center transition-colors"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => sendCameraCommand({ type: 'zoom-out' })}
              aria-label="Zoom out"
              title="Zoom out"
              className="w-9 h-9 bg-white hover:bg-slate-50 text-slate-900 border border-slate-300 rounded-md shadow-sm flex items-center justify-center transition-colors"
            >
              <Minus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => sendCameraCommand({ type: 'reset' })}
              aria-label="Reset map view to Rajampet area"
              title="Reset map view"
              className="w-9 h-9 bg-white hover:bg-slate-50 text-slate-900 border border-slate-300 rounded-md shadow-sm flex items-center justify-center transition-colors"
            >
              <Compass className="w-4 h-4" />
            </button>
          </div>

          {/* Active Real Tile Map Engine */}
          {usingGoogle ? (
            <GoogleEmergencyMap
              apiKey={googleMapsApiKey}
              incidents={state.incidents}
              fleet={state.fleet}
              routes={state.routes}
              matchingRouteIds={matchingRouteIds}
              orders={state.orders}
              filters={filters}
              selection={mapSelection}
              onSelect={setMapSelection}
              activeRouteId={activeRoute?.id ?? null}
              onSelectRoute={setFocusedRouteId}
              cameraCommand={cameraCommand}
              userLocation={userLocation}
              searchedPlace={searchedPlace}
              onPlaceSelected={handleGooglePlaceSelected}
              localSearchItems={localSearchItems}
              onLocalItemSelected={handleLocalItemSelected}
              onAuthOrLoadFailure={handleGoogleFailure}
            />
          ) : (
            <LeafletEmergencyMap
              incidents={state.incidents}
              fleet={state.fleet}
              routes={state.routes}
              matchingRouteIds={matchingRouteIds}
              orders={state.orders}
              filters={filters}
              selection={mapSelection}
              onSelect={setMapSelection}
              activeRouteId={activeRoute?.id ?? null}
              onSelectRoute={setFocusedRouteId}
              cameraCommand={cameraCommand}
              userLocation={userLocation}
              searchedPlace={searchedPlace}
              isFullscreen={isFullscreen}
            />
          )}

          {/* Full-Screen Selected Item Drawer */}
          {isFullscreen && (
            <div className="hidden md:block absolute bottom-4 right-4 z-[400] w-96 max-w-[calc(100vw-2rem)] bg-white/95 backdrop-blur-xs border border-slate-300 rounded-md shadow-lg p-4 max-h-64 overflow-y-auto">
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-200">
                <span className="text-xs font-semibold text-slate-900">Selected Location Details</span>
                <span className="text-[10px] font-mono font-semibold text-orange-700">DEMO DATA</span>
              </div>
              {renderDetailsContent()}
            </div>
          )}
        </div>

        {/* Bottom Legend & Honest DEMO DATA Strip */}
        <div className="px-4 py-2.5 bg-white border-t border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-2 text-[11px] text-slate-600 shrink-0">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
              <span className="w-3 h-3 rounded-full bg-red-600 inline-block" />
              Emergency ({openEmergencyCount})
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
              <span className="w-3 h-3 rounded-sm bg-blue-600 inline-block" />
              Supply Centre (3)
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
              <span className="w-3 h-3 rounded-full bg-emerald-600 inline-block" />
              Available Vehicle ({availableVehicleCount})
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
              <span className="w-3 h-3 rounded-full bg-orange-600 inline-block" />
              Delivering Supplies ({deliveringVehicleCount})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-red-800 inline-block" />
              Shelter
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-0.5 bg-emerald-600 inline-block" /> Safe Road
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-0.5 bg-orange-500 inline-block" /> Caution
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-0.5 border-t-2 border-dashed border-red-600 inline-block" /> Blocked
            </span>
          </div>

          <span className="inline-flex items-center gap-1.5 text-slate-500 shrink-0">
            <Info className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>
              <strong className="text-slate-800">DEMO DATA:</strong> Sample locations &amp; simulated routes (not live GPS or traffic).
            </span>
          </span>
        </div>
      </section>

      {/* Operational Route Planner & Inspector Below the Full Map */}
      {!isFullscreen && (
        <>
          {/* Filter & Vehicle Selector Bar */}
          <div className="bg-white border border-slate-200 rounded-md p-4 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Filter Delivery Area
              </label>
              <select
                value={selectedDestination}
                onChange={(e) => setSelectedDestination(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:border-slate-900"
              >
                <option value="All">All Sample Areas</option>
                {destinationOptions.map((dest) => (
                  <option key={dest} value={dest}>
                    {dest}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Starting Supply Centre
              </label>
              <select
                value={selectedWarehouse}
                onChange={(e) => setSelectedWarehouse(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:border-slate-900"
              >
                <option value="All">All Supply Centres</option>
                {WAREHOUSE_LOCATIONS.map((wh) => (
                  <option key={wh} value={wh}>
                    {wh}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Vehicle to Use (for Sample Driving Time)
              </label>
              <select
                value={selectedVehicleId}
                onChange={(e) => setSelectedVehicleId(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:border-slate-900"
              >
                {state.fleet.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.vehicleCode} — {v.vehicleType} ({VEHICLE_STATUS_LABELS[v.status]})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Selected Location Details + Delivery Routes Split */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            {/* Selected Map Item Details */}
            <section className="xl:col-span-6 bg-white border border-slate-200 rounded-md overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">Selected Location Details</h3>
                <span className="text-[11px] font-mono text-slate-500">
                  {mapSelection.kind === 'user-location'
                    ? 'Live Browser Location'
                    : mapSelection.kind === 'searched' &&
                        mapSelection.place.source === 'google_places'
                      ? 'Google Places'
                      : 'DEMO DATA'}
                </span>
              </div>
              <div className="p-5">{renderDetailsContent()}</div>
            </section>

            {/* Simulated Delivery Routes List */}
            <section className="xl:col-span-6 bg-white border border-slate-200 rounded-md flex flex-col overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Delivery Routes ({matchingRoutes.length})
                  </h3>
                  <p className="text-xs text-slate-500">
                    Simulated warehouse-to-emergency routes (DEMO DATA · safest shown first)
                  </p>
                </div>
                {selectedDestination !== 'All' && (
                  <button
                    type="button"
                    onClick={() => setSelectedDestination('All')}
                    className="text-xs text-slate-600 hover:text-slate-900 underline whitespace-nowrap"
                  >
                    Show All
                  </button>
                )}
              </div>

              <div className="divide-y divide-slate-200 overflow-y-auto max-h-[420px]">
                {matchingRoutes.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    <AlertTriangle className="w-5 h-5 text-slate-400 mx-auto mb-2" />
                    No sample roads match this warehouse and area. Change "Starting Supply Centre"
                    to <strong>All Supply Centres</strong> to see all routes.
                  </div>
                ) : (
                  matchingRoutes.map((route) => {
                    const isSelected = activeRoute?.id === route.id;
                    const adjustedEta = Math.round(route.estimatedTimeMin * vehicleSpeedMultiplier);

                    return (
                      <div
                        key={route.id}
                        onClick={() => {
                          setFocusedRouteId(route.id);
                          setMapSelection({ kind: 'route', id: route.id });
                          const originGeo = WAREHOUSE_GEO_POSITIONS[route.originWarehouse]?.position;
                          if (originGeo) {
                            sendCameraCommand({ type: 'focus', position: originGeo, zoom: 11 });
                          }
                        }}
                        className={`p-4 cursor-pointer transition-colors ${
                          isSelected ? 'bg-slate-50' : 'hover:bg-slate-50/60'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-900">{route.name}</p>
                            <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1 flex-wrap">
                              <MapPin className="w-3 h-3 shrink-0" />
                              <span>{route.originWarehouse}</span>
                              <span>→</span>
                              <span>{route.destination}</span>
                            </p>
                          </div>
                          <span className="font-mono text-[11px] text-slate-400 shrink-0">
                            {route.id}
                          </span>
                        </div>

                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <HazardStatusText status={route.hazardStatus} />
                          <div className="font-mono tabular-nums text-slate-700 text-[11px]">
                            <span>{route.distanceKm} km</span>
                            <span className="mx-1.5 text-slate-300">·</span>
                            <span>About {adjustedEta} min (demo)</span>
                          </div>
                        </div>

                        <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                          {route.hazardNotes}
                        </p>

                        {isSelected && (
                          <div className="mt-3 pt-2.5 border-t border-slate-200 flex items-center justify-between gap-2">
                            <span className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                              <Truck className="w-3.5 h-3.5" />
                              {selectedVehicleForEta
                                ? selectedVehicleForEta.vehicleCode
                                : 'No vehicle picked'}
                            </span>
                            <button
                              type="button"
                              disabled={route.hazardStatus === 'Blocked'}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleAssignToOrder(route);
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 disabled:text-slate-500 rounded-md whitespace-nowrap"
                            >
                              Use This Route
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
