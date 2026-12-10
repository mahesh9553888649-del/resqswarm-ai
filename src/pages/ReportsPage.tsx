import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Boxes,
  ClipboardList,
  Download,
  FileBarChart2,
  Truck,
} from 'lucide-react';
import { useResqSwarm } from '../context/ResqSwarmContext';
import { getStockStatus } from '../data/demoData';
import {
  formatDateTime,
  INCIDENT_STATUS_LABELS,
  IncidentStatusText,
  ORDER_STATUS_LABELS,
  OrderStatusText,
  SeverityText,
  StockStatusText,
  VEHICLE_STATUS_LABELS,
  VehicleStatusText,
} from '../components/ui/CommonUI';

type ReportTab = 'overview' | 'incidents' | 'inventory' | 'fleet' | 'orders';
type DateRangePreset = 'all' | 'today' | '7d' | 'custom';

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadCsvFile(filename: string, headers: string[], rows: (string | number)[][]) {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function ReportsPage() {
  const { state, pushToast } = useResqSwarm();

  const [activeTab, setActiveTab] = useState<ReportTab>('overview');
  const [dateRange, setDateRange] = useState<DateRangePreset>('all');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');

  const matchesDateRange = (iso: string): boolean => {
    if (dateRange === 'all') return true;
    const ts = new Date(iso).getTime();
    if (Number.isNaN(ts)) return true;

    const now = new Date();
    if (dateRange === 'today') {
      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      return ts >= startOfToday;
    }
    if (dateRange === '7d') {
      const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
      return ts >= sevenDaysAgo;
    }
    if (dateRange === 'custom') {
      if (customFrom) {
        const fromTs = new Date(`${customFrom}T00:00:00`).getTime();
        if (ts < fromTs) return false;
      }
      if (customTo) {
        const toTs = new Date(`${customTo}T23:59:59`).getTime();
        if (ts > toTs) return false;
      }
      return true;
    }
    return true;
  };

  // Filtered datasets
  const filteredIncidents = useMemo(
    () =>
      state.incidents.filter((inc) => {
        if (!matchesDateRange(inc.createdAt)) return false;
        if (activeTab === 'incidents' && statusFilter !== 'All' && inc.status !== statusFilter) {
          return false;
        }
        return true;
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.incidents, dateRange, customFrom, customTo, activeTab, statusFilter]
  );

  const filteredInventory = useMemo(
    () =>
      state.inventory.filter((item) => {
        if (!matchesDateRange(item.updatedAt)) return false;
        if (activeTab === 'inventory' && statusFilter !== 'All' && getStockStatus(item) !== statusFilter) {
          return false;
        }
        return true;
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.inventory, dateRange, customFrom, customTo, activeTab, statusFilter]
  );

  const filteredFleet = useMemo(
    () =>
      state.fleet.filter((veh) => {
        if (activeTab === 'fleet' && statusFilter !== 'All' && veh.status !== statusFilter) {
          return false;
        }
        return true;
      }),
    [state.fleet, activeTab, statusFilter]
  );

  const filteredOrders = useMemo(
    () =>
      state.orders.filter((ord) => {
        if (!matchesDateRange(ord.createdAt)) return false;
        if (activeTab === 'orders' && statusFilter !== 'All' && ord.status !== statusFilter) {
          return false;
        }
        return true;
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.orders, dateRange, customFrom, customTo, activeTab, statusFilter]
  );

  const handleTabChange = (tab: ReportTab) => {
    setActiveTab(tab);
    setStatusFilter('All');
  };

  // Summary metrics
  const openEmergencies = filteredIncidents.filter(
    (i) => i.status === 'Active' || i.status === 'Responding'
  ).length;
  const totalAffectedPeople = filteredIncidents.reduce((s, i) => s + i.affectedPeople, 0);
  const totalSupplyUnits = filteredInventory.reduce((s, i) => s + i.availableQuantity, 0);
  const lowStockItems = filteredInventory.filter((i) => getStockStatus(i) !== 'In Stock').length;
  const readyVehicles = filteredFleet.filter((v) => v.status === 'Available').length;
  const totalFleetCapacity = filteredFleet.reduce((s, v) => s + v.capacityKg, 0);
  const completedDeliveries = filteredOrders.filter((o) => o.status === 'Delivered').length;

  const statusOptions = useMemo<{ value: string; label: string }[]>(() => {
    if (activeTab === 'incidents') {
      return [
        { value: 'All', label: 'All Emergency Statuses' },
        { value: 'Active', label: INCIDENT_STATUS_LABELS.Active },
        { value: 'Responding', label: INCIDENT_STATUS_LABELS.Responding },
        { value: 'Contained', label: INCIDENT_STATUS_LABELS.Contained },
        { value: 'Resolved', label: INCIDENT_STATUS_LABELS.Resolved },
      ];
    }
    if (activeTab === 'inventory') {
      return [
        { value: 'All', label: 'All Stock Statuses' },
        { value: 'In Stock', label: 'Available' },
        { value: 'Low Stock', label: 'Running Low' },
        { value: 'Out of Stock', label: 'Out of Stock' },
      ];
    }
    if (activeTab === 'fleet') {
      return [
        { value: 'All', label: 'All Vehicle Statuses' },
        { value: 'Available', label: VEHICLE_STATUS_LABELS.Available },
        { value: 'Assigned', label: VEHICLE_STATUS_LABELS.Assigned },
        { value: 'In Transit', label: VEHICLE_STATUS_LABELS['In Transit'] },
        { value: 'Maintenance', label: VEHICLE_STATUS_LABELS.Maintenance },
      ];
    }
    if (activeTab === 'orders') {
      return [
        { value: 'All', label: 'All Delivery Statuses' },
        { value: 'Pending', label: ORDER_STATUS_LABELS.Pending },
        { value: 'Assigned', label: ORDER_STATUS_LABELS.Assigned },
        { value: 'In Transit', label: ORDER_STATUS_LABELS['In Transit'] },
        { value: 'Delivered', label: ORDER_STATUS_LABELS.Delivered },
      ];
    }
    return [];
  }, [activeTab]);

  const handleDownloadCsv = () => {
    const todayStamp = new Date().toISOString().slice(0, 10);

    if (activeTab === 'incidents') {
      downloadCsvFile(
        `resqswarm-emergencies-${todayStamp}.csv`,
        ['ID', 'Emergency Name', 'Type', 'Urgency', 'Location', 'People Affected', 'Status', 'Reported On'],
        filteredIncidents.map((i) => [
          i.id,
          i.name,
          i.type,
          i.severity,
          i.location,
          i.affectedPeople,
          INCIDENT_STATUS_LABELS[i.status],
          formatDateTime(i.createdAt),
        ])
      );
    } else if (activeTab === 'inventory') {
      downloadCsvFile(
        `resqswarm-supplies-${todayStamp}.csv`,
        ['ID', 'Supply Item', 'Category', 'Available Quantity', 'Unit', 'Safe Minimum', 'Status', 'Warehouse'],
        filteredInventory.map((s) => {
          const st = getStockStatus(s);
          return [
            s.id,
            s.itemName,
            s.category,
            s.availableQuantity,
            s.unit,
            s.reorderLevel,
            st === 'Low Stock' ? 'Running Low' : st === 'In Stock' ? 'Available' : 'Out of Stock',
            s.warehouseLocation,
          ];
        })
      );
    } else if (activeTab === 'fleet') {
      downloadCsvFile(
        `resqswarm-vehicles-${todayStamp}.csv`,
        ['ID', 'Vehicle Code', 'Vehicle Type', 'Driver', 'Load Limit (kg)', 'Status', 'Sample Parking Spot', 'Assigned Delivery'],
        filteredFleet.map((v) => [
          v.id,
          v.vehicleCode,
          v.vehicleType,
          v.driverName,
          v.capacityKg,
          VEHICLE_STATUS_LABELS[v.status],
          v.currentLocation,
          v.assignedOrderId ?? 'None',
        ])
      );
    } else if (activeTab === 'orders') {
      downloadCsvFile(
        `resqswarm-deliveries-${todayStamp}.csv`,
        ['Delivery ID', 'Emergency', 'Destination', 'Supplies Sent', 'Vehicle', 'Route', 'Urgency', 'Status', 'Created On'],
        filteredOrders.map((o) => [
          o.id,
          o.incidentName,
          o.destination,
          o.supplies.map((s) => `${s.quantity} ${s.unit} ${s.itemName}`).join('; '),
          o.vehicleCode,
          o.routeName,
          o.priority,
          ORDER_STATUS_LABELS[o.status],
          formatDateTime(o.createdAt),
        ])
      );
    } else {
      downloadCsvFile(
        `resqswarm-summary-report-${todayStamp}.csv`,
        ['System', 'Section', 'Metric', 'Value'],
        [
          ['RESQSWARM — Emergency Response & Relief Management System', 'Data Type', 'Source', 'DEMO DATA (Sample Rajampet Records)'],
          ['RESQSWARM — Emergency Response & Relief Management System', 'Emergencies', 'Total Emergencies', filteredIncidents.length],
          ['RESQSWARM — Emergency Response & Relief Management System', 'Emergencies', 'Open Emergencies', openEmergencies],
          ['RESQSWARM — Emergency Response & Relief Management System', 'Emergencies', 'Total People Affected', totalAffectedPeople],
          ['RESQSWARM — Emergency Response & Relief Management System', 'Available Supplies', 'Supply Item Types', filteredInventory.length],
          ['RESQSWARM — Emergency Response & Relief Management System', 'Available Supplies', 'Total Units Available', totalSupplyUnits],
          ['RESQSWARM — Emergency Response & Relief Management System', 'Available Supplies', 'Items Running Low or Out', lowStockItems],
          ['RESQSWARM — Emergency Response & Relief Management System', 'Vehicles', 'Total Vehicles', filteredFleet.length],
          ['RESQSWARM — Emergency Response & Relief Management System', 'Vehicles', 'Vehicles Ready', readyVehicles],
          ['RESQSWARM — Emergency Response & Relief Management System', 'Vehicles', 'Total Load Capacity (kg)', totalFleetCapacity],
          ['RESQSWARM — Emergency Response & Relief Management System', 'Supply Deliveries', 'Total Deliveries', filteredOrders.length],
          ['RESQSWARM — Emergency Response & Relief Management System', 'Supply Deliveries', 'Delivered Successfully', completedDeliveries],
          ['RESQSWARM — Emergency Response & Relief Management System', 'Supply Deliveries', 'In Progress / Waiting', filteredOrders.length - completedDeliveries],
        ]
      );
    }

    pushToast({
      type: 'success',
      title: 'CSV report downloaded',
      description: 'Your simple spreadsheet report has been saved to your computer.',
    });
  };

  return (
    <div className="space-y-6">
      {/* Report Identity Header */}
      <div className="bg-white border border-slate-200 rounded-md px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            RESQSWARM — Operations &amp; Relief Report
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Emergency Response &amp; Relief Management System · Filter records and export CSV reports
          </p>
        </div>
        <span className="text-xs font-mono text-slate-500 tabular-nums">
          DEMO DATA · {state.settings.commandDesk}
        </span>
      </div>

      {/* Top Filters & Export Bar */}
      <div className="bg-white border border-slate-200 rounded-md p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Section Tabs */}
          <div className="inline-flex flex-wrap items-center p-1 bg-slate-100 rounded-md gap-1">
            {(
              [
                { id: 'overview', label: 'Summary' },
                { id: 'incidents', label: 'Emergencies' },
                { id: 'inventory', label: 'Available Supplies' },
                { id: 'fleet', label: 'Vehicles' },
                { id: 'orders', label: 'Supply Deliveries' },
              ] as { id: ReportTab; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabChange(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Download CSV Report
          </button>
        </div>

        {/* Date & Status Filters */}
        <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-slate-100 text-xs">
          <div className="flex items-center gap-2">
            <label htmlFor="report-date-range" className="text-slate-600 font-medium">
              Date Range:
            </label>
            <select
              id="report-date-range"
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value as DateRangePreset)}
              className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-md text-slate-800"
            >
              <option value="all">All Time</option>
              <option value="today">Today</option>
              <option value="7d">Last 7 Days</option>
              <option value="custom">Custom Dates</option>
            </select>
          </div>

          {dateRange === 'custom' && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                aria-label="Start date"
                className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-md text-slate-800 font-mono"
              />
              <span className="text-slate-400">to</span>
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                aria-label="End date"
                className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-md text-slate-800 font-mono"
              />
            </div>
          )}

          {statusOptions.length > 0 && (
            <div className="flex items-center gap-2">
              <label htmlFor="report-status-filter" className="text-slate-600 font-medium">
                Status:
              </label>
              <select
                id="report-status-filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-md text-slate-800"
              >
                {statusOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* 4 Summary Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-md p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Emergencies</span>
            <AlertTriangle className="w-4 h-4 text-red-600" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono text-slate-900 tabular-nums">
            {filteredIncidents.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {openEmergencies} open · {totalAffectedPeople.toLocaleString()} people affected
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-md p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Available Supplies</span>
            <Boxes className="w-4 h-4 text-slate-600" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono text-slate-900 tabular-nums">
            {totalSupplyUnits.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {filteredInventory.length} item types · {lowStockItems} running low or out
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-md p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Vehicles</span>
            <Truck className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono text-slate-900 tabular-nums">
            {readyVehicles}{' '}
            <span className="text-sm font-normal text-slate-400">/ {filteredFleet.length}</span>
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Ready now · {totalFleetCapacity.toLocaleString()} kg total capacity
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-md p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Supply Deliveries</span>
            <ClipboardList className="w-4 h-4 text-orange-600" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono text-slate-900 tabular-nums">
            {filteredOrders.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {completedDeliveries} delivered successfully ·{' '}
            {filteredOrders.length - completedDeliveries} active
          </p>
        </div>
      </div>

      {/* Report Body */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="bg-white border border-slate-200 rounded-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center gap-2">
              <FileBarChart2 className="w-4 h-4 text-slate-600" />
              <h3 className="text-sm font-semibold text-slate-900">Emergencies by Type</h3>
            </div>
            <div className="p-5 space-y-3 text-xs">
              {(['Flood', 'Cyclone', 'Earthquake', 'Fire', 'Other'] as const).map((type) => {
                const count = filteredIncidents.filter((i) => i.type === type).length;
                const people = filteredIncidents
                  .filter((i) => i.type === type)
                  .reduce((s, i) => s + i.affectedPeople, 0);
                const pct =
                  filteredIncidents.length > 0
                    ? Math.round((count / filteredIncidents.length) * 100)
                    : 0;
                return (
                  <div key={type} className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-slate-800">{type}</span>
                      <span className="font-mono tabular-nums text-slate-600">
                        <strong className="text-slate-900">{count}</strong> ({people.toLocaleString()} people)
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-sm overflow-hidden">
                      <div
                        className="h-full bg-slate-800 rounded-sm"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center gap-2">
              <Boxes className="w-4 h-4 text-slate-600" />
              <h3 className="text-sm font-semibold text-slate-900">Stock by Warehouse</h3>
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              {Array.from(new Set(state.inventory.map((i) => i.warehouseLocation))).map((wh) => {
                const items = filteredInventory.filter((i) => i.warehouseLocation === wh);
                const units = items.reduce((s, i) => s + i.availableQuantity, 0);
                const low = items.filter((i) => getStockStatus(i) !== 'In Stock').length;
                return (
                  <div key={wh} className="px-5 py-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900">{wh}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {items.length} item types ·{' '}
                        <span className={low > 0 ? 'text-orange-700 font-semibold' : 'text-emerald-700'}>
                          {low} running low
                        </span>
                      </p>
                    </div>
                    <span className="font-mono font-bold text-slate-900 tabular-nums shrink-0">
                      {units.toLocaleString()} units
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {activeTab === 'incidents' && (
        <section className="bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50">
            <h3 className="text-sm font-semibold text-slate-900">
              Emergencies Report ({filteredIncidents.length})
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                  <th className="py-2.5 px-4">ID & Name</th>
                  <th className="py-2.5 px-4">Type</th>
                  <th className="py-2.5 px-4">Urgency</th>
                  <th className="py-2.5 px-4">Location</th>
                  <th className="py-2.5 px-4 text-right">People</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Reported</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredIncidents.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-500">
                      No emergencies match your current date or status filter.
                    </td>
                  </tr>
                ) : (
                  filteredIncidents.map((inc) => (
                    <tr key={inc.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <span className="font-mono font-semibold text-slate-900">{inc.id}</span> ·{' '}
                        <span className="text-slate-800">{inc.name}</span>
                      </td>
                      <td className="py-3 px-4 text-slate-700">{inc.type}</td>
                      <td className="py-3 px-4">
                        <SeverityText severity={inc.severity} />
                      </td>
                      <td className="py-3 px-4 text-slate-700">{inc.location}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                        {inc.affectedPeople.toLocaleString()}
                      </td>
                      <td className="py-3 px-4">
                        <IncidentStatusText status={inc.status} />
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-500 tabular-nums whitespace-nowrap">
                        {formatDateTime(inc.createdAt)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === 'inventory' && (
        <section className="bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50">
            <h3 className="text-sm font-semibold text-slate-900">
              Available Supplies Report ({filteredInventory.length})
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                  <th className="py-2.5 px-4">Supply Item</th>
                  <th className="py-2.5 px-4">Category</th>
                  <th className="py-2.5 px-4 text-right">Available</th>
                  <th className="py-2.5 px-4 text-right">Safe Minimum</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">Warehouse</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredInventory.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      No supply items match your current filter.
                    </td>
                  </tr>
                ) : (
                  filteredInventory.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-medium text-slate-900">{item.itemName}</td>
                      <td className="py-3 px-4 text-slate-700">{item.category}</td>
                      <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-slate-900">
                        {item.availableQuantity.toLocaleString()} {item.unit}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                        {item.reorderLevel.toLocaleString()} {item.unit}
                      </td>
                      <td className="py-3 px-4">
                        <StockStatusText status={getStockStatus(item)} />
                      </td>
                      <td className="py-3 px-4 text-slate-700">{item.warehouseLocation}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === 'fleet' && (
        <section className="bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50">
            <h3 className="text-sm font-semibold text-slate-900">
              Vehicles Report ({filteredFleet.length})
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                  <th className="py-2.5 px-4">Vehicle</th>
                  <th className="py-2.5 px-4">Driver</th>
                  <th className="py-2.5 px-4 text-right">Load Limit</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">Sample Parking Spot</th>
                  <th className="py-2.5 px-4">Delivery</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredFleet.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      No vehicles match your current status filter.
                    </td>
                  </tr>
                ) : (
                  filteredFleet.map((v) => (
                    <tr key={v.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <span className="font-mono font-semibold text-slate-900">
                          {v.vehicleCode}
                        </span>{' '}
                        · <span className="text-slate-700">{v.vehicleType}</span>
                      </td>
                      <td className="py-3 px-4 text-slate-700">{v.driverName}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                        {v.capacityKg.toLocaleString()} kg
                      </td>
                      <td className="py-3 px-4">
                        <VehicleStatusText status={v.status} />
                      </td>
                      <td className="py-3 px-4 text-slate-600">{v.currentLocation}</td>
                      <td className="py-3 px-4 font-mono text-slate-700">
                        {v.assignedOrderId ?? '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === 'orders' && (
        <section className="bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50">
            <h3 className="text-sm font-semibold text-slate-900">
              Supply Deliveries Report ({filteredOrders.length})
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                  <th className="py-2.5 px-4">Delivery</th>
                  <th className="py-2.5 px-4">Emergency & Destination</th>
                  <th className="py-2.5 px-4">Vehicle</th>
                  <th className="py-2.5 px-4">Urgency</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      No supply deliveries match your current date or status filter.
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((o) => (
                    <tr key={o.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono font-semibold text-slate-900">{o.id}</td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-900">{o.incidentName}</p>
                        <p className="text-[11px] text-slate-500">{o.destination}</p>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-700">{o.vehicleCode}</td>
                      <td className="py-3 px-4">
                        <SeverityText severity={o.priority} />
                      </td>
                      <td className="py-3 px-4">
                        <OrderStatusText status={o.status} />
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-500 tabular-nums whitespace-nowrap">
                        {formatDateTime(o.createdAt)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
