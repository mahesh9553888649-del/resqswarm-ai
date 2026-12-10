export type NavPage =
  | 'command-centre'
  | 'incidents'
  | 'inventory'
  | 'fleet'
  | 'routes'
  | 'orders'
  | 'ai-team'
  | 'reports'
  | 'activity-log'
  | 'settings';

export type IncidentType = 'Flood' | 'Cyclone' | 'Earthquake' | 'Fire' | 'Other';
export type SeverityLevel = 'Low' | 'Medium' | 'High' | 'Critical';
export type IncidentStatus = 'Active' | 'Responding' | 'Contained' | 'Resolved';

export interface RequiredSupply {
  itemName: string;
  quantity: number;
  unit: string;
}

export interface Incident {
  id: string;
  name: string;
  type: IncidentType;
  severity: SeverityLevel;
  location: string;
  affectedPeople: number;
  requiredSupplies: RequiredSupply[];
  description: string;
  status: IncidentStatus;
  createdAt: string;
  isDemoData: boolean;
}

export type SupplyCategory =
  | 'Drinking Water'
  | 'Food Packets'
  | 'Medical Kits'
  | 'First-Aid Supplies'
  | 'Blankets'
  | 'Essential Medicines';

export type StockStatus = 'In Stock' | 'Low Stock' | 'Out of Stock';

export interface SupplyItem {
  id: string;
  itemName: string;
  category: SupplyCategory;
  availableQuantity: number;
  reorderLevel: number;
  unit: string;
  supplierName: string;
  warehouseLocation: string;
  updatedAt: string;
}

export type VehicleStatus = 'Available' | 'Assigned' | 'In Transit' | 'Maintenance';

export interface FleetVehicle {
  id: string;
  vehicleCode: string;
  vehicleType: string;
  driverName: string;
  currentLocation: string;
  capacityKg: number;
  status: VehicleStatus;
  assignedOrderId: string | null;
}

export type RouteHazardStatus = 'Safe' | 'Caution' | 'Blocked';

export interface DemoRoute {
  id: string;
  name: string;
  originWarehouse: string;
  destination: string;
  distanceKm: number;
  estimatedTimeMin: number;
  hazardStatus: RouteHazardStatus;
  hazardNotes: string;
  corridorPoints: [number, number][];
}

export type OrderDeliveryStatus = 'Pending' | 'Assigned' | 'In Transit' | 'Delivered';

export interface OrderSupplyLine {
  supplyId: string;
  itemName: string;
  quantity: number;
  unit: string;
}

export interface OrderStatusStep {
  status: OrderDeliveryStatus;
  timestamp: string;
}

export interface ReliefOrder {
  id: string;
  incidentId: string;
  incidentName: string;
  destination: string;
  supplies: OrderSupplyLine[];
  vehicleId: string;
  vehicleCode: string;
  routeId: string;
  routeName: string;
  priority: SeverityLevel;
  status: OrderDeliveryStatus;
  createdAt: string;
  updatedAt: string;
  statusHistory?: OrderStatusStep[];
  createdByAgent?: boolean;
  notes?: string;
}

export type AgentRoleName =
  | 'Emergency Monitoring Agent'
  | 'Supply Management Agent'
  | 'Route Planning Agent'
  | 'Fleet Coordination Agent'
  | 'Central Coordination Agent';

export type AgentExecutionStatus = 'Idle' | 'Running' | 'Completed' | 'Warning';

export interface AgentSnapshot {
  role: AgentRoleName;
  shortDesc: string;
  status: AgentExecutionStatus;
  taskPerformed: string;
  result: string;
  timestamp: string;
}

export type ActivityType =
  | 'Monitoring'
  | 'Inventory'
  | 'Routing'
  | 'Fleet'
  | 'Coordination'
  | 'Dispatch';

export type ActivityStatus = 'Success' | 'Warning' | 'Error';

export interface ActivityLogEntry {
  id: string;
  agentName: AgentRoleName | 'Operations Desk';
  activityType: ActivityType;
  action: string;
  referenceId: string;
  result: string;
  timestamp: string;
  status: ActivityStatus;
}

export interface OperatorSettings {
  officerName: string;
  officerRole: string;
  commandDesk: string;
  simulationStepDelayMs: number;
  showDemoBanner: boolean;
}

export interface AllocationItem {
  supplyId: string;
  itemName: string;
  requestedQty: number;
  allocatedQty: number;
  unit: string;
  warehouseLocation: string;
}

export interface ShortageItem {
  itemName: string;
  requestedQty: number;
  availableQty: number;
  shortfall: number;
  unit: string;
}

export interface CoordinatedAgentPayload {
  mode: 'gemini_ai' | 'local_fallback';
  model: string;
  fallbackReason?: string;
  generatedAt: string;
  coordination: {
    emergencyMonitoring: {
      task: string;
      severityAssessment: string;
      urgencyLevel: SeverityLevel;
      estimatedLoadKg: number;
      resultSummary: string;
      keyFindings: string[];
    };
    supplyManagement: {
      task: string;
      canFulfillAll: boolean;
      allocations: AllocationItem[];
      shortages: ShortageItem[];
      primaryWarehouse: string;
      resultSummary: string;
    };
    routePlanning: {
      task: string;
      selectedRouteId: string | null;
      routeName: string;
      originWarehouse: string;
      destination: string;
      distanceKm: number;
      estimatedTimeMin: number;
      hazardStatus: RouteHazardStatus;
      routeAvailable: boolean;
      resultSummary: string;
    };
    fleetCoordination: {
      task: string;
      selectedVehicleId: string | null;
      vehicleCode: string;
      vehicleType: string;
      driverName: string;
      capacityKg: number;
      vehicleAvailable: boolean;
      resultSummary: string;
    };
    centralCoordination: {
      task: string;
      canDispatchOrder: boolean;
      recommendedPriority: SeverityLevel;
      missingResources: string[];
      resultSummary: string;
      actionPlan: string;
    };
  };
}

export interface LastSimulationRun {
  incidentId: string;
  incidentName: string;
  incidentLocation: string;
  createdOrderId: string | null;
  payload: CoordinatedAgentPayload;
  ranAt: string;
}

export interface RoutePrefillDraft {
  incidentId?: string;
  routeId?: string;
  vehicleId?: string;
}

export interface ResqSwarmState {
  incidents: Incident[];
  inventory: SupplyItem[];
  fleet: FleetVehicle[];
  routes: DemoRoute[];
  orders: ReliefOrder[];
  agents: AgentSnapshot[];
  activityLog: ActivityLogEntry[];
  settings: OperatorSettings;
  readNotificationIds: string[];
  lastSimulationRun: LastSimulationRun | null;
}
