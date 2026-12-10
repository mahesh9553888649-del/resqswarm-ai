import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  Ban,
  Boxes,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Info,
  Loader2,
  Map as MapIcon,
  Play,
  ShieldAlert,
  Truck,
} from 'lucide-react';
import { useResqSwarm } from '../context/ResqSwarmContext';
import { getStockStatus } from '../data/demoData';
import type { AgentExecutionStatus, AgentRoleName } from '../types/resqswarm';
import {
  formatDateTime,
  formatTime,
  HazardStatusText,
  OrderStatusText,
  SeverityText,
  VehicleStatusText,
} from '../components/ui/CommonUI';

type SimpleHelperStatus = 'Waiting' | 'Working' | 'Done';

interface HelperStepData {
  stepNumber: number;
  role: AgentRoleName;
  name: string;
  whatItDoes: string;
  passesNext: string | null;
  icon: React.ElementType;
  simpleStatus: SimpleHelperStatus;
  hasWarning: boolean;
  latestResult: string;
  detailLine: string;
  completedAt: string;
}

function mapSimpleStatus(status: AgentExecutionStatus): SimpleHelperStatus {
  if (status === 'Running') return 'Working';
  if (status === 'Idle') return 'Waiting';
  return 'Done';
}

function SimpleStatusLabel({
  status,
  hasWarning,
}: {
  status: SimpleHelperStatus;
  hasWarning: boolean;
}) {
  if (status === 'Working') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-orange-700 whitespace-nowrap">
        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
        Working
      </span>
    );
  }
  if (status === 'Waiting') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 whitespace-nowrap">
        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Waiting
      </span>
    );
  }
  if (hasWarning) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-orange-700 whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Done (Needs Attention)
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap">
      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      Done
    </span>
  );
}

