import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createInitialDemoState, getStockStatus } from '../data/demoData';
import type {
  ActivityLogEntry,
  AgentRoleName,
  AgentSnapshot,
  CoordinatedAgentPayload,
  FleetVehicle,
  Incident,
  IncidentStatus,
  LastSimulationRun,
  NavPage,
  OperatorSettings,
  OrderDeliveryStatus,
  OrderStatusStep,
  OrderSupplyLine,
  ReliefOrder,
  ResqSwarmState,
  RoutePrefillDraft,
  SeverityLevel,
  SupplyItem,
  VehicleStatus,
} from '../types/resqswarm';

const STORAGE_KEY = 'resqswarm_state_v2';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  description?: string;
}

export interface SystemNotification {
  id: string;
  title: string;
  detail: string;
  severity: 'critical' | 'warning' | 'info';
  targetPage: NavPage;
  timestamp: string;
  read: boolean;
}

interface CreateOrderInput {
  incidentId: string;
  supplies: OrderSupplyLine[];
  vehicleId: string;
  routeId: string;
  priority: SeverityLevel;
  notes?: string;
  createdByAgent?: boolean;
}

interface CreateOrderResult {
  ok: boolean;
  order?: ReliefOrder;
  error?: string;
}

interface ResqSwarmContextValue {
  state: ResqSwarmState;
  activePage: NavPage;
  setActivePage: (page: NavPage) => void;
  simulationModalOpen: boolean;
  openSimulationModal: (preselectedIncidentId?: string | null) => void;
  closeSimulationModal: () => void;
  simulationTargetIncidentId: string | null;
  routePrefillDraft: RoutePrefillDraft | null;
  setRoutePrefillDraft: (draft: RoutePrefillDraft | null) => void;
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  notifications: SystemNotification[];
  unreadNotificationCount: number;
  markAllNotificationsRead: () => void;

  // Emergencies
  addIncident: (data: Omit<Incident, 'id' | 'createdAt'>) => Incident;
  updateIncident: (id: string, updates: Partial<Incident>) => void;
  updateIncidentStatus: (id: string, status: IncidentStatus) => void;
  deleteIncident: (id: string) => void;

  // Supplies
  addSupply: (data: Omit<SupplyItem, 'id' | 'updatedAt'>) => SupplyItem;
  updateSupply: (id: string, updates: Partial<Omit<SupplyItem, 'id'>>) => void;
  deleteSupply: (id: string) => void;

  // Vehicles
  addVehicle: (data: Omit<FleetVehicle, 'id' | 'assignedOrderId'>) => FleetVehicle;
  updateVehicle: (id: string, updates: Partial<Omit<FleetVehicle, 'id'>>) => void;
  updateVehicleStatus: (id: string, status: VehicleStatus) => void;
  deleteVehicle: (id: string) => void;

  // Deliveries
  createReliefOrder: (input: CreateOrderInput) => CreateOrderResult;
  updateOrderStatus: (orderId: string, newStatus: OrderDeliveryStatus) => void;

  // Helpers & Activities
  updateAgentSnapshot: (role: AgentRoleName, updates: Partial<Omit<AgentSnapshot, 'role'>>) => void;
  setLastSimulationRun: (run: LastSimulationRun | null) => void;
  addActivityLog: (entry: Omit<ActivityLogEntry, 'id' | 'timestamp'> & { timestamp?: string }) => void;
  clearActivityLog: () => void;
  requestAgentCoordination: (incident: Incident) => Promise<CoordinatedAgentPayload>;

  // Settings & Sample Data
  updateSettings: (updates: Partial<OperatorSettings>) => void;
  resetDemoData: () => void;
}

const ResqSwarmContext = createContext<ResqSwarmContextValue | null>(null);

