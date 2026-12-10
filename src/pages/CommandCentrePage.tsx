import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Ban,
  Boxes,
  CheckCircle2,
  ClipboardList,
  FileBarChart2,
  Map as MapIcon,
  Play,
  ShieldAlert,
  Truck,
  Users,
} from 'lucide-react';
import { useResqSwarm } from '../context/ResqSwarmContext';
import { getStockStatus } from '../data/demoData';
import type { OrderDeliveryStatus, SeverityLevel } from '../types/resqswarm';
import {
  AgentStatusText,
  formatTime,
  getAgentLabel,
  IncidentStatusText,
  ORDER_STATUS_LABELS,
  OrderStatusText,
  SeverityText,
  VehicleStatusText,
} from '../components/ui/CommonUI';

function DonutChart({
  segments,
  centerValue,
  centerLabel,
  ariaLabel,
}: {
  segments: { label: string; value: number; color: string }[];
  centerValue: string;
  centerLabel: string;
  ariaLabel: string;
}) {
  const total = segments.reduce((sum, s) => sum + s.value, 0);
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <svg viewBox="0 0 108 108" className="w-28 h-28 shrink-0" role="img" aria-label={ariaLabel}>
      <circle
        cx="54"
        cy="54"
        r={radius}
        fill="none"
        stroke="#F1F5F9"
        strokeWidth="12"
      />
      {total > 0 &&
        segments.map((seg) => {
          if (seg.value <= 0) return null;
          const dash = (seg.value / total) * circumference;
          const currentOffset = offset;
          offset += dash;
          return (
            <circle
              key={seg.label}
              cx="54"
              cy="54"
              r={radius}
              fill="none"
              stroke={seg.color}
              strokeWidth="12"
              strokeDasharray={`${dash} ${circumference - dash}`}
              strokeDashoffset={-currentOffset}
              transform="rotate(-90 54 54)"
            >
              <title>{`${seg.label}: ${seg.value}`}</title>
            </circle>
          );
        })}
      <text
        x="54"
        y="52"
        textAnchor="middle"
        fontSize="17"
        fontWeight="700"
        fill="#0F172A"
        className="font-mono"
      >
        {centerValue}
      </text>
      <text x="54" y="66" textAnchor="middle" fontSize="9.5" fill="#64748B" fontWeight="500">
        {centerLabel}
      </text>
    </svg>
  );
}

