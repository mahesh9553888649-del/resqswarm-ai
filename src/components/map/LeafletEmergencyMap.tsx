import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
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
  escapeHtml,
  getIncidentGeoPosition,
  getRouteGeoPath,
  getRouteStrokeColor,
  getVehicleGeoPosition,
  getVehicleMarkerColor,
  type MapCameraCommand,
  type MapFilterState,
  type MapSelection,
  type SearchedPlace,
} from './mapDataHelpers';
import { ORDER_STATUS_LABELS, VEHICLE_STATUS_LABELS } from '../ui/CommonUI';

interface LeafletEmergencyMapProps {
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
  isFullscreen: boolean;
}

function createPinDivIcon(bg: string, symbol: string, size: number, selected: boolean, shape: 'circle' | 'square' | 'pill' = 'circle'): L.DivIcon {
  const ring = selected ? 'box-shadow: 0 0 0 3px #0F172A, 0 2px 6px rgba(15,23,42,0.35);' : 'box-shadow: 0 2px 6px rgba(15,23,42,0.3);';
  const radius = shape === 'square' ? '6px' : shape === 'pill' ? '999px' : '50%';
  const width = shape === 'pill' ? `${Math.max(44, size + 16)}px` : `${size}px`;
  const height = `${size}px`;

  return L.divIcon({
    className: 'resqswarm-leaflet-pin',
    html: `<div style="width:${width};height:${height};background:${bg};color:#FFFFFF;border:2px solid #FFFFFF;border-radius:${radius};display:flex;align-items:center;justify-content:center;font-weight:700;font-size:${shape === 'pill' ? '10px' : '11px'};font-family:'IBM Plex Mono',monospace;${ring}cursor:pointer;white-space:nowrap;padding:${shape === 'pill' ? '0 6px' : '0'};">${escapeHtml(symbol)}</div>`,
    iconSize: [shape === 'pill' ? Math.max(44, size + 16) : size, size],
    iconAnchor: [shape === 'pill' ? Math.max(44, size + 16) / 2 : size / 2, size / 2],
  });
}

