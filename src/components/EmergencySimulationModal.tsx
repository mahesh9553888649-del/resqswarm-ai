import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  Play,
  RotateCcw,
  ShieldAlert,
  Truck,
} from 'lucide-react';
import { useResqSwarm } from '../context/ResqSwarmContext';
import type {
  CoordinatedAgentPayload,
  Incident,
  OrderDeliveryStatus,
  OrderSupplyLine,
  ReliefOrder,
} from '../types/resqswarm';
import {
  formatTime,
  HazardStatusText,
  Modal,
  ORDER_STATUS_LABELS,
  OrderStatusText,
  SeverityText,
} from './ui/CommonUI';

interface StepRecord {
  key: string;
  stepNumber: number;
  title: string;
  helperLabel: string;
  status: 'pending' | 'running' | 'completed' | 'warning';
  task: string;
  result: string;
  timestamp: string;
}

const DELIVERY_STAGES: OrderDeliveryStatus[] = ['Pending', 'Assigned', 'In Transit', 'Delivered'];

const INITIAL_STEPS: StepRecord[] = [
  {
    key: 'detect',
    stepNumber: 1,
    title: 'Detect an emergency',
    helperLabel: 'Emergency Checker',
    status: 'pending',
    task: 'Find or create a sample emergency and check how many people need help',
    result: 'Waiting to start',
    timestamp: '',
  },
  {
    key: 'supplies',
    stepNumber: 2,
    title: 'Check available supplies',
    helperLabel: 'Supply Checker',
    status: 'pending',
    task: 'Check warehouse stock to see if all needed relief items are available',
    result: 'Waiting for Step 1',
    timestamp: '',
  },
  {
    key: 'vehicle',
    stepNumber: 3,
    title: 'Find an available vehicle',
    helperLabel: 'Vehicle Manager',
    status: 'pending',
    task: 'Find a ready rescue vehicle with enough space for the supplies',
    result: 'Waiting for Step 2',
    timestamp: '',
  },
  {
    key: 'route',
    stepNumber: 4,
    title: 'Check the delivery route',
    helperLabel: 'Route Checker',
    status: 'pending',
    task: 'Check sample roads, avoid blocked roads, and pick the safest route',
    result: 'Waiting for Step 3',
    timestamp: '',
  },
  {
    key: 'order',
    stepNumber: 5,
    title: 'Create a delivery order',
    helperLabel: 'Main Coordinator',
    status: 'pending',
    task: 'Confirm nothing is missing, reserve supplies, and create the delivery order',
    result: 'Waiting for Step 4',
    timestamp: '',
  },
  {
    key: 'progress',
    stepNumber: 6,
    title: 'Show the delivery progress',
    helperLabel: 'Delivery Tracking',
    status: 'pending',
    task: 'Start the delivery trip and show step-by-step progress to the destination',
    result: 'Waiting for Step 5',
    timestamp: '',
  },
];