function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function isValidLastSimulationRun(val: unknown): val is LastSimulationRun {
  if (!isRecord(val)) return false;
  if (typeof val.incidentId !== 'string' || typeof val.incidentName !== 'string') return false;
  if (!isRecord(val.payload) || !isRecord(val.payload.coordination)) return false;
  const c = val.payload.coordination;
  return (
    isRecord(c.emergencyMonitoring) &&
    isRecord(c.supplyManagement) &&
    isRecord(c.routePlanning) &&
    isRecord(c.fleetCoordination) &&
    isRecord(c.centralCoordination)
  );
}

function loadInitialState(): ResqSwarmState {
  const fallback = createInitialDemoState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return fallback;

    const validIncidents = Array.isArray(parsed.incidents)
      ? (parsed.incidents.filter(
          (i): i is Incident =>
            isRecord(i) &&
            typeof i.id === 'string' &&
            typeof i.name === 'string' &&
            Array.isArray(i.requiredSupplies)
        ) as Incident[])
      : fallback.incidents;

    const validInventory = Array.isArray(parsed.inventory)
      ? (parsed.inventory.filter(
          (s): s is SupplyItem =>
            isRecord(s) &&
            typeof s.id === 'string' &&
            typeof s.itemName === 'string' &&
            typeof s.availableQuantity === 'number'
        ) as SupplyItem[])
      : fallback.inventory;

    const validFleet = Array.isArray(parsed.fleet)
      ? (parsed.fleet.filter(
          (v): v is FleetVehicle =>
            isRecord(v) &&
            typeof v.id === 'string' &&
            typeof v.vehicleCode === 'string' &&
            typeof v.status === 'string'
        ) as FleetVehicle[])
      : fallback.fleet;

    const validRoutes =
      Array.isArray(parsed.routes) && parsed.routes.length > 0
        ? (parsed.routes.filter(
            (r): r is ResqSwarmState['routes'][number] =>
              isRecord(r) && typeof r.id === 'string' && typeof r.name === 'string'
          ) as ResqSwarmState['routes'])
        : fallback.routes;

    const validOrders = Array.isArray(parsed.orders)
      ? (parsed.orders.filter(
          (o): o is ReliefOrder =>
            isRecord(o) &&
            typeof o.id === 'string' &&
            typeof o.incidentId === 'string' &&
            Array.isArray(o.supplies)
        ) as ReliefOrder[])
      : fallback.orders;

    const validAgents =
      Array.isArray(parsed.agents) &&
      parsed.agents.length === 5 &&
      parsed.agents.every((a) => isRecord(a) && typeof a.role === 'string')
        ? (parsed.agents as AgentSnapshot[])
        : fallback.agents;

    const validActivityLog = Array.isArray(parsed.activityLog)
      ? (parsed.activityLog.filter(
          (l): l is ActivityLogEntry =>
            isRecord(l) && typeof l.id === 'string' && typeof l.action === 'string'
        ) as ActivityLogEntry[])
      : fallback.activityLog;

    const rawSettings = isRecord(parsed.settings) ? parsed.settings : {};
    const safeSettings: OperatorSettings = {
      officerName:
        typeof rawSettings.officerName === 'string' && rawSettings.officerName.trim()
          ? rawSettings.officerName
          : fallback.settings.officerName,
      officerRole:
        typeof rawSettings.officerRole === 'string' && rawSettings.officerRole.trim()
          ? rawSettings.officerRole
          : fallback.settings.officerRole,
      commandDesk:
        typeof rawSettings.commandDesk === 'string' && rawSettings.commandDesk.trim()
          ? rawSettings.commandDesk
          : fallback.settings.commandDesk,
      simulationStepDelayMs:
        typeof rawSettings.simulationStepDelayMs === 'number' &&
        Number.isFinite(rawSettings.simulationStepDelayMs) &&
        rawSettings.simulationStepDelayMs >= 200
          ? rawSettings.simulationStepDelayMs
          : fallback.settings.simulationStepDelayMs,
      showDemoBanner:
        typeof rawSettings.showDemoBanner === 'boolean'
          ? rawSettings.showDemoBanner
          : fallback.settings.showDemoBanner,
    };

    const validReadIds = Array.isArray(parsed.readNotificationIds)
      ? parsed.readNotificationIds.filter((id): id is string => typeof id === 'string')
      : [];

    return {
      incidents: validIncidents,
      inventory: validInventory,
      fleet: validFleet,
      routes: validRoutes.length > 0 ? validRoutes : fallback.routes,
      orders: validOrders,
      agents: validAgents,
      activityLog: validActivityLog,
      settings: safeSettings,
      readNotificationIds: validReadIds,
      lastSimulationRun: isValidLastSimulationRun(parsed.lastSimulationRun)
        ? parsed.lastSimulationRun
        : null,
    };
  } catch {
    return fallback;
  }
}