export function CommandCentrePage() {
  const { state, setActivePage, openSimulationModal } = useResqSwarm();

  const severityRank: Record<SeverityLevel, number> = {
    Critical: 0,
    High: 1,
    Medium: 2,
    Low: 3,
  };

  const activeEmergencies = [...state.incidents]
    .filter((i) => i.status === 'Active' || i.status === 'Responding')
    .sort((a, b) => severityRank[a.severity] - severityRank[b.severity]);

  const criticalOpen = activeEmergencies.filter((i) => i.severity === 'Critical');
  const totalAffected = activeEmergencies.reduce((sum, i) => sum + i.affectedPeople, 0);

  const totalSupplyUnits = state.inventory.reduce((sum, item) => sum + item.availableQuantity, 0);
  const lowOrOutItems = state.inventory.filter((item) => {
    const st = getStockStatus(item);
    return st === 'Low Stock' || st === 'Out of Stock';
  });

  const readyVehiclesList = state.fleet.filter((v) => v.status === 'Available');
  const inTransitVehicles = state.fleet.filter((v) => v.status === 'In Transit').length;
  const assignedVehicles = state.fleet.filter((v) => v.status === 'Assigned').length;

  const blockedRoutes = state.routes.filter((r) => r.hazardStatus === 'Blocked');

  const waitingDeliveries = state.orders.filter(
    (o) => o.status === 'Pending' || o.status === 'Assigned'
  ).length;
  const onTheWayDeliveries = state.orders.filter((o) => o.status === 'In Transit').length;
  const deliveredCount = state.orders.filter((o) => o.status === 'Delivered').length;

  // Emergency Levels chart data
  const severityLevels: SeverityLevel[] = ['Critical', 'High', 'Medium', 'Low'];
  const severityCounts = severityLevels.map((level) => ({
    level,
    count: state.incidents.filter((i) => i.severity === level).length,
    activeCount: activeEmergencies.filter((i) => i.severity === level).length,
  }));
  const maxSeverityCount = Math.max(1, ...severityCounts.map((s) => s.count));

  const severityColors: Record<SeverityLevel, { bar: string; hex: string }> = {
    Critical: { bar: 'bg-red-600', hex: '#DC2626' },
    High: { bar: 'bg-orange-500', hex: '#F97316' },
    Medium: { bar: 'bg-amber-400', hex: '#FBBF24' },
    Low: { bar: 'bg-slate-400', hex: '#94A3B8' },
  };

  // Delivery Progress chart data
  const orderStages: { status: OrderDeliveryStatus; bar: string; hex: string }[] = [
    { status: 'Pending', bar: 'bg-slate-400', hex: '#94A3B8' },
    { status: 'Assigned', bar: 'bg-slate-800', hex: '#1E293B' },
    { status: 'In Transit', bar: 'bg-orange-500', hex: '#EA580C' },
    { status: 'Delivered', bar: 'bg-emerald-600', hex: '#16A34A' },
  ];
  const deliveryCounts = orderStages.map((stage) => ({
    ...stage,
    label: ORDER_STATUS_LABELS[stage.status],
    count: state.orders.filter((o) => o.status === stage.status).length,
  }));
  const totalOrders = state.orders.length;
  const maxOrderCount = Math.max(1, ...deliveryCounts.map((d) => d.count));
  const deliveryCompletionPct =
    totalOrders > 0 ? Math.round((deliveredCount / totalOrders) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Simple First-Time-Friendly Top Action Bar */}
      <div className="bg-white border border-slate-200 rounded-md px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-slate-900">
            RESQSWARM — Emergency Response &amp; Relief Management System
          </h2>
          <p className="text-xs text-slate-600 max-w-2xl leading-relaxed">
            Check what needs help right now, open the full interactive control room map, or click{' '}
            <strong className="text-slate-900">Test Emergency Response</strong> to watch a complete
            6-step emergency delivery demo from start to finish.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActivePage('routes')}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap"
          >
            <MapIcon className="w-3.5 h-3.5" />
            Open Control Map
          </button>
          <button
            type="button"
            onClick={() => setActivePage('reports')}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap"
          >
            <FileBarChart2 className="w-3.5 h-3.5" />
            Open Reports
          </button>
          <button
            type="button"
            onClick={() => openSimulationModal(null)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-orange-600 hover:bg-orange-700 rounded-md transition-colors whitespace-nowrap"
          >
            <Play className="w-4 h-4" />
            Test Emergency Response
          </button>
        </div>
      </div>

      {/* 4-Column Quick Overview Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => setActivePage('incidents')}
          className="text-left bg-white border border-slate-200 rounded-md p-5 hover:border-slate-300 transition-colors"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Current Emergencies</span>
            <AlertTriangle className="w-4 h-4 text-red-600" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono text-slate-900 tabular-nums">
            {activeEmergencies.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            <span className={criticalOpen.length > 0 ? 'text-red-700 font-semibold' : 'text-slate-600'}>
              {criticalOpen.length} Critical
            </span>{' '}
            · {totalAffected.toLocaleString()} people affected
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActivePage('inventory')}
          className="text-left bg-white border border-slate-200 rounded-md p-5 hover:border-slate-300 transition-colors"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Supplies Available</span>
            <Boxes className="w-4 h-4 text-slate-600" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono text-slate-900 tabular-nums">
            {totalSupplyUnits.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {state.inventory.length} item types ·{' '}
            <span className={lowOrOutItems.length > 0 ? 'text-orange-700 font-semibold' : 'text-emerald-700'}>
              {lowOrOutItems.length} running low
            </span>
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActivePage('fleet')}
          className="text-left bg-white border border-slate-200 rounded-md p-5 hover:border-slate-300 transition-colors"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Vehicles Ready</span>
            <Truck className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono text-slate-900 tabular-nums">
            {readyVehiclesList.length}{' '}
            <span className="text-sm font-normal text-slate-400">/ {state.fleet.length}</span>
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {inTransitVehicles} on the way · {assignedVehicles} assigned
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActivePage('orders')}
          className="text-left bg-white border border-slate-200 rounded-md p-5 hover:border-slate-300 transition-colors"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Deliveries Waiting</span>
            <ClipboardList className="w-4 h-4 text-orange-600" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono text-slate-900 tabular-nums">
            {waitingDeliveries}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {onTheWayDeliveries} on the way · {deliveredCount} delivered
          </p>
        </button>
      </div>

      {/* Clear Actionable Section: What Needs Help Now? */}
      <section
        aria-label="What Needs Help Now"
        className="bg-white border border-slate-200 rounded-md overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">What Needs Help Now?</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              A quick look at urgent emergencies, low stock, blocked sample roads, and vehicles ready to deliver
            </p>
          </div>
          <span className="text-[11px] text-slate-500 font-medium">Demo Data Summary</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200">
          {/* Left Column: Emergencies Needing Attention + Roads That Are Blocked */}
          <div className="divide-y divide-slate-200">
            {/* 1. Emergencies needing attention */}
            <div className="p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-red-600 shrink-0" />
                  <h3 className="text-xs font-semibold text-slate-900">
                    Emergencies Needing Attention ({activeEmergencies.length})
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActivePage('incidents')}
                  className="text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 whitespace-nowrap"
                >
                  Open All
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {activeEmergencies.length === 0 ? (
                <p className="text-xs text-emerald-700 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  No open emergencies right now.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 text-xs">
                  {activeEmergencies.slice(0, 3).map((inc) => (
                    <li key={inc.id} className="py-2 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900 truncate">{inc.name}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {inc.location} ·{' '}
                          <span className="font-mono tabular-nums">
                            {inc.affectedPeople.toLocaleString()}
                          </span>{' '}
                          people
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <SeverityText severity={inc.severity} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* 3. Roads that are blocked */}
            <div className="p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Ban className="w-4 h-4 text-red-600 shrink-0" />
                  <h3 className="text-xs font-semibold text-slate-900">
                    Roads That Are Blocked ({blockedRoutes.length})
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActivePage('routes')}
                  className="text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 whitespace-nowrap"
                >
                  Open Map
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {blockedRoutes.length === 0 ? (
                <p className="text-xs text-emerald-700 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  No sample roads are marked blocked right now.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 text-xs">
                  {blockedRoutes.map((route) => (
                    <li key={route.id} className="py-2 first:pt-0 last:pb-0 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-medium text-slate-900 flex items-center gap-1.5">
                          <MapIcon className="w-3.5 h-3.5 text-red-600 shrink-0" />
                          <span>{route.name}</span>
                        </p>
                        <span className="text-[11px] font-semibold text-red-700 whitespace-nowrap">
                          Blocked (Demo)
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 leading-snug">{route.hazardNotes}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Right Column: Supplies Running Low + Vehicles Ready to Deliver */}
          <div className="divide-y divide-slate-200">
            {/* 2. Supplies running low */}
            <div className="p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-orange-600 shrink-0" />
                  <h3 className="text-xs font-semibold text-slate-900">
                    Supplies Running Low ({lowOrOutItems.length})
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActivePage('inventory')}
                  className="text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 whitespace-nowrap"
                >
                  Check Supplies
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {lowOrOutItems.length === 0 ? (
                <p className="text-xs text-emerald-700 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  All warehouse supplies have plenty of stock right now.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 text-xs">
                  {lowOrOutItems.slice(0, 3).map((item) => {
                    const status = getStockStatus(item);
                    return (
                      <li key={item.id} className="py-2 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900 truncate">{item.itemName}</p>
                          <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                            {item.warehouseLocation}
                          </p>
                        </div>
                        <div className="text-right shrink-0 font-mono tabular-nums">
                          <span
                            className={`font-semibold block ${
                              status === 'Out of Stock' ? 'text-red-700' : 'text-orange-700'
                            }`}
                          >
                            {item.availableQuantity} {item.unit} left
                          </span>
                          <span className="text-[11px] text-slate-400">
                            Safe min: {item.reorderLevel}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* 4. Vehicles ready to deliver */}
            <div className="p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Truck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <h3 className="text-xs font-semibold text-slate-900">
                    Vehicles Ready to Deliver ({readyVehiclesList.length})
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActivePage('fleet')}
                  className="text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 whitespace-nowrap"
                >
                  See Vehicles
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {readyVehiclesList.length === 0 ? (
                <p className="text-xs text-red-700 flex items-center gap-1.5 font-medium">
                  <Ban className="w-4 h-4 shrink-0" />
                  No vehicles are free right now. Mark a delivery complete or add a vehicle.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 text-xs">
                  {readyVehiclesList.slice(0, 3).map((v) => (
                    <li key={v.id} className="py-2 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900 truncate">
                          <span className="font-mono font-semibold">{v.vehicleCode}</span> ·{' '}
                          {v.vehicleType}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                          Driver: {v.driverName} · {v.currentLocation}
                        </p>
                      </div>
                      <span className="font-mono text-[11px] font-semibold text-emerald-700 tabular-nums shrink-0">
                        {v.capacityKg.toLocaleString()} kg
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Charts Row: Emergency Levels & Delivery Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Emergency Levels Chart */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-md flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Emergency Levels</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                How urgent all {state.incidents.length} recorded emergencies are right now
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePage('incidents')}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 whitespace-nowrap"
            >
              See All
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="p-5 flex flex-col sm:flex-row items-center gap-6 flex-1">
            <DonutChart
              segments={severityCounts.map((s) => ({
                label: s.level,
                value: s.count,
                color: severityColors[s.level].hex,
              }))}
              centerValue={String(activeEmergencies.length)}
              centerLabel="Open Now"
              ariaLabel="Emergency levels breakdown chart"
            />

            <div className="flex-1 w-full space-y-3">
              {severityCounts.map((row) => {
                const widthPct = Math.round((row.count / maxSeverityCount) * 100);
                return (
                  <div key={row.level} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <SeverityText severity={row.level} />
                      <span className="font-mono tabular-nums text-slate-700">
                        <strong className="text-slate-900">{row.count}</strong> total ·{' '}
                        <span className="text-slate-500">{row.activeCount} open</span>
                      </span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 rounded-sm overflow-hidden">
                      <div
                        className={`${severityColors[row.level].bar} h-full rounded-sm transition-all`}
                        style={{ width: `${row.count > 0 ? Math.max(8, widthPct) : 0}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Delivery Progress Chart */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-md flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Delivery Progress</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Current stage of all {totalOrders} supply {totalOrders === 1 ? 'delivery' : 'deliveries'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePage('orders')}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 whitespace-nowrap"
            >
              Track Deliveries
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="p-5 flex flex-col sm:flex-row items-center gap-6 flex-1">
            <DonutChart
              segments={deliveryCounts.map((d) => ({
                label: d.label,
                value: d.count,
                color: d.hex,
              }))}
              centerValue={`${deliveryCompletionPct}%`}
              centerLabel="Delivered"
              ariaLabel="Delivery progress breakdown chart"
            />

            <div className="flex-1 w-full space-y-3">
              {deliveryCounts.map((row) => {
                const widthPct = Math.round((row.count / maxOrderCount) * 100);
                return (
                  <div key={row.status} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">{row.label}</span>
                      <span className="font-mono tabular-nums text-slate-700">
                        <strong className="text-slate-900">{row.count}</strong>{' '}
                        {row.count === 1 ? 'delivery' : 'deliveries'}
                      </span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 rounded-sm overflow-hidden">
                      <div
                        className={`${row.bar} h-full rounded-sm transition-all`}
                        style={{ width: `${row.count > 0 ? Math.max(8, widthPct) : 0}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {/* Recent Emergencies & Vehicle Status */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Recent Emergencies</h2>
              <p className="text-xs text-slate-500 mt-0.5">Click any row to open Manage Emergencies</p>
            </div>
            <button
              type="button"
              onClick={() => setActivePage('incidents')}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 whitespace-nowrap"
            >
              View All
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                  <th className="py-2.5 px-4">Emergency</th>
                  <th className="py-2.5 px-4">Type</th>
                  <th className="py-2.5 px-4">Urgency</th>
                  <th className="py-2.5 px-4 text-right">People</th>
                  <th className="py-2.5 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {state.incidents.slice(0, 5).map((inc) => (
                  <tr
                    key={inc.id}
                    onClick={() => setActivePage('incidents')}
                    className="hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900">{inc.name}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        <span className="font-mono">{inc.id}</span> · {inc.location}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-slate-700 whitespace-nowrap">{inc.type}</td>
                    <td className="py-3 px-4">
                      <SeverityText severity={inc.severity} />
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800">
                      {inc.affectedPeople.toLocaleString()}
                    </td>
                    <td className="py-3 px-4">
                      <IncidentStatusText status={inc.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-md flex flex-col overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Vehicle Status</h2>
              <p className="text-xs text-slate-500 mt-0.5">Sample parking locations (not live GPS)</p>
            </div>
            <button
              type="button"
              onClick={() => setActivePage('fleet')}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 whitespace-nowrap"
            >
              Manage Vehicles
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-slate-100 flex-1">
            {state.fleet.slice(0, 5).map((v) => (
              <div key={v.id} className="px-5 py-3 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-slate-900">{v.vehicleCode}</span>
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-600 truncate">{v.vehicleType}</span>
                  </div>
                  <p className="text-[11px] text-slate-500 truncate mt-0.5">
                    Driver: {v.driverName} · Holds {v.capacityKg.toLocaleString()} kg
                  </p>
                </div>
                <VehicleStatusText status={v.status} />
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Recent Supply Deliveries & AI Team Summary */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Recent Supply Deliveries</h2>
              <p className="text-xs text-slate-500 mt-0.5">Click any row to see its full timeline</p>
            </div>
            <button
              type="button"
              onClick={() => setActivePage('orders')}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 whitespace-nowrap"
            >
              See Deliveries
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                  <th className="py-2.5 px-4">Delivery</th>
                  <th className="py-2.5 px-4">Vehicle</th>
                  <th className="py-2.5 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {state.orders.slice(0, 5).map((order) => (
                  <tr
                    key={order.id}
                    onClick={() => setActivePage('orders')}
                    className="hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4">
                      <p className="font-mono font-semibold text-slate-900">{order.id}</p>
                      <p className="text-[11px] text-slate-500 truncate max-w-[170px] mt-0.5">
                        {order.incidentName}
                      </p>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700 whitespace-nowrap">
                      {order.vehicleCode}
                    </td>
                    <td className="py-3 px-4">
                      <OrderStatusText status={order.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">AI Team Summary</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Five specialised helpers checking emergencies, supplies, roads, and vehicles together
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setActivePage('ai-team')}
                className="text-xs font-medium text-orange-700 hover:text-orange-800 inline-flex items-center gap-1 whitespace-nowrap"
              >
                <Users className="w-3.5 h-3.5" />
                Open AI Team
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setActivePage('activity-log')}
                className="text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 whitespace-nowrap"
              >
                Recent Activities
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {state.agents.map((agent) => (
              <div
                key={agent.role}
                className="px-5 py-3 flex flex-col sm:flex-row sm:items-start justify-between gap-2 text-xs hover:bg-slate-50/70"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {agent.status === 'Completed' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    ) : agent.status === 'Warning' ? (
                      <AlertTriangle className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                    ) : null}
                    <span className="font-semibold text-slate-900">{getAgentLabel(agent.role)}</span>
                    <span className="text-slate-300">·</span>
                    <AgentStatusText status={agent.status} />
                  </div>
                  <p className="text-slate-600 mt-0.5 leading-snug">{agent.result}</p>
                </div>
                <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                  {formatTime(agent.timestamp)}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