function sleep(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function DemoDeliveryProgress({ order }: { order: ReliefOrder }) {
  const currentIdx = DELIVERY_STAGES.indexOf(order.status);

  const getStepTime = (stage: OrderDeliveryStatus, idx: number): string | null => {
    const entry = order.statusHistory?.find((h) => h.status === stage);
    if (entry) return entry.timestamp;
    if (idx === 0) return order.createdAt;
    if (idx === currentIdx) return order.updatedAt;
    return null;
  };

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-md p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <span className="text-xs font-semibold text-slate-900">
          Delivery Progress — {order.id} (Demo Data)
        </span>
        <OrderStatusText status={order.status} />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {DELIVERY_STAGES.map((stage, idx) => {
          const isCompleted =
            idx < currentIdx || (idx === currentIdx && order.status === 'Delivered');
          const isCurrent = idx === currentIdx && order.status !== 'Delivered';
          const ts = idx <= currentIdx ? getStepTime(stage, idx) : null;

          return (
            <div key={stage} className="relative flex flex-col">
              {idx < DELIVERY_STAGES.length - 1 && (
                <div
                  className={`hidden sm:block absolute top-2.5 left-6 right-0 h-0.5 ${
                    idx < currentIdx ? 'bg-emerald-500' : 'bg-slate-200'
                  }`}
                  aria-hidden="true"
                />
              )}

              <div className="flex items-center gap-2 relative z-10">
                {isCompleted ? (
                  <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  </span>
                ) : isCurrent ? (
                  <span className="w-5 h-5 rounded-full bg-orange-600 text-white flex items-center justify-center shrink-0">
                    {stage === 'In Transit' ? (
                      <Truck className="w-3 h-3" />
                    ) : (
                      <Clock className="w-3 h-3" />
                    )}
                  </span>
                ) : (
                  <span className="w-5 h-5 rounded-full bg-white border border-slate-300 text-[10px] font-mono text-slate-400 flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                )}

                <span
                  className={`text-xs leading-tight ${
                    isCompleted
                      ? 'font-semibold text-emerald-800'
                      : isCurrent
                        ? 'font-semibold text-orange-700'
                        : 'text-slate-400'
                  }`}
                >
                  {ORDER_STATUS_LABELS[stage]}
                </span>
              </div>

              <span className="pl-7 mt-0.5 text-[11px] font-mono tabular-nums text-slate-400">
                {ts ? formatTime(ts) : 'Not yet'}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function EmergencySimulationModal() {
  const {
    state,
    simulationModalOpen,
    closeSimulationModal,
    simulationTargetIncidentId,
    addIncident,
    createReliefOrder,
    updateOrderStatus,
    updateAgentSnapshot,
    setLastSimulationRun,
    addActivityLog,
    requestAgentCoordination,
    setActivePage,
    resetDemoData,
    pushToast,
  } = useResqSwarm();

  const [scenarioMode, setScenarioMode] = useState<'new-flood' | 'existing'>('new-flood');
  const [selectedIncidentId, setSelectedIncidentId] = useState<string>('');
  const [running, setRunning] = useState(false);
  const runningRef = useRef(false);
  const [steps, setSteps] = useState<StepRecord[]>(INITIAL_STEPS);
  const [activeIncident, setActiveIncident] = useState<Incident | null>(null);
  const [payload, setPayload] = useState<CoordinatedAgentPayload | null>(null);
  const [createdOrderId, setCreatedOrderId] = useState<string | null>(null);
  const [runError, setRunError] = useState<string | null>(null);

  const openIncidents = useMemo(
    () => state.incidents.filter((i) => i.status !== 'Resolved'),
    [state.incidents]
  );
  const liveCreatedOrder: ReliefOrder | null = createdOrderId
    ? state.orders.find((o) => o.id === createdOrderId) ?? null
    : null;

  useEffect(() => {
    if (!simulationModalOpen) return;
    if (simulationTargetIncidentId) {
      setScenarioMode('existing');
      setSelectedIncidentId(simulationTargetIncidentId);
    } else {
      setScenarioMode('new-flood');
      setSelectedIncidentId((prev) =>
        openIncidents.some((inc) => inc.id === prev) ? prev : openIncidents[0]?.id ?? ''
      );
    }
    // Only sync defaults when the modal opens or target incident changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [simulationModalOpen, simulationTargetIncidentId]);

  useEffect(() => {
    if (!openIncidents.some((inc) => inc.id === selectedIncidentId)) {
      setSelectedIncidentId(openIncidents[0]?.id ?? '');
    }
  }, [openIncidents, selectedIncidentId]);

  // Clear stale run results if demo data was reset or the simulated incident/order was removed externally
  useEffect(() => {
    if (running) return;
    const incidentMissing =
      activeIncident !== null && !state.incidents.some((inc) => inc.id === activeIncident.id);
    const orderMissing =
      createdOrderId !== null && !state.orders.some((ord) => ord.id === createdOrderId);
    if (incidentMissing || orderMissing) {
      setSteps(INITIAL_STEPS);
      setActiveIncident(null);
      setPayload(null);
      setCreatedOrderId(null);
      setRunError(null);
    }
  }, [running, activeIncident, createdOrderId, state.incidents, state.orders]);

  const resetRunState = () => {
    setSteps(INITIAL_STEPS);
    setActiveIncident(null);
    setPayload(null);
    setCreatedOrderId(null);
    setRunError(null);
  };

  const updateStep = (key: string, patch: Partial<StepRecord>) => {
    setSteps((prev) => prev.map((s) => (s.key === key ? { ...s, ...patch } : s)));
  };

  const completedStepsCount = steps.filter(
    (s) => s.status === 'completed' || s.status === 'warning'
  ).length;
  const progressPct = Math.round((completedStepsCount / steps.length) * 100);

  const runSimulation = async () => {
    if (running || runningRef.current) return;
    runningRef.current = true;
    resetRunState();
    setRunning(true);

    const delay = Math.max(250, state.settings.simulationStepDelayMs);

    try {
      // STEP 1: Detect an emergency
      updateStep('detect', {
        status: 'running',
        result: 'Detecting the sample emergency and checking how urgent it is…',
      });
      await sleep(delay);

      let targetIncident: Incident;
      if (scenarioMode === 'existing') {
        const found = state.incidents.find((i) => i.id === selectedIncidentId);
        if (!found) {
          throw new Error('Please choose an emergency from the list before starting.');
        }
        targetIncident = found;
      } else {
        const maxAreaNum = state.incidents.reduce((max, inc) => {
          const match = inc.name.match(/Cheyyeru River Flood Demo — Area (\d+)/i);
          if (!match) return max;
          const n = Number(match[1]);
          return Number.isFinite(n) ? Math.max(max, n) : max;
        }, 0);
        targetIncident = addIncident({
          name: `Cheyyeru River Flood Demo — Area ${maxAreaNum + 1}`,
          type: 'Flood',
          severity: 'Critical',
          location: 'Cheyyeru Basin / Nandalur',
          affectedPeople: 920,
          requiredSupplies: [
            { itemName: 'Drinking Water', quantity: 150, unit: '20L Cans' },
            { itemName: 'Food Packets', quantity: 300, unit: 'Packets' },
            { itemName: 'Medical Kits', quantity: 20, unit: 'Kits' },
            { itemName: 'Blankets', quantity: 80, unit: 'Units' },
          ],
          description:
            'Demo flood test: Heavy rain raised river water near Nandalur and Rajampet villages. A local school shelter is open for 920 people.',
          status: 'Active',
          isDemoData: true,
        });
      }

      setActiveIncident(targetIncident);
      updateAgentSnapshot('Emergency Monitoring Agent', {
        status: 'Running',
        taskPerformed: `Checking ${targetIncident.id} (${targetIncident.name})`,
        timestamp: new Date().toISOString(),
      });

      const response = await requestAgentCoordination(targetIncident);
      setPayload(response);
      const { coordination } = response;

      const t1 = new Date().toISOString();
      updateStep('detect', {
        status: 'completed',
        task: `Detected ${targetIncident.id}: ${targetIncident.name}`,
        result: `${coordination.emergencyMonitoring.resultSummary} (Estimated load: ${coordination.emergencyMonitoring.estimatedLoadKg.toLocaleString()} kg.)`,
        timestamp: t1,
      });
      updateAgentSnapshot('Emergency Monitoring Agent', {
        status: 'Completed',
        taskPerformed: coordination.emergencyMonitoring.task,
        result: coordination.emergencyMonitoring.resultSummary,
        timestamp: t1,
      });
      addActivityLog({
        agentName: 'Emergency Monitoring Agent',
        activityType: 'Monitoring',
        action: coordination.emergencyMonitoring.task,
        referenceId: targetIncident.id,
        result: coordination.emergencyMonitoring.resultSummary,
        timestamp: t1,
        status: 'Success',
      });

      // STEP 2: Check available supplies
      updateStep('supplies', {
        status: 'running',
        result: 'Checking warehouse stock for every item needed…',
      });
      updateAgentSnapshot('Supply Management Agent', {
        status: 'Running',
        taskPerformed: `Checking supplies for ${targetIncident.id}`,
        timestamp: new Date().toISOString(),
      });
      await sleep(delay);

      const t2 = new Date().toISOString();
      const supplyOk = coordination.supplyManagement.canFulfillAll;
      updateStep('supplies', {
        status: supplyOk ? 'completed' : 'warning',
        task: coordination.supplyManagement.task,
        result: coordination.supplyManagement.resultSummary,
        timestamp: t2,
      });
      updateAgentSnapshot('Supply Management Agent', {
        status: supplyOk ? 'Completed' : 'Warning',
        taskPerformed: coordination.supplyManagement.task,
        result: coordination.supplyManagement.resultSummary,
        timestamp: t2,
      });
      addActivityLog({
        agentName: 'Supply Management Agent',
        activityType: 'Inventory',
        action: coordination.supplyManagement.task,
        referenceId: targetIncident.id,
        result: coordination.supplyManagement.resultSummary,
        timestamp: t2,
        status: supplyOk ? 'Success' : 'Warning',
      });

      // STEP 3: Find an available vehicle
      updateStep('vehicle', {
        status: 'running',
        result: 'Looking for a ready vehicle with enough load space…',
      });
      updateAgentSnapshot('Fleet Coordination Agent', {
        status: 'Running',
        taskPerformed: `Choosing a vehicle for ${targetIncident.id}`,
        timestamp: new Date().toISOString(),
      });
      await sleep(delay);

      const t3 = new Date().toISOString();
      const fleetOk = coordination.fleetCoordination.vehicleAvailable;
      updateStep('vehicle', {
        status: fleetOk ? 'completed' : 'warning',
        task: coordination.fleetCoordination.task,
        result: coordination.fleetCoordination.resultSummary,
        timestamp: t3,
      });
      updateAgentSnapshot('Fleet Coordination Agent', {
        status: fleetOk ? 'Completed' : 'Warning',
        taskPerformed: coordination.fleetCoordination.task,
        result: coordination.fleetCoordination.resultSummary,
        timestamp: t3,
      });
      addActivityLog({
        agentName: 'Fleet Coordination Agent',
        activityType: 'Fleet',
        action: coordination.fleetCoordination.task,
        referenceId: coordination.fleetCoordination.selectedVehicleId ?? targetIncident.id,
        result: coordination.fleetCoordination.resultSummary,
        timestamp: t3,
        status: fleetOk ? 'Success' : 'Warning',
      });

      // STEP 4: Check the delivery route
      updateStep('route', {
        status: 'running',
        result: 'Checking sample roads and avoiding blocked bridges…',
      });
      updateAgentSnapshot('Route Planning Agent', {
        status: 'Running',
        taskPerformed: `Checking delivery roads to ${targetIncident.location}`,
        timestamp: new Date().toISOString(),
      });
      await sleep(delay);

      const t4 = new Date().toISOString();
      const routeOk = coordination.routePlanning.routeAvailable;
      updateStep('route', {
        status: routeOk ? 'completed' : 'warning',
        task: coordination.routePlanning.task,
        result: coordination.routePlanning.resultSummary,
        timestamp: t4,
      });
      updateAgentSnapshot('Route Planning Agent', {
        status: routeOk ? 'Completed' : 'Warning',
        taskPerformed: coordination.routePlanning.task,
        result: coordination.routePlanning.resultSummary,
        timestamp: t4,
      });
      addActivityLog({
        agentName: 'Route Planning Agent',
        activityType: 'Routing',
        action: coordination.routePlanning.task,
        referenceId: coordination.routePlanning.selectedRouteId ?? targetIncident.id,
        result: coordination.routePlanning.resultSummary,
        timestamp: t4,
        status: routeOk ? 'Success' : 'Warning',
      });

      // STEP 5: Create a delivery order
      updateStep('order', {
        status: 'running',
        result: 'Reviewing all checks and creating the delivery order…',
      });
      updateAgentSnapshot('Central Coordination Agent', {
        status: 'Running',
        taskPerformed: `Building delivery plan for ${targetIncident.id}`,
        timestamp: new Date().toISOString(),
      });
      await sleep(delay);

      const t5 = new Date().toISOString();
      let dispatchedOrder: ReliefOrder | null = null;

      if (
        coordination.centralCoordination.canDispatchOrder &&
        coordination.fleetCoordination.selectedVehicleId &&
        coordination.routePlanning.selectedRouteId &&
        coordination.supplyManagement.allocations.length > 0
      ) {
        const orderLines: OrderSupplyLine[] = coordination.supplyManagement.allocations.map((a) => ({
          supplyId: a.supplyId,
          itemName: a.itemName,
          quantity: a.allocatedQty,
          unit: a.unit,
        }));

        const orderResult = createReliefOrder({
          incidentId: targetIncident.id,
          supplies: orderLines,
          vehicleId: coordination.fleetCoordination.selectedVehicleId,
          routeId: coordination.routePlanning.selectedRouteId,
          priority: coordination.centralCoordination.recommendedPriority,
          notes: coordination.centralCoordination.actionPlan,
          createdByAgent: true,
        });

        if (orderResult.ok && orderResult.order) {
          dispatchedOrder = orderResult.order;
          setCreatedOrderId(orderResult.order.id);
          setLastSimulationRun({
            incidentId: targetIncident.id,
            incidentName: targetIncident.name,
            incidentLocation: targetIncident.location,
            createdOrderId: orderResult.order.id,
            payload: response,
            ranAt: t5,
          });
          updateStep('order', {
            status: 'completed',
            task: `Created delivery order ${orderResult.order.id}`,
            result: `Reserved ${orderLines.length} supply item(s) from stock and assigned ${orderResult.order.vehicleCode} on ${coordination.routePlanning.routeName}.`,
            timestamp: t5,
          });
          updateAgentSnapshot('Central Coordination Agent', {
            status: 'Completed',
            taskPerformed: `Created delivery ${orderResult.order.id} for ${targetIncident.id}`,
            result: coordination.centralCoordination.resultSummary,
            timestamp: t5,
          });
          addActivityLog({
            agentName: 'Central Coordination Agent',
            activityType: 'Coordination',
            action: `Finished response plan and created delivery ${orderResult.order.id}`,
            referenceId: orderResult.order.id,
            result: coordination.centralCoordination.actionPlan,
            timestamp: t5,
            status: 'Success',
          });
        } else {
          setLastSimulationRun({
            incidentId: targetIncident.id,
            incidentName: targetIncident.name,
            incidentLocation: targetIncident.location,
            createdOrderId: null,
            payload: response,
            ranAt: t5,
          });
          updateStep('order', {
            status: 'warning',
            task: 'Paused delivery — something was missing',
            result: orderResult.error || 'Not enough supplies or no vehicle ready.',
            timestamp: t5,
          });
          updateAgentSnapshot('Central Coordination Agent', {
            status: 'Warning',
            taskPerformed: `Paused delivery for ${targetIncident.id}`,
            result: orderResult.error || 'Missing items or vehicle.',
            timestamp: t5,
          });
          addActivityLog({
            agentName: 'Central Coordination Agent',
            activityType: 'Coordination',
            action: 'Delivery paused because of missing items',
            referenceId: targetIncident.id,
            result: orderResult.error || 'Not enough stock or no vehicle free.',
            timestamp: t5,
            status: 'Warning',
          });
        }
      } else {
        setLastSimulationRun({
          incidentId: targetIncident.id,
          incidentName: targetIncident.name,
          incidentLocation: targetIncident.location,
          createdOrderId: null,
          payload: response,
          ranAt: t5,
        });
        updateStep('order', {
          status: 'warning',
          task: 'Delivery paused — missing items found',
          result: coordination.centralCoordination.resultSummary,
          timestamp: t5,
        });
        updateAgentSnapshot('Central Coordination Agent', {
          status: 'Warning',
          taskPerformed: `Paused delivery for ${targetIncident.id} — items missing`,
          result: coordination.centralCoordination.resultSummary,
          timestamp: t5,
        });
        addActivityLog({
          agentName: 'Central Coordination Agent',
          activityType: 'Coordination',
          action: `Delivery paused for ${targetIncident.id} — items missing`,
          referenceId: targetIncident.id,
          result: coordination.centralCoordination.missingResources.join(' | '),
          timestamp: t5,
          status: 'Warning',
        });
      }

      // STEP 6: Show the delivery progress
      updateStep('progress', {
        status: 'running',
        result: dispatchedOrder
          ? `Starting demo trip for ${dispatchedOrder.id}…`
          : 'Checking if a delivery can start…',
      });
      await sleep(delay);

      const t6 = new Date().toISOString();
      if (dispatchedOrder) {
        updateOrderStatus(dispatchedOrder.id, 'In Transit');
        updateStep('progress', {
          status: 'completed',
          task: `Delivery ${dispatchedOrder.id} is now On the Way`,
          result: `${dispatchedOrder.vehicleCode} left the warehouse heading to ${targetIncident.location} (about ${coordination.routePlanning.estimatedTimeMin} min demo trip). Use the button below to mark it Delivered Successfully.`,
          timestamp: t6,
        });
        pushToast({
          type: 'success',
          title: `Demo Complete — ${dispatchedOrder.id} Is On the Way`,
          description: `Supplies were updated and ${dispatchedOrder.vehicleCode} is heading to ${targetIncident.location}.`,
        });
      } else {
        updateStep('progress', {
          status: 'warning',
          task: 'Delivery has not started yet',
          result: 'Fix the missing supplies, vehicle, or road listed below, then run the demo again.',
          timestamp: t6,
        });
        pushToast({
          type: 'warning',
          title: 'Demo Finished — Some Items Are Missing',
          description: 'No delivery was created. Check the summary below to see what is needed.',
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Something went wrong during the demo.';
      setRunError(msg);
      pushToast({
        type: 'error',
        title: 'Demo Could Not Finish',
        description: msg,
      });
    } finally {
      runningRef.current = false;
      setRunning(false);
    }
  };

  return (
    <Modal
      open={simulationModalOpen}
      onClose={() => {
        if (!running) closeSimulationModal();
      }}
      title="Test Emergency Response"
      subtitle="Follow all 6 steps as the system detects a sample emergency, checks supplies, picks a vehicle and road, creates a delivery order, and shows delivery progress."
      size="xl"
    >
      <div className="space-y-5">
        {/* Visible Demo Data Notice inside Modal */}
        <div className="bg-slate-100 border border-slate-200 rounded-md px-3.5 py-2.5 flex items-start gap-2 text-xs text-slate-700">
          <Info className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            <strong className="text-slate-900">Demo Data:</strong> This test uses sample Rajampet
            data saved in your browser. It updates your demo stock, vehicles, and deliveries so you
            can see the full workflow in action.
          </span>
        </div>

        {/* Demo Setup Controls */}
        <div className="bg-slate-50 border border-slate-200 rounded-md p-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-2 flex-1">
              <p className="text-xs font-semibold text-slate-900">Choose What to Test</p>
              <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-md gap-1">
                <button
                  type="button"
                  disabled={running}
                  onClick={() => setScenarioMode('new-flood')}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    scenarioMode === 'new-flood'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Create New Sample Flood
                </button>
                <button
                  type="button"
                  disabled={running}
                  onClick={() => setScenarioMode('existing')}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    scenarioMode === 'existing'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Pick Existing Emergency
                </button>
              </div>

              {scenarioMode === 'existing' ? (
                <div className="pt-1 max-w-md">
                  <select
                    value={selectedIncidentId}
                    onChange={(e) => setSelectedIncidentId(e.target.value)}
                    disabled={running}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                  >
                    {openIncidents.length === 0 && (
                      <option value="">No open emergencies right now</option>
                    )}
                    {openIncidents.map((inc) => (
                      <option key={inc.id} value={inc.id}>
                        {inc.id} — {inc.name} ({inc.severity}, {inc.location})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <p className="text-xs text-slate-600">
                  Creates a sample Critical flood in Cheyyeru Basin / Nandalur (920 people) needing
                  Drinking Water, Food Packets, Medical Kits, and Blankets.
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={running}
                onClick={() => {
                  resetDemoData();
                  resetRunState();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Demo Data
              </button>
              <button
                type="button"
                disabled={running || (scenarioMode === 'existing' && !selectedIncidentId)}
                onClick={runSimulation}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-orange-600 hover:bg-orange-700 disabled:opacity-50 rounded-md transition-colors whitespace-nowrap"
              >
                {running ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Running Demo…
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    Start Full Demo
                  </>
                )}
              </button>
            </div>
          </div>

          {payload && (
            <div className="mt-3 pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span>
                Planner Used:{' '}
                <strong className="text-slate-900">
                  {payload.mode === 'gemini_ai'
                    ? 'Online Smart Assistant (Gemini)'
                    : 'Built-in Local Backup Planner'}
                </strong>
              </span>
              {payload.fallbackReason && (
                <span className="text-orange-700">{payload.fallbackReason}</span>
              )}
            </div>
          )}
        </div>

        {runError && (
          <div className="flex items-start gap-2.5 p-3.5 bg-red-50 border border-red-200 rounded-md text-xs text-red-800">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
            <span>{runError}</span>
          </div>
        )}

        {/* Step-by-Step Progress with Simple Progress Bar */}
        <div className="border border-slate-200 rounded-md overflow-hidden">
          <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-slate-900">
                6-Step Emergency Response Progress
              </h3>
              <span className="text-xs text-slate-600 font-mono tabular-nums">
                {completedStepsCount} of {steps.length} steps done ({progressPct}%)
              </span>
            </div>
            <div className="h-2 w-full bg-slate-200 rounded-sm overflow-hidden">
              <div
                className="h-full bg-emerald-600 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <div className="divide-y divide-slate-200 bg-white">
            {steps.map((step) => (
              <div
                key={step.key}
                className={`px-4 py-3 flex items-start gap-3 ${
                  step.status === 'running' ? 'bg-orange-50/40' : ''
                }`}
              >
                <div className="mt-0.5 shrink-0">
                  {step.status === 'running' ? (
                    <Loader2 className="w-4 h-4 text-orange-600 animate-spin" />
                  ) : step.status === 'completed' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  ) : step.status === 'warning' ? (
                    <AlertTriangle className="w-4 h-4 text-orange-600" />
                  ) : (
                    <span className="w-4 h-4 rounded-full border border-slate-300 text-[10px] font-mono text-slate-500 flex items-center justify-center">
                      {step.stepNumber}
                    </span>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-slate-900">
                        {step.stepNumber}. {step.title}
                      </span>
                      <span className="text-[11px] text-slate-400">·</span>
                      <span className="text-[11px] text-slate-500">{step.helperLabel}</span>
                    </div>
                    <div className="flex items-center gap-3 text-[11px]">
                      <span
                        className={
                          step.status === 'completed'
                            ? 'text-emerald-700 font-semibold'
                            : step.status === 'warning'
                              ? 'text-orange-700 font-semibold'
                              : step.status === 'running'
                                ? 'text-orange-700 font-semibold'
                                : 'text-slate-400'
                        }
                      >
                        {step.status === 'pending'
                          ? 'Waiting'
                          : step.status === 'running'
                            ? 'Working…'
                            : step.status === 'warning'
                              ? 'Needs Attention'
                              : 'Done'}
                      </span>
                      {step.timestamp && (
                        <span className="font-mono text-slate-400 tabular-nums">
                          {formatTime(step.timestamp)}
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">{step.task}</p>
                  <p className="text-xs text-slate-800 mt-1 leading-relaxed">{step.result}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Final Result & Delivery Progress Panel */}
        {payload && !running && (
          <div className="border border-slate-200 rounded-md bg-white overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {liveCreatedOrder ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-orange-600" />
                )}
                <h3 className="text-xs font-semibold text-slate-900">
                  {liveCreatedOrder
                    ? `Delivery Order ${liveCreatedOrder.id} Created & Tracking Started`
                    : 'Delivery Not Created — Something Is Missing'}
                </h3>
              </div>
              {activeIncident && <SeverityText severity={activeIncident.severity} />}
            </div>

            <div className="p-4 space-y-4">
              <p className="text-xs text-slate-700 leading-relaxed">
                {payload.coordination.centralCoordination.actionPlan}
              </p>

              {liveCreatedOrder ? (
                <>
                  {/* Step 6 Visual Delivery Progress Tracker */}
                  <DemoDeliveryProgress order={liveCreatedOrder} />

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100 text-xs">
                    <div>
                      <span className="block text-slate-500">Chosen Vehicle</span>
                      <span className="font-mono font-semibold text-slate-900 mt-0.5 block">
                        {liveCreatedOrder.vehicleCode}
                      </span>
                      <span className="text-slate-600">
                        Driver: {payload.coordination.fleetCoordination.driverName} ·{' '}
                        {payload.coordination.fleetCoordination.vehicleType}
                      </span>
                    </div>
                    <div>
                      <span className="block text-slate-500">Chosen Sample Road</span>
                      <span className="font-medium text-slate-900 mt-0.5 block">
                        {payload.coordination.routePlanning.routeName}
                      </span>
                      <div className="mt-0.5 flex items-center gap-2 text-slate-600 font-mono tabular-nums">
                        <span>{payload.coordination.routePlanning.distanceKm} km</span>
                        <span>·</span>
                        <span>About {payload.coordination.routePlanning.estimatedTimeMin} min</span>
                      </div>
                      <div className="mt-1">
                        <HazardStatusText status={payload.coordination.routePlanning.hazardStatus} />
                      </div>
                    </div>
                    <div>
                      <span className="block text-slate-500">Update Demo Delivery</span>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {liveCreatedOrder.status === 'Assigned' && (
                          <button
                            type="button"
                            onClick={() => updateOrderStatus(liveCreatedOrder.id, 'In Transit')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-orange-600 hover:bg-orange-700 rounded transition-colors"
                          >
                            <Truck className="w-3.5 h-3.5" />
                            Send On the Way
                          </button>
                        )}
                        {liveCreatedOrder.status !== 'Delivered' ? (
                          <button
                            type="button"
                            onClick={() => {
                              updateOrderStatus(liveCreatedOrder.id, 'Delivered');
                              pushToast({
                                type: 'success',
                                title: `${liveCreatedOrder.id} Delivered Successfully`,
                                description: `Vehicle ${liveCreatedOrder.vehicleCode} is now Ready for the next trip.`,
                              });
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded transition-colors"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Mark Delivered Successfully
                          </button>
                        ) : (
                          <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1">
                            <CheckCircle2 className="w-4 h-4" />
                            Delivered! Vehicle is Ready again.
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Supplies Reserved from Stock */}
                  <div className="pt-3 border-t border-slate-100">
                    <span className="block text-xs font-medium text-slate-700 mb-2">
                      Supplies Packed from Warehouse
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {liveCreatedOrder.supplies.map((s) => (
                        <div
                          key={s.supplyId}
                          className="flex items-center justify-between text-xs py-1.5 px-3 bg-slate-50 border border-slate-200 rounded"
                        >
                          <span className="text-slate-800 truncate">{s.itemName}</span>
                          <span className="font-mono font-semibold text-slate-900 tabular-nums shrink-0 ml-2">
                            {s.quantity} {s.unit}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                <div className="bg-orange-50 border border-orange-200 rounded-md p-3.5 space-y-2">
                  <p className="text-xs font-semibold text-orange-900">
                    What Is Missing Right Now
                  </p>
                  <ul className="list-disc pl-4 space-y-1 text-xs text-orange-800">
                    {payload.coordination.centralCoordination.missingResources.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                  <div className="flex flex-wrap gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        closeSimulationModal();
                        setActivePage('inventory');
                      }}
                      className="px-3 py-1.5 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded hover:bg-slate-50"
                    >
                      Add More Supplies
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        closeSimulationModal();
                        setActivePage('fleet');
                      }}
                      className="px-3 py-1.5 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded hover:bg-slate-50"
                    >
                      Check Vehicles
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    closeSimulationModal();
                    setActivePage('ai-team');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
                >
                  Open AI Team View
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    closeSimulationModal();
                    setActivePage('activity-log');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
                >
                  See Recent Activities
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                {liveCreatedOrder && (
                  <button
                    type="button"
                    onClick={() => {
                      closeSimulationModal();
                      setActivePage('orders');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md"
                  >
                    Go to Supply Deliveries
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
