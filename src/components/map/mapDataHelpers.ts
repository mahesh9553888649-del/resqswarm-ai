import {
  DEFAULT_MAP_CENTER,
  DEMO_ROUTE_GEO_PATHS,
  EMERGENCY_SHELTERS,
  KEY_DISTRICT_PLACES,
  VEHICLE_GEO_POSITIONS,
  WAREHOUSE_GEO_POSITIONS,
  ZONE_GEO_POSITIONS,
  type EmergencyShelter,
  type GeoPoint,
  type KeyDistrictPlace,
} from '../../data/demoData';
import type { DemoRoute, FleetVehicle, Incident, ReliefOrder } from '../../types/resqswarm';

export type MapSelection =
  | { kind: 'route'; id: string }
  | { kind: 'warehouse'; name: string }
  | { kind: 'incident'; id: string }
  | { kind: 'vehicle'; id: string }
  | { kind: 'shelter'; id: string }
  | { kind: 'place'; id: string }
  | { kind: 'searched'; place: SearchedPlace }
  | { kind: 'user-location'; position: GeoPoint };

export interface SearchedPlace {
  name: string;
  address: string;
  position: GeoPoint;
  source: 'google_places' | 'resqswarm_demo';
}

export interface MapFilterState {
  showEmergencies: boolean;
  showWarehouses: boolean;
  showVehicles: boolean;
  showRoutes: boolean;
  showShelters: boolean;
}

export type MapCameraCommandInput =
  | { type: 'zoom-in' }
  | { type: 'zoom-out' }
  | { type: 'reset' }
  | { type: 'focus'; position: GeoPoint; zoom?: number };

export type MapCameraCommand = MapCameraCommandInput & { seq: number };

export interface LocalSearchItem {
  id: string;
  name: string;
  subtitle: string;
  categoryLabel: string;
  position: GeoPoint;
  selection: MapSelection;
}

export function getIncidentGeoPosition(
  incident: Incident,
  index: number,
  allIncidents: Incident[]
): GeoPoint {
  const zone = ZONE_GEO_POSITIONS[incident.location];
  const base = zone ? zone.position : { lat: 14.205, lng: 79.16 };

  const sameLocBefore = allIncidents
    .slice(0, index)
    .filter((other) => other.location === incident.location).length;

  if (sameLocBefore === 0) return base;
  return {
    lat: base.lat + sameLocBefore * 0.0085,
    lng: base.lng + sameLocBefore * 0.0095,
  };
}

export function getVehicleGeoPosition(
  vehicle: FleetVehicle,
  index: number,
  orders: ReliefOrder[]
): GeoPoint {
  // If vehicle is actively delivering on a known sample route, place it along that sample corridor
  if (vehicle.status === 'In Transit' && vehicle.assignedOrderId) {
    const order = orders.find((o) => o.id === vehicle.assignedOrderId);
    if (order) {
      const path = DEMO_ROUTE_GEO_PATHS[order.routeId];
      if (path && path.length >= 2) {
        const mid = path[Math.floor(path.length / 2)];
        return {
          lat: mid.lat + (index % 2) * 0.004,
          lng: mid.lng - (index % 2) * 0.004,
        };
      }
    }
  }

  const exact = VEHICLE_GEO_POSITIONS[vehicle.currentLocation];
  if (exact) return exact;

  const locLower = vehicle.currentLocation.toLowerCase();
  if (locLower.includes('kadapa')) {
    return { lat: 14.460 + (index % 3) * 0.006, lng: 78.832 + (index % 2) * 0.007 };
  }
  if (locLower.includes('nandalur') || locLower.includes('cheyyeru')) {
    return { lat: 14.267 + (index % 3) * 0.005, lng: 79.112 + (index % 2) * 0.006 };
  }
  if (locLower.includes('medical') || locLower.includes('annamayya')) {
    return { lat: 14.183 + (index % 3) * 0.004, lng: 79.141 + (index % 2) * 0.005 };
  }
  if (locLower.includes('pullampeta')) {
    return { lat: 14.118, lng: 79.215 };
  }
  if (locLower.includes('koduru')) {
    return { lat: 13.956, lng: 79.358 };
  }
  if (locLower.includes('chitvel')) {
    return { lat: 14.172, lng: 79.328 };
  }

  // Spread newly added vehicles slightly around Rajampet Depot so none overlap
  return {
    lat: 14.202 + (index % 3) * 0.0055,
    lng: 79.167 + Math.floor(index / 3) * 0.006,
  };
}

