import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Clock,
  Eye,
  MapPin,
  Package,
  Plus,
  Search,
  Trash2,
  Truck,
} from 'lucide-react';
import { useResqSwarm } from '../context/ResqSwarmContext';
import type {
  OrderDeliveryStatus,
  OrderSupplyLine,
  ReliefOrder,
  SeverityLevel,
} from '../types/resqswarm';
import {
  EmptyState,
  formatDateTime,
  formatTime,
  Modal,
  ORDER_STATUS_LABELS,
  OrderStatusText,
  SeverityText,
} from '../components/ui/CommonUI';

const ORDER_STATUSES: OrderDeliveryStatus[] = ['Pending', 'Assigned', 'In Transit', 'Delivered'];
const PRIORITIES: SeverityLevel[] = ['Critical', 'High', 'Medium', 'Low'];

interface DraftSupplyRow {
  supplyId: string;
  quantity: number;
}

function DeliveryProgressTimeline({ order }: { order: ReliefOrder }) {
  const currentIdx = ORDER_STATUSES.indexOf(order.status);

  const getStepTimestamp = (status: OrderDeliveryStatus, idx: number): string | null => {
    const found = order.statusHistory?.find((h) => h.status === status);
    if (found) return found.timestamp;
    if (idx === 0) return order.createdAt;
    if (idx === currentIdx) return order.updatedAt;
    return null;
  };

  return (
    <div className="pt-3 mt-3 border-t border-slate-100" aria-label={`Delivery timeline for ${order.id}`}>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {ORDER_STATUSES.map((stepStatus, idx) => {
          const isCompleted = idx < currentIdx || (idx === currentIdx && order.status === 'Delivered');
          const isCurrent = idx === currentIdx && order.status !== 'Delivered';
          const ts = idx <= currentIdx ? getStepTimestamp(stepStatus, idx) : null;

          return (
            <div key={stepStatus} className="relative flex flex-col">
              {/* Connecting bar on desktop */}
              {idx < ORDER_STATUSES.length - 1 && (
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
                    {stepStatus === 'In Transit' ? (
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
                        : 'font-normal text-slate-400'
                  }`}
                >
                  {ORDER_STATUS_LABELS[stepStatus]}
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

export function ReliefOrdersPage() {
  const {
    state,
    routePrefillDraft,
    setRoutePrefillDraft,
    createReliefOrder,
    updateOrderStatus,
    pushToast,
  } = useResqSwarm();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [priorityFilter, setPriorityFilter] = useState<string>('All');

  const [createOpen, setCreateOpen] = useState(false);
  const [detailOrderId, setDetailOrderId] = useState<string | null>(null);

  // Create Delivery Form State
  const [incidentId, setIncidentId] = useState('');
  const [vehicleId, setVehicleId] = useState('');
  const [routeId, setRouteId] = useState('');
  const [priority, setPriority] = useState<SeverityLevel>('High');
  const [notes, setNotes] = useState('');
  const [supplyRows, setSupplyRows] = useState<DraftSupplyRow[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  const openIncidents = state.incidents.filter((i) => i.status !== 'Resolved');
  const availableVehicles = state.fleet.filter((v) => v.status === 'Available');
  const usableRoutes = state.routes.filter((r) => r.hazardStatus !== 'Blocked');
  const inStockSupplies = state.inventory.filter((s) => s.availableQuantity > 0);

  const initOrderForm = (prefill?: { incidentId?: string; routeId?: string; vehicleId?: string }) => {
    const defaultInc =
      (prefill?.incidentId && state.incidents.find((i) => i.id === prefill.incidentId)) ||
      openIncidents[0] ||
      state.incidents[0];
    const defaultVeh =
      (prefill?.vehicleId && availableVehicles.find((v) => v.id === prefill.vehicleId)) ||
      availableVehicles[0];
    const defaultRte =
      (prefill?.routeId && usableRoutes.find((r) => r.id === prefill.routeId)) ||
      (defaultInc &&
        usableRoutes.find((r) => r.destination === defaultInc.location)) ||
      usableRoutes[0];

    setIncidentId(defaultInc?.id ?? '');
    setVehicleId(defaultVeh?.id ?? '');
    setRouteId(defaultRte?.id ?? '');
    setPriority(defaultInc?.severity ?? 'High');
    setNotes('');
    setFormError(null);

    if (inStockSupplies.length > 0) {
      setSupplyRows([
        {
          supplyId: inStockSupplies[0].id,
          quantity: Math.min(50, inStockSupplies[0].availableQuantity),
        },
      ]);
    } else {
      setSupplyRows([]);
    }
  };

  useEffect(() => {
    if (routePrefillDraft) {
      initOrderForm(routePrefillDraft);
      setCreateOpen(true);
      setRoutePrefillDraft(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routePrefillDraft]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.orders.filter((order) => {
      if (statusFilter !== 'All' && order.status !== statusFilter) return false;
      if (priorityFilter !== 'All' && order.priority !== priorityFilter) return false;
      if (
        q &&
        !order.id.toLowerCase().includes(q) &&
        !order.incidentName.toLowerCase().includes(q) &&
        !order.vehicleCode.toLowerCase().includes(q) &&
        !order.destination.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [state.orders, search, statusFilter, priorityFilter]);

  const selectedIncident = state.incidents.find((i) => i.id === incidentId) ?? null;
  const detailOrder: ReliefOrder | null = detailOrderId
    ? state.orders.find((o) => o.id === detailOrderId) ?? null
    : null;

  const handleAddSupplyLine = () => {
    const usedIds = new Set(supplyRows.map((r) => r.supplyId));
    const next = inStockSupplies.find((s) => !usedIds.has(s.id)) ?? inStockSupplies[0];
    if (!next) return;
    setSupplyRows((prev) => [
      ...prev,
      { supplyId: next.id, quantity: Math.min(20, next.availableQuantity) },
    ]);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!incidentId) {
      setFormError('Please choose which emergency needs supplies.');
      return;
    }
    if (!vehicleId) {
      setFormError('No vehicle is ready right now. Finish a delivery or add a vehicle first.');
      return;
    }
    if (!routeId) {
      setFormError('Please pick a safe or caution road.');
      return;
    }
    if (supplyRows.length === 0) {
      setFormError('Please add at least one supply item to send.');
      return;
    }

    const lines: OrderSupplyLine[] = [];
    for (const row of supplyRows) {
      const inv = state.inventory.find((s) => s.id === row.supplyId);
      if (!inv) {
        setFormError('One of the supply items you picked is no longer available.');
        return;
      }
      if (!Number.isFinite(row.quantity) || row.quantity <= 0) {
        setFormError(`Please enter a number greater than 0 for ${inv.itemName}.`);
        return;
      }
      if (row.quantity > inv.availableQuantity) {
        setFormError(
          `Not enough ${inv.itemName} in stock. You asked for ${row.quantity} ${inv.unit}, but only ${inv.availableQuantity} ${inv.unit} are available.`
        );
        return;
      }
      lines.push({
        supplyId: inv.id,
        itemName: inv.itemName,
        quantity: Math.round(row.quantity),
        unit: inv.unit,
      });
    }

    const result = createReliefOrder({
      incidentId,
      supplies: lines,
      vehicleId,
      routeId,
      priority,
      notes: notes.trim() || undefined,
      createdByAgent: false,
    });

    if (!result.ok) {
      setFormError(result.error || 'Could not save this delivery. Please check the form.');
      return;
    }

    pushToast({
      type: 'success',
      title: `Delivery ${result.order!.id} created`,
      description: `Stock was updated and vehicle ${result.order!.vehicleCode} is assigned to ${result.order!.destination}.`,
    });
    setCreateOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-md p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search delivery ID, emergency, vehicle…"
              className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
            />
          </div>

          <div className="inline-flex flex-wrap items-center p-1 bg-slate-100 rounded-md gap-1">
            <button
              type="button"
              onClick={() => setStatusFilter('All')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                statusFilter === 'All'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All ({state.orders.length})
            </button>
            {ORDER_STATUSES.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {ORDER_STATUS_LABELS[st]}
              </button>
            ))}
          </div>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            aria-label="Filter by urgency"
            className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-md text-slate-700"
          >
            <option value="All">All Urgency Levels</option>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => {
            initOrderForm();
            setCreateOpen(true);
          }}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          New Supply Delivery
        </button>
      </div>

      {/* Delivery Tracking List with Live Progress Timelines */}
      <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Delivery Tracking ({filteredOrders.length})
            </h2>
            <p className="text-xs text-slate-500">
              Every delivery shows its emergency, supplies, vehicle, destination, and step-by-step progress (Demo Data)
            </p>
          </div>
        </div>

        {filteredOrders.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="No supply deliveries found"
            description="Click below to pack available supplies and assign a ready vehicle to an emergency."
            actionLabel="New Supply Delivery"
            onAction={() => {
              initOrderForm();
              setCreateOpen(true);
            }}
          />
        ) : (
          <div className="divide-y divide-slate-200">
            {filteredOrders.map((order) => {
              const vehicle = state.fleet.find((v) => v.id === order.vehicleId);
              return (
                <div key={order.id} className="p-5 hover:bg-slate-50/40 transition-colors">
                  {/* Top Row: Identity, Summary Info & Controls */}
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="space-y-2 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => setDetailOrderId(order.id)}
                          className="font-mono text-sm font-bold text-slate-900 hover:underline"
                        >
                          {order.id}
                        </button>
                        <SeverityText severity={order.priority} />
                        <span className="text-slate-300">·</span>
                        <OrderStatusText status={order.status} />
                        {order.createdByAgent && (
                          <span className="text-[11px] font-mono text-orange-700 font-semibold">
                            · AI TEAM PLAN
                          </span>
                        )}
                      </div>

                      <div>
                        <p className="text-sm font-semibold text-slate-900">{order.incidentName}</p>
                        <p className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-slate-400" />
                            Destination: <strong className="text-slate-700">{order.destination}</strong>
                          </span>
                          <span className="text-slate-300">·</span>
                          <span>Created {formatDateTime(order.createdAt)}</span>
                        </p>
                      </div>

                      {/* Supplies & Vehicle Summary */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1 text-xs">
                        <div className="flex items-start gap-2 text-slate-700">
                          <Package className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                          <div>
                            <span className="text-[11px] font-semibold text-slate-500 block">
                              Supplies Being Sent
                            </span>
                            <p className="text-slate-800 mt-0.5">
                              {order.supplies
                                .map(
                                  (s) =>
                                    `${s.quantity} ${s.unit} ${s.itemName.split('(')[0].trim()}`
                                )
                                .join(' · ')}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-start gap-2 text-slate-700">
                          <Truck className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                          <div>
                            <span className="text-[11px] font-semibold text-slate-500 block">
                              Vehicle & Sample Road
                            </span>
                            <p className="text-slate-800 mt-0.5">
                              <span className="font-mono font-semibold text-slate-900">
                                {order.vehicleCode}
                              </span>
                              {vehicle ? ` (${vehicle.driverName})` : ''} · {order.routeName}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Right Side Status & Quick Action Controls */}
                    <div className="flex flex-wrap lg:flex-col items-center lg:items-end gap-2 shrink-0">
                      <div className="flex items-center gap-2">
                        {order.status === 'Pending' && (
                          <button
                            type="button"
                            onClick={() => {
                              updateOrderStatus(order.id, 'Assigned');
                              pushToast({
                                type: 'info',
                                title: `${order.id} is now Ready to Go`,
                              });
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-md whitespace-nowrap"
                          >
                            Mark Ready to Go
                          </button>
                        )}
                        {order.status === 'Assigned' && (
                          <button
                            type="button"
                            onClick={() => {
                              updateOrderStatus(order.id, 'In Transit');
                              pushToast({
                                type: 'info',
                                title: `${order.id} is now On the Way`,
                              });
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-orange-600 hover:bg-orange-700 rounded-md whitespace-nowrap"
                          >
                            <Truck className="w-3.5 h-3.5" />
                            Send On the Way
                          </button>
                        )}
                        {order.status === 'In Transit' && (
                          <button
                            type="button"
                            onClick={() => {
                              updateOrderStatus(order.id, 'Delivered');
                              pushToast({
                                type: 'success',
                                title: `${order.id} Delivered Successfully`,
                                description: `Vehicle ${order.vehicleCode} is now Ready for the next trip.`,
                              });
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-md whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Mark Delivered Successfully
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setDetailOrderId(order.id)}
                          className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 rounded-md"
                          title="See full delivery details"
                          aria-label={`See details for ${order.id}`}
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <select
                        value={order.status}
                        onChange={(e) => {
                          const next = e.target.value as OrderDeliveryStatus;
                          updateOrderStatus(order.id, next);
                          pushToast({
                            type: next === 'Delivered' ? 'success' : 'info',
                            title: `Delivery ${order.id} is now ${ORDER_STATUS_LABELS[next]}`,
                            description:
                              next === 'Delivered'
                                ? `Vehicle ${order.vehicleCode} is now free for the next trip.`
                                : undefined,
                          });
                        }}
                        aria-label={`Change delivery status for ${order.id}`}
                        className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md text-slate-800"
                      >
                        {ORDER_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {ORDER_STATUS_LABELS[st]}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* 4-Step Visual Progress Timeline */}
                  <DeliveryProgressTimeline order={order} />
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create Supply Delivery Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New Supply Delivery"
        subtitle="Pick supplies in stock and a ready vehicle. Stock and vehicle status will update automatically."
        size="lg"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          {formError && (
            <div className="flex items-start gap-2 p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-md">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Choose Emergency <span className="text-red-600">*</span>
              </label>
              <select
                value={incidentId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setIncidentId(nextId);
                  const found = state.incidents.find((i) => i.id === nextId);
                  if (found) {
                    setPriority(found.severity);
                    const matchingRte = usableRoutes.find((r) => r.destination === found.location);
                    if (matchingRte) setRouteId(matchingRte.id);
                  }
                }}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md"
              >
                {state.incidents.map((inc) => (
                  <option key={inc.id} value={inc.id}>
                    {inc.id} — {inc.name} ({inc.severity}, {inc.location})
                  </option>
                ))}
              </select>
              {selectedIncident && (
                <p className="text-[11px] text-slate-500 mt-1">
                  Supplies asked for:{' '}
                  {selectedIncident.requiredSupplies
                    .map((s) => `${s.quantity} ${s.unit} ${s.itemName}`)
                    .join(' · ')}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Choose Ready Vehicle <span className="text-red-600">*</span>
              </label>
              <select
                value={vehicleId}
                onChange={(e) => setVehicleId(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md"
              >
                {availableVehicles.length === 0 && (
                  <option value="">No vehicles ready right now</option>
                )}
                {availableVehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.vehicleCode} — {v.vehicleType} (holds {v.capacityKg.toLocaleString()} kg)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                How Urgent?
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as SeverityLevel)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md"
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Choose Delivery Route (Sample Check) <span className="text-red-600">*</span>
              </label>
              <select
                value={routeId}
                onChange={(e) => setRouteId(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md"
              >
                {usableRoutes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} — {r.distanceKm} km, about {r.estimatedTimeMin} min [
                    {r.hazardStatus === 'Safe' ? 'Safe' : 'Use Caution'}]
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Supplies Selection */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-medium text-slate-700">
                Supplies to Send <span className="text-red-600">*</span>
              </label>
              <button
                type="button"
                disabled={inStockSupplies.length === 0}
                onClick={handleAddSupplyLine}
                className="text-xs font-medium text-slate-700 hover:text-slate-900 disabled:opacity-40 inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Another Item
              </button>
            </div>

            {inStockSupplies.length === 0 ? (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded p-3">
                All supplies are out of stock right now. Please add stock on the Available Supplies page first.
              </p>
            ) : (
              <div className="space-y-2">
                {supplyRows.map((row, idx) => {
                  const inv = state.inventory.find((s) => s.id === row.supplyId);
                  const overStock = inv ? row.quantity > inv.availableQuantity : false;

                  return (
                    <div key={idx} className="space-y-1">
                      <div className="grid grid-cols-12 gap-2 items-center">
                        <select
                          value={row.supplyId}
                          onChange={(e) => {
                            const nextSupplyId = e.target.value;
                            setSupplyRows((prev) =>
                              prev.map((r, i) =>
                                i === idx ? { ...r, supplyId: nextSupplyId } : r
                              )
                            );
                          }}
                          className="col-span-7 px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-md"
                        >
                          {inStockSupplies.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.itemName} (In stock: {s.availableQuantity} {s.unit})
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          min={1}
                          value={row.quantity}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setSupplyRows((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, quantity: val } : r))
                            );
                          }}
                          className={`col-span-4 px-2.5 py-2 text-xs font-mono tabular-nums border rounded-md ${
                            overStock
                              ? 'border-red-500 bg-red-50 text-red-900'
                              : 'border-slate-300 bg-white'
                          }`}
                          aria-label="Amount to send"
                        />
                        <button
                          type="button"
                          disabled={supplyRows.length <= 1}
                          onClick={() =>
                            setSupplyRows((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="col-span-1 p-1.5 text-slate-400 hover:text-red-600 disabled:opacity-30 flex justify-center"
                          aria-label="Remove item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      {overStock && inv && (
                        <p className="text-[11px] text-red-700">
                          Not enough in stock. Only {inv.availableQuantity} {inv.unit} left.
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Driver & Packing Notes (Optional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Example: Drop off at the main village school gate and call the shelter volunteer…"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={availableVehicles.length === 0 || inStockSupplies.length === 0}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-md"
            >
              Save & Create Delivery
            </button>
          </div>
        </form>
      </Modal>

      {/* Delivery Details Modal */}
      <Modal
        open={Boolean(detailOrder)}
        onClose={() => setDetailOrderId(null)}
        title={detailOrder ? `Supply Delivery ${detailOrder.id}` : ''}
        subtitle={detailOrder ? `${detailOrder.incidentName} · ${detailOrder.destination}` : ''}
        size="lg"
      >
        {detailOrder && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-4 border-b border-slate-200">
              <div>
                <span className="block text-slate-500">Delivery Status</span>
                <div className="mt-1">
                  <OrderStatusText status={detailOrder.status} />
                </div>
              </div>
              <div>
                <span className="block text-slate-500">Urgency</span>
                <div className="mt-1">
                  <SeverityText severity={detailOrder.priority} />
                </div>
              </div>
              <div>
                <span className="block text-slate-500">Vehicle</span>
                <span className="block mt-1 font-mono font-semibold text-slate-900">
                  {detailOrder.vehicleCode}
                </span>
              </div>
              <div>
                <span className="block text-slate-500">Created On</span>
                <span className="block mt-1 font-mono text-slate-700 tabular-nums">
                  {formatDateTime(detailOrder.createdAt)}
                </span>
              </div>
            </div>

            <div>
              <span className="block font-semibold text-slate-900 mb-1">Progress Timeline</span>
              <div className="bg-slate-50 border border-slate-200 rounded-md px-4 pb-3">
                <DeliveryProgressTimeline order={detailOrder} />
              </div>
            </div>

            <div>
              <span className="block font-semibold text-slate-900 mb-1">Delivery Road</span>
              <p className="text-slate-700">{detailOrder.routeName}</p>
            </div>

            <div>
              <span className="block font-semibold text-slate-900 mb-2">Supplies Packed</span>
              <div className="divide-y divide-slate-200 border border-slate-200 rounded">
                {detailOrder.supplies.map((s) => (
                  <div key={s.supplyId} className="px-3 py-2 flex items-center justify-between">
                    <span className="text-slate-800">{s.itemName}</span>
                    <span className="font-mono font-semibold tabular-nums text-slate-900">
                      {s.quantity} {s.unit}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {detailOrder.notes && (
              <div>
                <span className="block font-semibold text-slate-900 mb-1">Notes</span>
                <p className="text-slate-600 leading-relaxed">{detailOrder.notes}</p>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