export function LeafletEmergencyMap({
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
  isFullscreen,
}: LeafletEmergencyMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelect);
  const onSelectRouteRef = useRef(onSelectRoute);

  onSelectRef.current = onSelect;
  onSelectRouteRef.current = onSelectRoute;

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [DEFAULT_MAP_CENTER.lat, DEFAULT_MAP_CENTER.lng],
      zoom: DEFAULT_MAP_ZOOM,
      zoomControl: false,
      attributionControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Recalculate tile size on fullscreen toggle
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 120);
    return () => window.clearTimeout(timer);
  }, [isFullscreen]);

  // Execute imperative camera commands (zoom in/out, reset, focus)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !cameraCommand) return;

    if (cameraCommand.type === 'zoom-in') {
      map.zoomIn();
    } else if (cameraCommand.type === 'zoom-out') {
      map.zoomOut();
    } else if (cameraCommand.type === 'reset') {
      map.setView([DEFAULT_MAP_CENTER.lat, DEFAULT_MAP_CENTER.lng], DEFAULT_MAP_ZOOM, {
        animate: true,
      });
    } else if (cameraCommand.type === 'focus') {
      map.setView(
        [cameraCommand.position.lat, cameraCommand.position.lng],
        cameraCommand.zoom ?? 13,
        { animate: true }
      );
    }
  }, [cameraCommand]);

  // Render overlays whenever data or filters change
  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    // 1. Delivery Routes
    if (filters.showRoutes) {
      routes.forEach((route) => {
        const path = getRouteGeoPath(route).map((p) => [p.lat, p.lng] as [number, number]);
        const isMatched = matchingRouteIds.has(route.id);
        const isSelected =
          (selection.kind === 'route' && selection.id === route.id) || activeRouteId === route.id;
        const color = getRouteStrokeColor(route.hazardStatus);

        const polyline = L.polyline(path, {
          color,
          weight: isSelected ? 6 : isMatched ? 4 : 2.5,
          opacity: isSelected ? 0.95 : isMatched ? 0.72 : 0.25,
          dashArray: route.hazardStatus === 'Blocked' ? '8 7' : undefined,
        });

        polyline.bindPopup(
          `<div style="font-size:12px;line-height:1.45;min-width:200px;">
            <div style="font-weight:700;color:#0F172A;">${escapeHtml(route.name)}</div>
            <div style="color:#475569;margin-top:2px;">${escapeHtml(route.originWarehouse)} → ${escapeHtml(route.destination)}</div>
            <div style="margin-top:4px;font-weight:600;color:${color};">Status: ${escapeHtml(route.hazardStatus)} (DEMO DATA)</div>
            <div style="color:#334155;margin-top:2px;">${route.distanceKm} km · About ${route.estimatedTimeMin} min</div>
          </div>`
        );

        polyline.on('click', () => {
          onSelectRouteRef.current(route.id);
          onSelectRef.current({ kind: 'route', id: route.id });
        });

        polyline.addTo(group);
      });
    }

    // 2. Key District Towns / Landmarks (Rajampet, Nandalur, Cheyyeru Basin)
    KEY_DISTRICT_PLACES.forEach((place) => {
      const isSelected = selection.kind === 'place' && selection.id === place.id;
      const marker = L.marker([place.position.lat, place.position.lng], {
        icon: createPinDivIcon('#0F172A', place.name.slice(0, 3).toUpperCase(), 24, isSelected, 'circle'),
      });
      marker.bindTooltip(`${place.name} (DEMO DATA)`, { direction: 'top', offset: [0, -10] });
      marker.bindPopup(
        `<div style="font-size:12px;line-height:1.45;min-width:190px;">
          <div style="font-weight:700;color:#0F172A;">${escapeHtml(place.name)}</div>
          <div style="color:#475569;">${escapeHtml(place.subtitle)}</div>
          <div style="margin-top:4px;color:#334155;">${escapeHtml(place.description)}</div>
        </div>`
      );
      marker.on('click', () => onSelectRef.current({ kind: 'place', id: place.id }));
      marker.addTo(group);
    });

    // 3. Supply Centres (Blue)
    if (filters.showWarehouses) {
      Object.entries(WAREHOUSE_GEO_POSITIONS).forEach(([name, info]) => {
        const isSelected = selection.kind === 'warehouse' && selection.name === name;
        const marker = L.marker([info.position.lat, info.position.lng], {
          icon: createPinDivIcon('#2563EB', 'WH', 28, isSelected, 'square'),
        });
        marker.bindTooltip(`${info.shortName} — Supply Centre`, { direction: 'top', offset: [0, -12] });
        marker.bindPopup(
          `<div style="font-size:12px;line-height:1.45;min-width:200px;">
            <div style="font-weight:700;color:#1D4ED8;">Supply Centre</div>
            <div style="font-weight:700;color:#0F172A;margin-top:2px;">${escapeHtml(name)}</div>
            <div style="color:#475569;margin-top:2px;">${escapeHtml(info.address)}</div>
          </div>`
        );
        marker.on('click', () => onSelectRef.current({ kind: 'warehouse', name }));
        marker.addTo(group);
      });
    }

    // 4. Emergency Shelters (Deep Red / Shelter)
    if (filters.showShelters) {
      EMERGENCY_SHELTERS.forEach((shelter) => {
        const isSelected = selection.kind === 'shelter' && selection.id === shelter.id;
        const marker = L.marker([shelter.position.lat, shelter.position.lng], {
          icon: createPinDivIcon('#991B1B', 'SH', 24, isSelected, 'square'),
        });
        marker.bindTooltip(`${shelter.name} (DEMO DATA)`, { direction: 'top', offset: [0, -10] });
        marker.bindPopup(
          `<div style="font-size:12px;line-height:1.45;min-width:200px;">
            <div style="font-weight:700;color:#991B1B;">Emergency Shelter · ${escapeHtml(shelter.status)}</div>
            <div style="font-weight:700;color:#0F172A;margin-top:2px;">${escapeHtml(shelter.name)}</div>
            <div style="color:#475569;margin-top:2px;">${escapeHtml(shelter.area)}</div>
            <div style="color:#334155;margin-top:4px;">Occupancy: ${shelter.currentOccupancy} / ${shelter.capacityPeople} people</div>
          </div>`
        );
        marker.on('click', () => onSelectRef.current({ kind: 'shelter', id: shelter.id }));
        marker.addTo(group);
      });
    }

    // 5. Emergency Locations (Red)
    if (filters.showEmergencies) {
      const openIncidents = incidents.filter((i) => i.status !== 'Resolved');
      openIncidents.forEach((inc, idx) => {
        const pos = getIncidentGeoPosition(inc, idx, openIncidents);
        const isSelected = selection.kind === 'incident' && selection.id === inc.id;
        const marker = L.marker([pos.lat, pos.lng], {
          icon: createPinDivIcon('#DC2626', '!', 30, isSelected, 'circle'),
        });
        marker.bindTooltip(`${inc.id}: ${inc.name} (${inc.severity})`, {
          direction: 'top',
          offset: [0, -12],
        });
        marker.bindPopup(
          `<div style="font-size:12px;line-height:1.45;min-width:210px;">
            <div style="font-weight:700;color:#DC2626;">Emergency (${escapeHtml(inc.severity)}) · DEMO DATA</div>
            <div style="font-weight:700;color:#0F172A;margin-top:2px;">${escapeHtml(inc.id)}: ${escapeHtml(inc.name)}</div>
            <div style="color:#475569;margin-top:2px;">${escapeHtml(inc.location)} · ${inc.affectedPeople.toLocaleString()} people affected</div>
          </div>`
        );
        marker.on('click', () => onSelectRef.current({ kind: 'incident', id: inc.id }));
        marker.addTo(group);
      });
    }

    // 6. Vehicles (Green = Available, Orange = Delivering Supplies)
    if (filters.showVehicles) {
      fleet.forEach((veh, idx) => {
        const pos = getVehicleGeoPosition(veh, idx, orders);
        const isSelected = selection.kind === 'vehicle' && selection.id === veh.id;
        const bg = getVehicleMarkerColor(veh);
        const shortNum = veh.vehicleCode.split('-').pop() ?? veh.id;
        const linkedOrder = veh.assignedOrderId
          ? orders.find((o) => o.id === veh.assignedOrderId) ?? null
          : null;

        const marker = L.marker([pos.lat, pos.lng], {
          icon: createPinDivIcon(bg, shortNum, 24, isSelected, 'pill'),
        });
        marker.bindTooltip(`${veh.vehicleCode} — ${VEHICLE_STATUS_LABELS[veh.status]} (DEMO DATA)`, {
          direction: 'top',
          offset: [0, -10],
        });
        marker.bindPopup(
          `<div style="font-size:12px;line-height:1.45;min-width:200px;">
            <div style="font-weight:700;color:${bg};">${escapeHtml(VEHICLE_STATUS_LABELS[veh.status])} · DEMO DATA</div>
            <div style="font-weight:700;color:#0F172A;margin-top:2px;">${escapeHtml(veh.vehicleCode)} (${escapeHtml(veh.vehicleType)})</div>
            <div style="color:#475569;margin-top:2px;">Driver: ${escapeHtml(veh.driverName)}</div>
            <div style="color:#334155;margin-top:2px;">Sample Spot: ${escapeHtml(veh.currentLocation)}</div>
            ${
              linkedOrder
                ? `<div style="color:#EA580C;font-weight:600;margin-top:3px;">Delivery ${escapeHtml(linkedOrder.id)}: ${escapeHtml(ORDER_STATUS_LABELS[linkedOrder.status])} → ${escapeHtml(linkedOrder.destination)}</div>`
                : ''
            }
          </div>`
        );
        marker.on('click', () => onSelectRef.current({ kind: 'vehicle', id: veh.id }));
        marker.addTo(group);
      });
    }

    // 7. Searched Place Marker
    if (searchedPlace) {
      const marker = L.marker([searchedPlace.position.lat, searchedPlace.position.lng], {
        icon: createPinDivIcon('#0F172A', 'P', 28, true, 'circle'),
      });
      marker.bindPopup(
        `<div style="font-size:12px;line-height:1.45;min-width:180px;">
          <div style="font-weight:700;color:#0F172A;">${escapeHtml(searchedPlace.name)}</div>
          <div style="color:#475569;margin-top:2px;">${escapeHtml(searchedPlace.address)}</div>
        </div>`
      );
      marker.on('click', () => onSelectRef.current({ kind: 'searched', place: searchedPlace }));
      marker.addTo(group);
    }

    // 8. User's Live Browser Location
    if (userLocation) {
      const marker = L.circleMarker([userLocation.lat, userLocation.lng], {
        radius: 9,
        color: '#FFFFFF',
        weight: 3,
        fillColor: '#0284C7',
        fillOpacity: 1,
      });
      marker.bindPopup(
        `<div style="font-size:12px;line-height:1.45;">
          <div style="font-weight:700;color:#0369A1;">Your Current Location</div>
          <div style="color:#475569;margin-top:2px;">Shared via browser location permission</div>
          <div style="font-family:monospace;color:#334155;margin-top:2px;">${userLocation.lat.toFixed(5)}, ${userLocation.lng.toFixed(5)}</div>
        </div>`
      );
      marker.on('click', () =>
        onSelectRef.current({ kind: 'user-location', position: userLocation })
      );
      marker.addTo(group);
    }
  }, [
    incidents,
    fleet,
    routes,
    matchingRouteIds,
    orders,
    filters,
    selection,
    activeRouteId,
    userLocation,
    searchedPlace,
  ]);

  return (
    <div
      ref={containerRef}
      className="w-full h-full min-h-[520px] z-0"
      aria-label="OpenStreetMap interactive emergency map"
    />
  );
}