const STATUS_SEQUENCE: OrderDeliveryStatus[] = ['Pending', 'Assigned', 'In Transit', 'Delivered'];

function buildUpdatedStatusHistory(
  order: ReliefOrder,
  newStatus: OrderDeliveryStatus,
  nowIso: string
): OrderStatusStep[] {
  const existing = new Map<OrderDeliveryStatus, string>();
  if (Array.isArray(order.statusHistory) && order.statusHistory.length > 0) {
    for (const step of order.statusHistory) {
      existing.set(step.status, step.timestamp);
    }
  } else {
    existing.set('Pending', order.createdAt);
    const currentIdx = STATUS_SEQUENCE.indexOf(order.status);
    if (currentIdx >= 1) {
      existing.set(order.status, order.updatedAt);
    }
  }

  const targetIdx = STATUS_SEQUENCE.indexOf(newStatus);
  const nextHistory: OrderStatusStep[] = [];
  for (let i = 0; i <= targetIdx; i++) {
    const st = STATUS_SEQUENCE[i];
    if (st === newStatus) {
      nextHistory.push({ status: st, timestamp: nowIso });
    } else {
      nextHistory.push({ status: st, timestamp: existing.get(st) ?? order.createdAt });
    }
  }
  return nextHistory;
}

function generateId(prefix: string, existingIds: string[]): string {
  let maxNum = 100;
  for (const id of existingIds) {
    const match = id.match(/\d+$/);
    if (match) {
      const n = Number(match[0]);
      if (n > maxNum) maxNum = n;
    }
  }
  return `${prefix}-${maxNum + 1}`;
}

function friendlyOrderStatus(status: OrderDeliveryStatus): string {
  if (status === 'Pending') return 'Waiting';
  if (status === 'Assigned') return 'Ready to Go';
  if (status === 'In Transit') return 'On the Way';
  return 'Delivered Successfully';
}

function friendlyIncidentStatus(status: IncidentStatus): string {
  if (status === 'Active') return 'Open';
  if (status === 'Responding') return 'Help on the Way';
  if (status === 'Contained') return 'Under Control';
  return 'Finished';
}