export function getRouteGeoPath(route: DemoRoute): GeoPoint[] {
  const existing = DEMO_ROUTE_GEO_PATHS[route.id];
  if (existing && existing.length >= 2) return existing;

  const origin = WAREHOUSE_GEO_POSITIONS[route.originWarehouse]?.position ?? DEFAULT_MAP_CENTER;
  const destination = ZONE_GEO_POSITIONS[route.destination]?.position ?? {
    lat: 14.2655,
    lng: 79.1245,
  };
  return [origin, destination];
}

export function getVehicleMarkerKind(vehicle: FleetVehicle): 'available' | 'delivering' | 'maintenance' {
  if (vehicle.status === 'Available') return 'available';
  if (vehicle.status === 'In Transit' || vehicle.status === 'Assigned') return 'delivering';
  return 'maintenance';
}

export function getVehicleMarkerColor(vehicle: FleetVehicle): string {
  const kind = getVehicleMarkerKind(vehicle);
  if (kind === 'available') return '#16A34A'; // Green: Available vehicles
  if (kind === 'delivering') return '#EA580C'; // Orange: Vehicles delivering supplies
  return '#64748B'; // Slate: Under repair
}

export function getRouteStrokeColor(status: DemoRoute['hazardStatus']): string {
  if (status === 'Safe') return '#16A34A';
  if (status === 'Caution') return '#EA580C';
  return '#DC2626';
}

export function escapeHtml(unsafe: string): string {
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildLocalSearchItems(
  incidents: Incident[],
  fleet: FleetVehicle[],
  orders: ReliefOrder[]
): LocalSearchItem[] {
  const items: LocalSearchItem[] = [];

  for (const place of KEY_DISTRICT_PLACES) {
    items.push({
      id: place.id,
      name: place.name,
      subtitle: `${place.subtitle} (DEMO DATA)`,
      categoryLabel: 'Location',
      position: place.position,
      selection: { kind: 'place', id: place.id },
    });
  }

  for (const [whName, info] of Object.entries(WAREHOUSE_GEO_POSITIONS)) {
    items.push({
      id: `wh-${whName}`,
      name: whName,
      subtitle: info.address,
      categoryLabel: 'Supply Centre',
      position: info.position,
      selection: { kind: 'warehouse', name: whName },
    });
  }

  for (const shelter of EMERGENCY_SHELTERS) {
    items.push({
      id: shelter.id,
      name: shelter.name,
      subtitle: `${shelter.area} · Capacity ${shelter.capacityPeople} (DEMO DATA)`,
      categoryLabel: 'Emergency Shelter',
      position: shelter.position,
      selection: { kind: 'shelter', id: shelter.id },
    });
  }

  const openIncidents = incidents.filter((i) => i.status !== 'Resolved');
  openIncidents.forEach((inc, idx) => {
    items.push({
      id: inc.id,
      name: `${inc.id}: ${inc.name}`,
      subtitle: `${inc.location} · ${inc.severity} urgency (DEMO DATA)`,
      categoryLabel: 'Emergency',
      position: getIncidentGeoPosition(inc, idx, openIncidents),
      selection: { kind: 'incident', id: inc.id },
    });
  });

  fleet.forEach((veh, idx) => {
    items.push({
      id: veh.id,
      name: `${veh.vehicleCode} — ${veh.vehicleType}`,
      subtitle: `Driver: ${veh.driverName} · ${veh.currentLocation}`,
      categoryLabel: 'Vehicle',
      position: getVehicleGeoPosition(veh, idx, orders),
      selection: { kind: 'vehicle', id: veh.id },
    });
  });

  return items;
}

export function getPlaceById(id: string): KeyDistrictPlace | null {
  return KEY_DISTRICT_PLACES.find((p) => p.id === id) ?? null;
}

export function getShelterById(id: string): EmergencyShelter | null {
  return EMERGENCY_SHELTERS.find((s) => s.id === id) ?? null;
}