export function AiTeamPage() {
  const { state, openSimulationModal, setActivePage } = useResqSwarm();

  const openIncidents = useMemo(
    () => state.incidents.filter((i) => i.status !== 'Resolved'),
    [state.incidents]
  );

  const [selectedIncidentId, setSelectedIncidentId] = useState<string>(
    openIncidents[0]?.id ?? state.incidents[0]?.id ?? ''
  );

  const effectiveSelectedIncidentId = openIncidents.some((inc) => inc.id === selectedIncidentId)
    ? selectedIncidentId
    : openIncidents[0]?.id ?? '';

  // Use the latest saved simulation run if available; otherwise derive directly
  // from the latest real delivery order and incident stored in browser state
  // (for example, INC-107 and ORD-205 from a previous test).
  const lastRun = state.lastSimulationRun;

  const latestActualOrder = useMemo(() => {
    if (lastRun?.createdOrderId) {
      return state.orders.find((o) => o.id === lastRun.createdOrderId) ?? null;
    }
    return state.orders.find((o) => o.createdByAgent) ?? state.orders[0] ?? null;
  }, [lastRun, state.orders]);

  const latestActualIncident = useMemo(() => {
    if (lastRun) {
      return state.incidents.find((i) => i.id === lastRun.incidentId) ?? null;
    }
    if (latestActualOrder) {
      return state.incidents.find((i) => i.id === latestActualOrder.incidentId) ?? null;
    }
    return state.incidents[0] ?? null;
  }, [lastRun, latestActualOrder, state.incidents]);

  const latestActualVehicle = useMemo(() => {
    if (!latestActualOrder) return null;
    return state.fleet.find((v) => v.id === latestActualOrder.vehicleId) ?? null;
  }, [latestActualOrder, state.fleet]);

  const latestActualRoute = useMemo(() => {
    if (!latestActualOrder) return null;
    return state.routes.find((r) => r.id === latestActualOrder.routeId) ?? null;
  }, [latestActualOrder, state.routes]);

  // Build the 5 specialised helpers in exact workflow order:
  // 1. Emergency Checker -> 2. Supply Checker -> 3. Vehicle Manager -> 4. Route Checker -> 5. Main Coordinator
  const helpers: HelperStepData[] = useMemo(() => {
    const getSnapshot = (role: AgentRoleName) => state.agents.find((a) => a.role === role);

    const emSnap = getSnapshot('Emergency Monitoring Agent');
    const supSnap = getSnapshot('Supply Management Agent');
    const vehSnap = getSnapshot('Fleet Coordination Agent');
    const rteSnap = getSnapshot('Route Planning Agent');
    const mainSnap = getSnapshot('Central Coordination Agent');

    if (lastRun) {
      const c = lastRun.payload.coordination;
      return [
        {
          stepNumber: 1,
          role: 'Emergency Monitoring Agent',
          name: 'Emergency Checker',
          whatItDoes: 'Finds the emergency and checks its seriousness.',
          passesNext: 'Sends emergency details and supply list to Supply Checker',
          icon: ShieldAlert,
          simpleStatus: emSnap?.status === 'Running' ? 'Working' : 'Done',
          hasWarning: false,
          latestResult: c.emergencyMonitoring.resultSummary,
          detailLine: `${lastRun.incidentId} · ${lastRun.incidentName} · Urgency: ${c.emergencyMonitoring.severityAssessment} · Estimated load: ${c.emergencyMonitoring.estimatedLoadKg.toLocaleString()} kg`,
          completedAt: emSnap?.timestamp ?? lastRun.ranAt,
        },
        {
          stepNumber: 2,
          role: 'Supply Management Agent',
          name: 'Supply Checker',
          whatItDoes: 'Checks which food, water and medical supplies are available.',
          passesNext: 'Sends confirmed supply quantities and load weight to Vehicle Manager',
          icon: Boxes,
          simpleStatus: supSnap?.status === 'Running' ? 'Working' : 'Done',
          hasWarning: !c.supplyManagement.canFulfillAll,
          latestResult: c.supplyManagement.resultSummary,
          detailLine: c.supplyManagement.canFulfillAll
            ? `Confirmed ${c.supplyManagement.allocations.length} supply item(s) available from ${c.supplyManagement.primaryWarehouse}`
            : `Shortage found on ${c.supplyManagement.shortages.length} item(s)`,
          completedAt: supSnap?.timestamp ?? lastRun.ranAt,
        },
        {
          stepNumber: 3,
          role: 'Fleet Coordination Agent',
          name: 'Vehicle Manager',
          whatItDoes: 'Finds an available vehicle and assigns a driver.',
          passesNext: 'Sends chosen vehicle and driver details to Route Checker',
          icon: Truck,
          simpleStatus: vehSnap?.status === 'Running' ? 'Working' : 'Done',
          hasWarning: !c.fleetCoordination.vehicleAvailable,
          latestResult: c.fleetCoordination.resultSummary,
          detailLine: c.fleetCoordination.vehicleAvailable
            ? `${c.fleetCoordination.vehicleCode} (${c.fleetCoordination.vehicleType}) · Driver: ${c.fleetCoordination.driverName} · Holds ${c.fleetCoordination.capacityKg.toLocaleString()} kg`
            : 'No ready vehicle available with enough load space',
          completedAt: vehSnap?.timestamp ?? lastRun.ranAt,
        },
        {
          stepNumber: 4,
          role: 'Route Planning Agent',
          name: 'Route Checker',
          whatItDoes: 'Checks sample roads and suggests a suitable delivery route.',
          passesNext: 'Sends chosen sample route and driving time to Main Coordinator',
          icon: MapIcon,
          simpleStatus: rteSnap?.status === 'Running' ? 'Working' : 'Done',
          hasWarning: !c.routePlanning.routeAvailable,
          latestResult: c.routePlanning.resultSummary,
          detailLine: c.routePlanning.routeAvailable
            ? `${c.routePlanning.routeName} · ${c.routePlanning.distanceKm} km · About ${c.routePlanning.estimatedTimeMin} min (Demo Check)`
            : 'No open sample road found for this area',
          completedAt: rteSnap?.timestamp ?? lastRun.ranAt,
        },
        {
          stepNumber: 5,
          role: 'Central Coordination Agent',
          name: 'Main Coordinator',
          whatItDoes: 'Collects the results from all helpers and creates the final delivery order.',
          passesNext: null,
          icon: ClipboardCheck,
          simpleStatus: mainSnap?.status === 'Running' ? 'Working' : 'Done',
          hasWarning: !lastRun.createdOrderId,
          latestResult: c.centralCoordination.resultSummary,
          detailLine: lastRun.createdOrderId
            ? `Created delivery order ${lastRun.createdOrderId} for ${lastRun.incidentId} (${lastRun.incidentLocation})`
            : `Paused delivery for ${lastRun.incidentId} — ${c.centralCoordination.missingResources.length} missing item(s)`,
          completedAt: mainSnap?.timestamp ?? lastRun.ranAt,
        },
      ];
    }

    // Fallback when browser state has saved orders/incidents/agents from earlier tests (e.g. INC-107 & ORD-205)
    return [
      {
        stepNumber: 1,
        role: 'Emergency Monitoring Agent',
        name: 'Emergency Checker',
        whatItDoes: 'Finds the emergency and checks its seriousness.',
        passesNext: 'Sends emergency details and supply list to Supply Checker',
        icon: ShieldAlert,
        simpleStatus: mapSimpleStatus(emSnap?.status ?? 'Idle'),
        hasWarning: emSnap?.status === 'Warning',
        latestResult:
          emSnap?.result ||
          (latestActualIncident
            ? `Checked ${latestActualIncident.id} (${latestActualIncident.name}) — ${latestActualIncident.severity} urgency affecting ${latestActualIncident.affectedPeople.toLocaleString()} people.`
            : 'Waiting for the next emergency test.'),
        detailLine: latestActualIncident
          ? `${latestActualIncident.id} · ${latestActualIncident.name} · ${latestActualIncident.location} (${latestActualIncident.severity})`
          : emSnap?.taskPerformed || 'Ready to check emergencies',
        completedAt: emSnap?.timestamp ?? latestActualIncident?.createdAt ?? '',
      },
      {
        stepNumber: 2,
        role: 'Supply Management Agent',
        name: 'Supply Checker',
        whatItDoes: 'Checks which food, water and medical supplies are available.',
        passesNext: 'Sends confirmed supply quantities and load weight to Vehicle Manager',
        icon: Boxes,
        simpleStatus: mapSimpleStatus(supSnap?.status ?? 'Idle'),
        hasWarning: supSnap?.status === 'Warning',
        latestResult:
          supSnap?.result ||
          (latestActualOrder
            ? `Matched ${latestActualOrder.supplies.length} supply item(s) for ${latestActualOrder.id}.`
            : 'Waiting to check warehouse stock.'),
        detailLine: latestActualOrder
          ? `Packed for ${latestActualOrder.id}: ${latestActualOrder.supplies
              .map((s) => `${s.quantity} ${s.unit} ${s.itemName.split('(')[0].trim()}`)
              .join(' · ')}`
          : supSnap?.taskPerformed || 'Ready to check supplies',
        completedAt: supSnap?.timestamp ?? latestActualOrder?.createdAt ?? '',
      },
      {
        stepNumber: 3,
        role: 'Fleet Coordination Agent',
        name: 'Vehicle Manager',
        whatItDoes: 'Finds an available vehicle and assigns a driver.',
        passesNext: 'Sends chosen vehicle and driver details to Route Checker',
        icon: Truck,
        simpleStatus: mapSimpleStatus(vehSnap?.status ?? 'Idle'),
        hasWarning: vehSnap?.status === 'Warning',
        latestResult:
          vehSnap?.result ||
          (latestActualOrder
            ? `Assigned ${latestActualOrder.vehicleCode} to delivery ${latestActualOrder.id}.`
            : 'Waiting to assign a vehicle.'),
        detailLine: latestActualOrder
          ? `${latestActualOrder.vehicleCode}${
              latestActualVehicle
                ? ` (${latestActualVehicle.vehicleType}) · Driver: ${latestActualVehicle.driverName}`
                : ''
            }`
          : vehSnap?.taskPerformed || 'Ready to assign vehicles',
        completedAt: vehSnap?.timestamp ?? latestActualOrder?.createdAt ?? '',
      },
      {
        stepNumber: 4,
        role: 'Route Planning Agent',
        name: 'Route Checker',
        whatItDoes: 'Checks sample roads and suggests a suitable delivery route.',
        passesNext: 'Sends chosen sample route and driving time to Main Coordinator',
        icon: MapIcon,
        simpleStatus: mapSimpleStatus(rteSnap?.status ?? 'Idle'),
        hasWarning: rteSnap?.status === 'Warning',
        latestResult:
          rteSnap?.result ||
          (latestActualOrder
            ? `Selected ${latestActualOrder.routeName} for ${latestActualOrder.destination}.`
            : 'Waiting to check sample roads.'),
        detailLine: latestActualRoute
          ? `${latestActualRoute.name} · ${latestActualRoute.distanceKm} km · About ${latestActualRoute.estimatedTimeMin} min (Demo Check)`
          : latestActualOrder?.routeName || rteSnap?.taskPerformed || 'Ready to check routes',
        completedAt: rteSnap?.timestamp ?? latestActualOrder?.createdAt ?? '',
      },
      {
        stepNumber: 5,
        role: 'Central Coordination Agent',
        name: 'Main Coordinator',
        whatItDoes: 'Collects the results from all helpers and creates the final delivery order.',
        passesNext: null,
        icon: ClipboardCheck,
        simpleStatus: mapSimpleStatus(mainSnap?.status ?? 'Idle'),
        hasWarning: mainSnap?.status === 'Warning',
        latestResult:
          mainSnap?.result ||
          (latestActualOrder
            ? `Created delivery order ${latestActualOrder.id} for ${latestActualOrder.incidentId}.`
            : 'Waiting for all helpers to finish.'),
        detailLine: latestActualOrder
          ? `Latest delivery order: ${latestActualOrder.id} for ${latestActualOrder.incidentId} (${latestActualOrder.destination})`
          : mainSnap?.taskPerformed || 'Ready to create final delivery order',
        completedAt: mainSnap?.timestamp ?? latestActualOrder?.updatedAt ?? '',
      },
    ];
  }, [lastRun, state.agents, latestActualIncident, latestActualOrder, latestActualVehicle, latestActualRoute]);

  // Readiness checks from current browser state
  const lowOrOutSupplies = useMemo(
    () =>
      state.inventory.filter((item) => {
        const st = getStockStatus(item);
        return st === 'Low Stock' || st === 'Out of Stock';
      }),
    [state.inventory]
  );

  const routeWarnings = useMemo(
    () => state.routes.filter((r) => r.hazardStatus !== 'Safe'),
    [state.routes]
  );

  const readyVehicles = useMemo(
    () => state.fleet.filter((v) => v.status === 'Available'),
    [state.fleet]
  );
  const busyOrRepairVehicles = useMemo(
    () => state.fleet.filter((v) => v.status !== 'Available'),
    [state.fleet]
  );
  const totalReadyCapacityKg = readyVehicles.reduce((sum, v) => sum + v.capacityKg, 0);

  const latestRefIncidentId = lastRun?.incidentId ?? latestActualIncident?.id ?? null;
  const latestRefIncidentName = lastRun?.incidentName ?? latestActualIncident?.name ?? null;
  const latestRefOrderId = lastRun?.createdOrderId ?? latestActualOrder?.id ?? null;
  const latestRefTime = lastRun?.ranAt ?? latestActualOrder?.updatedAt ?? state.agents[4]?.timestamp ?? null;

  return (
    <div className="space-y-6">
      {/* Top Overview & Honest System Explanation */}
      <div className="bg-white border border-slate-200 rounded-md p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-900">
              How the 5 Specialised Helpers Work Together
            </h2>
            <p className="text-xs text-slate-600 max-w-2xl leading-relaxed">
              During an emergency, RESQSWARM coordinates 5 specialised helpers in order so every
              important check is completed before a delivery is sent.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {openIncidents.length > 0 && (
              <select
                value={effectiveSelectedIncidentId}
                onChange={(e) => setSelectedIncidentId(e.target.value)}
                aria-label="Pick an emergency to test"
                className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-md text-slate-800 max-w-[240px]"
              >
                {openIncidents.map((inc) => (
                  <option key={inc.id} value={inc.id}>
                    {inc.id} — {inc.name}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => openSimulationModal(effectiveSelectedIncidentId || null)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-orange-600 hover:bg-orange-700 rounded-md transition-colors whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" />
              Test Emergency Response
            </button>
          </div>
        </div>

        {/* Clear, honest architecture note */}
        <div className="pt-3 border-t border-slate-100 flex items-start gap-2.5 text-xs text-slate-600">
          <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed">
            <strong className="text-slate-900">How this works under the hood:</strong> These 5
            helpers are specialised steps coordinated together by the system in one combined
            planning check (using a single Gemini request when online, or the built-in local backup
            planner). They are not five separate AI models chatting with each other.
          </p>
        </div>

        {/* Actual Latest Test Summary Line */}
        {latestRefIncidentId && (
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>Showing latest test results:</span>
              <strong className="font-mono text-slate-900">{latestRefIncidentId}</strong>
              {latestRefIncidentName && (
                <span className="text-slate-800">({latestRefIncidentName})</span>
              )}
              {latestRefOrderId && (
                <>
                  <span className="text-slate-300">→</span>
                  <span>Delivery</span>
                  <strong className="font-mono text-slate-900">{latestRefOrderId}</strong>
                </>
              )}
              {lastRun && (
                <>
                  <span className="text-slate-300">·</span>
                  <span>
                    Planner:{' '}
                    <strong className="text-slate-900">
                      {lastRun.payload.mode === 'gemini_ai'
                        ? 'Online Smart Assistant'
                        : 'Built-in Local Backup Planner'}
                    </strong>
                  </span>
                </>
              )}
            </div>
            {latestRefTime && (
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                Last updated {formatDateTime(latestRefTime)}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Simple Horizontal Connection Strip: How Information Moves */}
      <section
        aria-label="Step-by-step information flow"
        className="bg-white border border-slate-200 rounded-md overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Step Flow — How Information Moves Between Helpers
            </h3>
            <p className="text-xs text-slate-500">
              Each helper completes its check and hands its findings to the next helper in order
            </p>
          </div>
          {latestRefIncidentId && (
            <span className="text-xs font-mono text-slate-600">
              {latestRefIncidentId}
              {latestRefOrderId ? ` → ${latestRefOrderId}` : ''}
            </span>
          )}
        </div>

        {/* Connected 5-Step Flow Overview */}
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/40 overflow-x-auto">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 min-w-0">
            {helpers.map((helper, idx) => {
              const Icon = helper.icon;
              return (
                <React.Fragment key={helper.role}>
                  <div className="flex items-center gap-2.5 bg-white border border-slate-200 rounded-md px-3 py-2 flex-1 min-w-[165px]">
                    <span
                      className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${
                        helper.hasWarning
                          ? 'bg-orange-100 text-orange-700'
                          : helper.simpleStatus === 'Done'
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 truncate">
                        {helper.stepNumber}. {helper.name}
                      </p>
                      <p
                        className={`text-[11px] font-medium ${
                          helper.simpleStatus === 'Working' || helper.hasWarning
                            ? 'text-orange-700'
                            : helper.simpleStatus === 'Done'
                              ? 'text-emerald-700'
                              : 'text-slate-500'
                        }`}
                      >
                        {helper.simpleStatus}
                      </p>
                    </div>
                  </div>

                  {idx < helpers.length - 1 && (
                    <div
                      className="flex items-center justify-center text-slate-400 shrink-0 py-0.5 md:py-0"
                      aria-hidden="true"
                    >
                      <ArrowRight className="w-4 h-4 hidden md:block" />
                      <ArrowDown className="w-4 h-4 md:hidden" />
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>

        {/* Detailed Readable 5-Helper List */}
        <div className="divide-y divide-slate-200">
          {helpers.map((helper) => {
            const Icon = helper.icon;
            return (
              <div
                key={helper.role}
                className={`p-5 transition-colors ${
                  helper.hasWarning ? 'bg-orange-50/25' : 'bg-white'
                }`}
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  {/* Left: Step icon, Name, What it does */}
                  <div className="flex items-start gap-3.5 md:w-72 shrink-0">
                    <span
                      className={`w-9 h-9 rounded-md flex items-center justify-center shrink-0 mt-0.5 ${
                        helper.hasWarning
                          ? 'bg-orange-100 text-orange-700'
                          : helper.simpleStatus === 'Done'
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-mono text-slate-400">
                          Step {helper.stepNumber}
                        </span>
                      </div>
                      <h4 className="text-sm font-semibold text-slate-900">{helper.name}</h4>
                      <p className="text-xs text-slate-600 mt-0.5 leading-snug">
                        {helper.whatItDoes}
                      </p>
                    </div>
                  </div>

                  {/* Middle: Latest Emergency Test Result & Details */}
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <span className="block text-[11px] font-medium text-slate-500">
                      Latest Test Result
                    </span>
                    <p
                      className={`text-xs leading-relaxed ${
                        helper.hasWarning
                          ? 'text-orange-900 font-medium'
                          : 'text-slate-900 font-medium'
                      }`}
                    >
                      {helper.latestResult}
                    </p>
                    <p className="text-xs text-slate-600 leading-snug">{helper.detailLine}</p>

                    {helper.passesNext && (
                      <p className="text-[11px] text-slate-500 pt-1 inline-flex items-center gap-1.5">
                        <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
                        <span>{helper.passesNext}</span>
                      </p>
                    )}
                  </div>

                  {/* Right: Status (Waiting / Working / Done) & Completion Time */}
                  <div className="flex flex-row md:flex-col items-center md:items-end justify-between gap-2 md:w-40 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-slate-100">
                    <SimpleStatusLabel
                      status={helper.simpleStatus}
                      hasWarning={helper.hasWarning}
                    />
                    <div className="text-right">
                      <span className="block text-[11px] text-slate-400">Completed at</span>
                      <span className="text-xs font-mono text-slate-700 tabular-nums">
                        {helper.completedAt ? formatTime(helper.completedAt) : '—'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Main Coordinator Final Decision Box (Uses Actual Latest Test Order / Incident) */}
      <section className="bg-white border border-slate-200 rounded-md overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {latestActualOrder ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-orange-600 shrink-0" />
            )}
            <h3 className="text-sm font-semibold text-slate-900">
              Main Coordinator — Final Delivery Order
            </h3>
          </div>
          {latestActualOrder ? (
            <SeverityText severity={latestActualOrder.priority} />
          ) : lastRun ? (
            <SeverityText
              severity={lastRun.payload.coordination.centralCoordination.recommendedPriority}
            />
          ) : null}
        </div>

        <div className="p-5 text-xs space-y-4">
          {lastRun && !lastRun.createdOrderId ? (
            <div className="space-y-3">
              <p className="text-sm text-slate-800 leading-relaxed">
                {lastRun.payload.coordination.centralCoordination.actionPlan}
              </p>
              <div className="bg-orange-50 border border-orange-200 rounded-md p-4 space-y-2">
                <p className="font-semibold text-orange-900">
                  Delivery Paused for {lastRun.incidentId} — Missing Items Found
                </p>
                <ul className="list-disc pl-5 space-y-1 text-orange-800">
                  {lastRun.payload.coordination.centralCoordination.missingResources.map(
                    (item, i) => (
                      <li key={i}>{item}</li>
                    )
                  )}
                </ul>
              </div>
            </div>
          ) : latestActualOrder ? (
            <>
              <p className="text-sm text-slate-800 leading-relaxed">
                {lastRun?.payload.coordination.centralCoordination.actionPlan ||
                  latestActualOrder.notes ||
                  `Delivery order ${latestActualOrder.id} was created for ${latestActualOrder.incidentId} (${latestActualOrder.incidentName}).`}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-3 border-t border-slate-100">
                <div>
                  <span className="block text-slate-500">Delivery Order</span>
                  <span className="font-mono text-sm font-bold text-slate-900 mt-0.5 block">
                    {latestActualOrder.id}
                  </span>
                  <div className="mt-1">
                    <OrderStatusText status={latestActualOrder.status} />
                  </div>
                </div>

                <div>
                  <span className="block text-slate-500">Emergency & Destination</span>
                  <span className="font-medium text-slate-900 mt-0.5 block">
                    <span className="font-mono">{latestActualOrder.incidentId}</span> ·{' '}
                    {latestActualOrder.incidentName}
                  </span>
                  <span className="text-slate-500">{latestActualOrder.destination}</span>
                </div>

                <div>
                  <span className="block text-slate-500">Vehicle & Driver</span>
                  <span className="font-mono font-semibold text-slate-900 mt-0.5 block">
                    {latestActualOrder.vehicleCode}
                  </span>
                  <span className="text-slate-500">
                    {latestActualVehicle
                      ? `${latestActualVehicle.driverName} · ${latestActualVehicle.vehicleType}`
                      : lastRun?.payload.coordination.fleetCoordination.driverName || 'Assigned driver'}
                  </span>
                </div>

                <div className="flex items-center lg:justify-end">
                  <button
                    type="button"
                    onClick={() => setActivePage('orders')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-md whitespace-nowrap"
                  >
                    Track {latestActualOrder.id}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="text-xs text-slate-600 max-w-2xl">
                No delivery orders have been created yet. Click{' '}
                <strong className="text-slate-900">Test Emergency Response</strong> above to run all
                5 helpers and create a sample delivery order.
              </p>
              <button
                type="button"
                onClick={() => openSimulationModal(selectedIncidentId || null)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-md whitespace-nowrap shrink-0"
              >
                <Play className="w-3.5 h-3.5" />
                Run Emergency Test
              </button>
            </div>
          )}

          {lastRun?.payload.fallbackReason && (
            <p className="text-[11px] text-orange-700 pt-1">
              Note: {lastRun.payload.fallbackReason}
            </p>
          )}
        </div>
      </section>

      {/* 3-Column Current Readiness Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Missing & Low Supplies */}
        <section className="bg-white border border-slate-200 rounded-md flex flex-col overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Supplies Running Low</h3>
              <p className="text-xs text-slate-500">Warehouse items needing restock</p>
            </div>
            <button
              type="button"
              onClick={() => setActivePage('inventory')}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
            >
              Manage →
            </button>
          </div>
          <div className="p-4 space-y-3 text-xs flex-1">
            {lastRun && lastRun.payload.coordination.supplyManagement.shortages.length > 0 && (
              <div className="bg-red-50 border border-red-200 rounded p-3 space-y-1.5">
                <p className="font-semibold text-red-800">Shortage in Latest Test</p>
                {lastRun.payload.coordination.supplyManagement.shortages.map((s, idx) => (
                  <p key={idx} className="text-red-700 font-mono tabular-nums">
                    {s.itemName}: need {s.requestedQty} {s.unit}, only {s.availableQty} left
                  </p>
                ))}
              </div>
            )}

            {lowOrOutSupplies.length === 0 ? (
              <p className="text-emerald-700 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                All warehouse supplies are above their safe minimum right now.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {lowOrOutSupplies.map((item) => {
                  const st = getStockStatus(item);
                  return (
                    <div
                      key={item.id}
                      className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900">{item.itemName}</p>
                        <p className="text-[11px] text-slate-500">{item.warehouseLocation}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <span
                          className={`font-mono font-semibold tabular-nums block ${
                            st === 'Out of Stock' ? 'text-red-700' : 'text-orange-700'
                          }`}
                        >
                          {item.availableQuantity} {item.unit}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          Min: {item.reorderLevel}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Vehicle Availability */}
        <section className="bg-white border border-slate-200 rounded-md flex flex-col overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Vehicle Availability</h3>
              <p className="text-xs text-slate-500">
                {readyVehicles.length} ready · {totalReadyCapacityKg.toLocaleString()} kg free space
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePage('fleet')}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
            >
              Manage →
            </button>
          </div>
          <div className="p-4 space-y-3 text-xs flex-1">
            {readyVehicles.length === 0 ? (
              <div className="bg-red-50 border border-red-200 rounded p-3 flex items-start gap-2 text-red-800">
                <Ban className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>No vehicles are ready right now. Complete a delivery or add a vehicle.</span>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {state.fleet.map((v) => (
                  <div
                    key={v.id}
                    className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-mono font-semibold text-slate-900">
                        {v.vehicleCode}{' '}
                        <span className="font-sans font-normal text-slate-600">
                          · {v.vehicleType}
                        </span>
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {v.driverName} · Holds {v.capacityKg.toLocaleString()} kg
                      </p>
                    </div>
                    <VehicleStatusText status={v.status} />
                  </div>
                ))}
              </div>
            )}
            {busyOrRepairVehicles.length > 0 && readyVehicles.length > 0 && (
              <p className="text-[11px] text-slate-500 pt-2 border-t border-slate-100">
                {busyOrRepairVehicles.length} other{' '}
                {busyOrRepairVehicles.length === 1 ? 'vehicle is' : 'vehicles are'} currently
                assigned, on the way, or in repair.
              </p>
            )}
          </div>
        </section>

        {/* Route Warnings */}
        <section className="bg-white border border-slate-200 rounded-md flex flex-col overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Route Warnings</h3>
              <p className="text-xs text-slate-500">Blocked or caution roads (Demo Check)</p>
            </div>
            <button
              type="button"
              onClick={() => setActivePage('routes')}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
            >
              Open Map →
            </button>
          </div>
          <div className="p-4 text-xs flex-1">
            {routeWarnings.length === 0 ? (
              <p className="text-emerald-700 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                All sample delivery roads are currently marked Safe.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {routeWarnings.map((r) => (
                  <div key={r.id} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-medium text-slate-900">{r.name}</p>
                      <span className="font-mono text-[11px] text-slate-400 shrink-0">{r.id}</span>
                    </div>
                    <HazardStatusText status={r.hazardStatus} />
                    <p className="text-slate-600 leading-snug">{r.hazardNotes}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