export function ResqSwarmProvider({ children }: { children: React.ReactNode }) {
  const [state, setStateRaw] = useState<ResqSwarmState>(() => loadInitialState());
  const stateRef = useRef<ResqSwarmState>(state);

  const setState = useCallback(
    (updater: ResqSwarmState | ((prev: ResqSwarmState) => ResqSwarmState)) => {
      setStateRaw((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        stateRef.current = next;
        return next;
      });
    },
    []
  );

  const [activePage, setActivePage] = useState<NavPage>('command-centre');
  const [simulationModalOpen, setSimulationModalOpen] = useState(false);
  const [simulationTargetIncidentId, setSimulationTargetIncidentId] = useState<string | null>(null);
  const [routePrefillDraft, setRoutePrefillDraft] = useState<RoutePrefillDraft | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    stateRef.current = state;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage errors
    }
  }, [state]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const openSimulationModal = useCallback((preselectedIncidentId?: string | null) => {
    setSimulationTargetIncidentId(preselectedIncidentId ?? null);
    setSimulationModalOpen(true);
  }, []);

  const closeSimulationModal = useCallback(() => {
    setSimulationModalOpen(false);
  }, []);

  // Emergencies
  const addIncident = useCallback(
    (data: Omit<Incident, 'id' | 'createdAt'>): Incident => {
      const current = stateRef.current;
      const newIncident: Incident = {
        ...data,
        id: generateId(
          'INC',
          current.incidents.map((i) => i.id)
        ),
        createdAt: new Date().toISOString(),
      };
      const nextState: ResqSwarmState = {
        ...current,
        incidents: [newIncident, ...current.incidents],
        activityLog: [
          {
            id: `LOG-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            agentName: 'Operations Desk',
            activityType: 'Monitoring',
            action: `Added new ${newIncident.type} emergency: ${newIncident.name}`,
            referenceId: newIncident.id,
            result: `${newIncident.affectedPeople.toLocaleString()} people affected in ${newIncident.location}.`,
            timestamp: new Date().toISOString(),
            status: newIncident.severity === 'Critical' ? 'Warning' : 'Success',
          },
          ...current.activityLog,
        ],
      };
      stateRef.current = nextState;
      setState(nextState);
      return newIncident;
    },
    [setState]
  );

  const updateIncident = useCallback(
    (id: string, updates: Partial<Incident>) => {
      setState((prev) => ({
        ...prev,
        incidents: prev.incidents.map((inc) => (inc.id === id ? { ...inc, ...updates } : inc)),
      }));
    },
    [setState]
  );

  const updateIncidentStatus = useCallback(
    (id: string, status: IncidentStatus) => {
      setState((prev) => {
        const target = prev.incidents.find((i) => i.id === id);
        if (!target) return prev;
        return {
          ...prev,
          incidents: prev.incidents.map((inc) => (inc.id === id ? { ...inc, status } : inc)),
          activityLog: [
            {
              id: `LOG-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              agentName: 'Operations Desk',
              activityType: 'Monitoring',
              action: `Changed status to ${friendlyIncidentStatus(status)}`,
              referenceId: id,
              result: `${target.name} moved from ${friendlyIncidentStatus(target.status)} to ${friendlyIncidentStatus(status)}.`,
              timestamp: new Date().toISOString(),
              status: 'Success',
            },
            ...prev.activityLog,
          ],
        };
      });
    },
    [setState]
  );

  const deleteIncident = useCallback(
    (id: string) => {
      setState((prev) => {
        const target = prev.incidents.find((i) => i.id === id);
        return {
          ...prev,
          incidents: prev.incidents.filter((inc) => inc.id !== id),
          activityLog: target
            ? [
                {
                  id: `LOG-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                  agentName: 'Operations Desk',
                  activityType: 'Monitoring',
                  action: `Removed emergency: ${target.name}`,
                  referenceId: id,
                  result: 'Removed from the current emergencies list.',
                  timestamp: new Date().toISOString(),
                  status: 'Warning',
                },
                ...prev.activityLog,
              ]
            : prev.activityLog,
        };
      });
    },
    [setState]
  );

  // Supplies
  const addSupply = useCallback(
    (data: Omit<SupplyItem, 'id' | 'updatedAt'>): SupplyItem => {
      const current = stateRef.current;
      const newItem: SupplyItem = {
        ...data,
        id: generateId(
          'SUP',
          current.inventory.map((s) => s.id)
        ),
        updatedAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        inventory: [newItem, ...prev.inventory],
        activityLog: [
          {
            id: `LOG-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            agentName: 'Operations Desk',
            activityType: 'Inventory',
            action: `Added supply: ${newItem.itemName}`,
            referenceId: newItem.id,
            result: `${newItem.availableQuantity} ${newItem.unit} stored at ${newItem.warehouseLocation}.`,
            timestamp: new Date().toISOString(),
            status: 'Success',
          },
          ...prev.activityLog,
        ],
      }));
      return newItem;
    },
    [setState]
  );

  const updateSupply = useCallback(
    (id: string, updates: Partial<Omit<SupplyItem, 'id'>>) => {
      setState((prev) => ({
        ...prev,
        inventory: prev.inventory.map((item) =>
          item.id === id ? { ...item, ...updates, updatedAt: new Date().toISOString() } : item
        ),
      }));
    },
    [setState]
  );

  const deleteSupply = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        inventory: prev.inventory.filter((item) => item.id !== id),
      }));
    },
    [setState]
  );

  // Vehicles
  const addVehicle = useCallback(
    (data: Omit<FleetVehicle, 'id' | 'assignedOrderId'>): FleetVehicle => {
      const current = stateRef.current;
      const newVehicle: FleetVehicle = {
        ...data,
        id: generateId(
          'VEH',
          current.fleet.map((v) => v.id)
        ),
        assignedOrderId: null,
      };
      setState((prev) => ({
        ...prev,
        fleet: [newVehicle, ...prev.fleet],
        activityLog: [
          {
            id: `LOG-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            agentName: 'Operations Desk',
            activityType: 'Fleet',
            action: `Added vehicle ${newVehicle.vehicleCode}`,
            referenceId: newVehicle.id,
            result: `${newVehicle.vehicleType} (holds ${newVehicle.capacityKg.toLocaleString()} kg), driver: ${newVehicle.driverName}.`,
            timestamp: new Date().toISOString(),
            status: 'Success',
          },
          ...prev.activityLog,
        ],
      }));
      return newVehicle;
    },
    [setState]
  );

  const updateVehicle = useCallback(
    (id: string, updates: Partial<Omit<FleetVehicle, 'id'>>) => {
      setState((prev) => ({
        ...prev,
        fleet: prev.fleet.map((v) => (v.id === id ? { ...v, ...updates } : v)),
      }));
    },
    [setState]
  );

  const updateVehicleStatus = useCallback(
    (id: string, status: VehicleStatus) => {
      setState((prev) => ({
        ...prev,
        fleet: prev.fleet.map((v) =>
          v.id === id
            ? {
                ...v,
                status,
                assignedOrderId: status === 'Available' || status === 'Maintenance' ? null : v.assignedOrderId,
              }
            : v
        ),
      }));
    },
    [setState]
  );

  const deleteVehicle = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        fleet: prev.fleet.filter((v) => v.id !== id),
      }));
    },
    [setState]
  );

  // Supply Deliveries (strict stock check + inventory deduction + vehicle update)
  const createReliefOrder = useCallback(
    (input: CreateOrderInput): CreateOrderResult => {
      const current = stateRef.current;
      const incident = current.incidents.find((i) => i.id === input.incidentId);
      if (!incident) {
        return { ok: false, error: 'We could not find that emergency. Please pick another one.' };
      }

      if (input.supplies.length === 0) {
        return { ok: false, error: 'Please add at least one supply item to send.' };
      }

      const requestedBySupplyId = new Map<string, number>();
      for (const line of input.supplies) {
        if (line.quantity <= 0 || !Number.isFinite(line.quantity)) {
          return { ok: false, error: `Please enter a number greater than 0 for ${line.itemName}.` };
        }
        requestedBySupplyId.set(
          line.supplyId,
          (requestedBySupplyId.get(line.supplyId) ?? 0) + Math.round(line.quantity)
        );
      }

      for (const [supplyId, qty] of requestedBySupplyId.entries()) {
        const invItem = current.inventory.find((s) => s.id === supplyId);
        if (!invItem) {
          return { ok: false, error: `Supply item ${supplyId} is no longer in the list.` };
        }
        if (qty > invItem.availableQuantity) {
          return {
            ok: false,
            error: `Not enough ${invItem.itemName} in stock. You asked for ${qty} ${invItem.unit}, but only ${invItem.availableQuantity} ${invItem.unit} are available.`,
          };
        }
      }

      const vehicle = current.fleet.find((v) => v.id === input.vehicleId);
      if (!vehicle) {
        return { ok: false, error: 'Please choose a valid vehicle.' };
      }
      if (vehicle.status !== 'Available') {
        return {
          ok: false,
          error: `Vehicle ${vehicle.vehicleCode} is not free right now. Please pick a Ready vehicle.`,
        };
      }

      const route = current.routes.find((r) => r.id === input.routeId);
      if (!route) {
        return { ok: false, error: 'Please choose a delivery route.' };
      }
      if (route.hazardStatus === 'Blocked') {
        return {
          ok: false,
          error: `The road "${route.name}" is marked blocked in this test. Please choose a safe or caution road.`,
        };
      }

      const nowIso = new Date().toISOString();
      const orderId = generateId(
        'ORD',
        current.orders.map((o) => o.id)
      );

      const mergedLines: OrderSupplyLine[] = [];
      for (const [supplyId, qty] of requestedBySupplyId.entries()) {
        const invItem = current.inventory.find((s) => s.id === supplyId)!;
        mergedLines.push({
          supplyId,
          itemName: invItem.itemName,
          quantity: qty,
          unit: invItem.unit,
        });
      }

      const newOrder: ReliefOrder = {
        id: orderId,
        incidentId: incident.id,
        incidentName: incident.name,
        destination: incident.location,
        supplies: mergedLines,
        vehicleId: vehicle.id,
        vehicleCode: vehicle.vehicleCode,
        routeId: route.id,
        routeName: route.name,
        priority: input.priority,
        status: 'Assigned',
        createdAt: nowIso,
        updatedAt: nowIso,
        statusHistory: [
          { status: 'Pending', timestamp: nowIso },
          { status: 'Assigned', timestamp: nowIso },
        ],
        createdByAgent: input.createdByAgent,
        notes: input.notes,
      };

      const updatedInventory = current.inventory.map((item) => {
        const deducted = requestedBySupplyId.get(item.id);
        if (!deducted) return item;
        return {
          ...item,
          availableQuantity: Math.max(0, item.availableQuantity - deducted),
          updatedAt: nowIso,
        };
      });

      const updatedFleet = current.fleet.map((v) =>
        v.id === vehicle.id ? { ...v, status: 'Assigned' as VehicleStatus, assignedOrderId: orderId } : v
      );

      const updatedIncidents = current.incidents.map((inc) =>
        inc.id === incident.id && inc.status === 'Active'
          ? { ...inc, status: 'Responding' as IncidentStatus }
          : inc
      );

      const logEntry: ActivityLogEntry = {
        id: `LOG-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        agentName: input.createdByAgent ? 'Central Coordination Agent' : 'Operations Desk',
        activityType: 'Dispatch',
        action: `Created delivery ${orderId} for ${incident.name}`,
        referenceId: orderId,
        result: `Packed ${mergedLines.length} supply item(s) and assigned ${vehicle.vehicleCode} on ${route.name}.`,
        timestamp: nowIso,
        status: 'Success',
      };

      const nextState: ResqSwarmState = {
        ...current,
        inventory: updatedInventory,
        fleet: updatedFleet,
        incidents: updatedIncidents,
        orders: [newOrder, ...current.orders],
        activityLog: [logEntry, ...current.activityLog],
      };
      stateRef.current = nextState;
      setState(nextState);

      return { ok: true, order: newOrder };
    },
    [setState]
  );

  const updateOrderStatus = useCallback(
    (orderId: string, newStatus: OrderDeliveryStatus) => {
      const nowIso = new Date().toISOString();
      const current = stateRef.current;
      const target = current.orders.find((o) => o.id === orderId);
      if (!target) return;

      const updatedOrders = current.orders.map((o) =>
        o.id === orderId
          ? {
              ...o,
              status: newStatus,
              updatedAt: nowIso,
              statusHistory: buildUpdatedStatusHistory(o, newStatus, nowIso),
            }
          : o
      );

      const updatedFleet = current.fleet.map((v) => {
        if (v.id !== target.vehicleId) return v;
        if (v.assignedOrderId && v.assignedOrderId !== orderId) {
          return v;
        }
        if (newStatus === 'In Transit') {
          return { ...v, status: 'In Transit' as VehicleStatus, assignedOrderId: orderId };
        }
        if (newStatus === 'Delivered') {
          return { ...v, status: 'Available' as VehicleStatus, assignedOrderId: null };
        }
        if (newStatus === 'Assigned' || newStatus === 'Pending') {
          return { ...v, status: 'Assigned' as VehicleStatus, assignedOrderId: orderId };
        }
        return v;
      });

      const logEntry: ActivityLogEntry = {
        id: `LOG-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        agentName: 'Operations Desk',
        activityType: 'Dispatch',
        action: `Delivery ${orderId} marked ${friendlyOrderStatus(newStatus)}`,
        referenceId: orderId,
        result:
          newStatus === 'Delivered'
            ? `Supplies arrived at ${target.destination}. Vehicle ${target.vehicleCode} is now ready for the next trip.`
            : `Updated delivery progress for ${target.vehicleCode} heading to ${target.destination}.`,
        timestamp: nowIso,
        status: 'Success',
      };

      const nextState: ResqSwarmState = {
        ...current,
        orders: updatedOrders,
        fleet: updatedFleet,
        activityLog: [logEntry, ...current.activityLog],
      };
      stateRef.current = nextState;
      setState(nextState);
    },
    [setState]
  );

  // Helpers & Activities
  const updateAgentSnapshot = useCallback(
    (role: AgentRoleName, updates: Partial<Omit<AgentSnapshot, 'role'>>) => {
      setState((prev) => ({
        ...prev,
        agents: prev.agents.map((a) => (a.role === role ? { ...a, ...updates } : a)),
      }));
    },
    [setState]
  );

  const setLastSimulationRun = useCallback(
    (run: LastSimulationRun | null) => {
      setState((prev) => ({
        ...prev,
        lastSimulationRun: run,
      }));
    },
    [setState]
  );

  const addActivityLog = useCallback(
    (entry: Omit<ActivityLogEntry, 'id' | 'timestamp'> & { timestamp?: string }) => {
      const newLog: ActivityLogEntry = {
        ...entry,
        id: `LOG-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: entry.timestamp ?? new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        activityLog: [newLog, ...prev.activityLog],
      }));
    },
    [setState]
  );

  const clearActivityLog = useCallback(() => {
    setState((prev) => ({
      ...prev,
      activityLog: [],
    }));
  }, [setState]);

  const requestAgentCoordination = useCallback(
    async (incident: Incident): Promise<CoordinatedAgentPayload> => {
      const current = stateRef.current;
      const response = await fetch('/api/coordinate-emergency', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          incident,
          inventory: current.inventory,
          fleet: current.fleet,
          routes: current.routes,
        }),
      });
      if (!response.ok) {
        const errData = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || 'Could not reach the response planner right now. Please try again.');
      }
      return (await response.json()) as CoordinatedAgentPayload;
    },
    []
  );

  // Settings & Reset
  const updateSettings = useCallback(
    (updates: Partial<OperatorSettings>) => {
      setState((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...updates },
      }));
    },
    [setState]
  );

  const resetDemoData = useCallback(() => {
    const fresh = createInitialDemoState();
    stateRef.current = fresh;
    setState(fresh);
    setRoutePrefillDraft(null);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // ignore
    }
    pushToast({
      type: 'info',
      title: 'Sample data reset',
      description: 'All emergencies, supplies, vehicles, deliveries, and activities are back to the starting Rajampet examples.',
    });
  }, [pushToast, setState]);

  // Derived alerts
  const notifications = useMemo<SystemNotification[]>(() => {
    const list: SystemNotification[] = [];

    for (const inc of state.incidents) {
      if ((inc.severity === 'Critical' || inc.severity === 'High') && inc.status === 'Active') {
        const id = `notif-inc-${inc.id}`;
        list.push({
          id,
          title: `${inc.severity} Emergency: ${inc.name}`,
          detail: `${inc.affectedPeople.toLocaleString()} people need help in ${inc.location}`,
          severity: inc.severity === 'Critical' ? 'critical' : 'warning',
          targetPage: 'incidents',
          timestamp: inc.createdAt,
          read: state.readNotificationIds.includes(id),
        });
      }
    }

    for (const item of state.inventory) {
      const status = getStockStatus(item);
      if (status === 'Low Stock' || status === 'Out of Stock') {
        const id = `notif-sup-${item.id}-${item.availableQuantity}`;
        list.push({
          id,
          title: `${status === 'Low Stock' ? 'Running Low' : 'Out of Stock'}: ${item.itemName}`,
          detail: `Only ${item.availableQuantity} ${item.unit} left at ${item.warehouseLocation}`,
          severity: status === 'Out of Stock' ? 'critical' : 'warning',
          targetPage: 'inventory',
          timestamp: item.updatedAt,
          read: state.readNotificationIds.includes(id),
        });
      }
    }

    const activeAvailableCount = state.fleet.filter((v) => v.status === 'Available').length;
    if (activeAvailableCount === 0) {
      const id = 'notif-fleet-empty';
      list.push({
        id,
        title: 'No Vehicles Ready',
        detail: 'All vehicles are currently busy or in repair.',
        severity: 'critical',
        targetPage: 'fleet',
        timestamp: new Date().toISOString(),
        read: state.readNotificationIds.includes(id),
      });
    }

    return list.sort((a, b) => (a.severity === 'critical' && b.severity !== 'critical' ? -1 : 0));
  }, [state.fleet, state.incidents, state.inventory, state.readNotificationIds]);

  const unreadNotificationCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const markAllNotificationsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      readNotificationIds: Array.from(
        new Set([...prev.readNotificationIds, ...notifications.map((n) => n.id)])
      ),
    }));
  }, [notifications, setState]);

  const value = useMemo<ResqSwarmContextValue>(
    () => ({
      state,
      activePage,
      setActivePage,
      simulationModalOpen,
      openSimulationModal,
      closeSimulationModal,
      simulationTargetIncidentId,
      routePrefillDraft,
      setRoutePrefillDraft,
      toasts,
      pushToast,
      dismissToast,
      notifications,
      unreadNotificationCount,
      markAllNotificationsRead,
      addIncident,
      updateIncident,
      updateIncidentStatus,
      deleteIncident,
      addSupply,
      updateSupply,
      deleteSupply,
      addVehicle,
      updateVehicle,
      updateVehicleStatus,
      deleteVehicle,
      createReliefOrder,
      updateOrderStatus,
      updateAgentSnapshot,
      setLastSimulationRun,
      addActivityLog,
      clearActivityLog,
      requestAgentCoordination,
      updateSettings,
      resetDemoData,
    }),
    [
      state,
      activePage,
      simulationModalOpen,
      openSimulationModal,
      closeSimulationModal,
      simulationTargetIncidentId,
      routePrefillDraft,
      toasts,
      pushToast,
      dismissToast,
      notifications,
      unreadNotificationCount,
      markAllNotificationsRead,
      addIncident,
      updateIncident,
      updateIncidentStatus,
      deleteIncident,
      addSupply,
      updateSupply,
      deleteSupply,
      addVehicle,
      updateVehicle,
      updateVehicleStatus,
      deleteVehicle,
      createReliefOrder,
      updateOrderStatus,
      updateAgentSnapshot,
      setLastSimulationRun,
      addActivityLog,
      clearActivityLog,
      requestAgentCoordination,
      updateSettings,
      resetDemoData,
    ]
  );

  return <ResqSwarmContext.Provider value={value}>{children}</ResqSwarmContext.Provider>;
}

export function useResqSwarm(): ResqSwarmContextValue {
  const ctx = useContext(ResqSwarmContext);
  if (!ctx) {
    throw new Error('useResqSwarm must be used within ResqSwarmProvider');
  }
  return ctx;
}
