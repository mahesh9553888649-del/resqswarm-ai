import React, { useMemo, useState } from 'react';
import { Info, Pencil, Plus, Search, Trash2, Truck } from 'lucide-react';
import { useResqSwarm } from '../context/ResqSwarmContext';
import type { FleetVehicle, VehicleStatus } from '../types/resqswarm';
import {
  ConfirmDialog,
  EmptyState,
  Modal,
  VEHICLE_STATUS_LABELS,
  VehicleStatusText,
} from '../components/ui/CommonUI';

const VEHICLE_STATUSES: VehicleStatus[] = ['Available', 'Assigned', 'In Transit', 'Maintenance'];
const VEHICLE_TYPES = [
  'Large Supply Truck',
  '4x4 Flood Rescue Truck',
  'Cooling Medical Van',
  'Drinking Water Tanker',
  'Fast Utility Pickup',
  'Medium Delivery Van',
];

export function FleetPage() {
  const {
    state,
    addVehicle,
    updateVehicle,
    updateVehicleStatus,
    deleteVehicle,
    setActivePage,
    pushToast,
  } = useResqSwarm();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<FleetVehicle | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FleetVehicle | null>(null);

  // Form fields
  const [vehicleCode, setVehicleCode] = useState('');
  const [vehicleType, setVehicleType] = useState(VEHICLE_TYPES[0]);
  const [driverName, setDriverName] = useState('');
  const [currentLocation, setCurrentLocation] = useState('');
  const [capacityKg, setCapacityKg] = useState('3500');
  const [status, setStatus] = useState<VehicleStatus>('Available');
  const [formError, setFormError] = useState<string | null>(null);

  const filteredVehicles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.fleet.filter((v) => {
      if (statusFilter !== 'All' && v.status !== statusFilter) return false;
      if (
        q &&
        !v.vehicleCode.toLowerCase().includes(q) &&
        !v.driverName.toLowerCase().includes(q) &&
        !v.vehicleType.toLowerCase().includes(q) &&
        !v.currentLocation.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [state.fleet, search, statusFilter]);

  const totalAvailableCapacity = state.fleet
    .filter((v) => v.status === 'Available')
    .reduce((sum, v) => sum + v.capacityKg, 0);

  const openCreateModal = () => {
    setEditingVehicle(null);
    const maxSuffix = state.fleet.reduce((max, v) => {
      const match = v.vehicleCode.match(/(\d+)$/);
      const num = match ? Number(match[1]) : 100;
      return Number.isFinite(num) ? Math.max(max, num) : max;
    }, 100);
    setVehicleCode(`AP-39-RS-${maxSuffix + 1}`);
    setVehicleType(VEHICLE_TYPES[0]);
    setDriverName('');
    setCurrentLocation('Rajampet Main Depot (Sample)');
    setCapacityKg('3500');
    setStatus('Available');
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (v: FleetVehicle) => {
    setEditingVehicle(v);
    setVehicleCode(v.vehicleCode);
    setVehicleType(v.vehicleType);
    setDriverName(v.driverName);
    setCurrentLocation(v.currentLocation);
    setCapacityKg(String(v.capacityKg));
    setStatus(v.status);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!vehicleCode.trim()) {
      setFormError('Please enter a vehicle number (ID).');
      return;
    }
    if (!driverName.trim()) {
      setFormError('Please enter the driver name.');
      return;
    }
    if (!currentLocation.trim()) {
      setFormError('Please enter a sample parking location.');
      return;
    }
    const cap = Number(capacityKg);
    if (!Number.isFinite(cap) || cap <= 0) {
      setFormError('Load limit must be greater than 0 kg.');
      return;
    }

    if (editingVehicle) {
      updateVehicle(editingVehicle.id, {
        vehicleCode: vehicleCode.trim(),
        vehicleType,
        driverName: driverName.trim(),
        currentLocation: currentLocation.trim(),
        capacityKg: Math.round(cap),
        status,
        assignedOrderId:
          status === 'Available' || status === 'Maintenance'
            ? null
            : editingVehicle.assignedOrderId,
      });
      pushToast({
        type: 'success',
        title: `Vehicle ${vehicleCode.trim()} saved`,
      });
    } else {
      const created = addVehicle({
        vehicleCode: vehicleCode.trim(),
        vehicleType,
        driverName: driverName.trim(),
        currentLocation: currentLocation.trim(),
        capacityKg: Math.round(cap),
        status,
      });
      pushToast({
        type: 'success',
        title: `Vehicle ${created.vehicleCode} added`,
        description: `${created.vehicleType} (holds ${created.capacityKg.toLocaleString()} kg) is now on your list.`,
      });
    }

    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Sample Location Note + Total Capacity */}
      <div className="bg-white border border-slate-200 rounded-md px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-start gap-2.5 text-slate-600">
          <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
          <span>
            <strong className="text-slate-900">Sample Locations Only:</strong> The vehicle locations
            below are examples for testing, not live GPS tracking.
          </span>
        </div>
        <div className="font-mono tabular-nums text-slate-700 whitespace-nowrap shrink-0">
          Ready Load Space:{' '}
          <strong className="text-slate-900">{totalAvailableCapacity.toLocaleString()} kg</strong>
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search vehicle number, driver, or place…"
              className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
            />
          </div>

          <div className="inline-flex items-center p-1 bg-slate-100 rounded-md gap-1">
            <button
              type="button"
              onClick={() => setStatusFilter('All')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                statusFilter === 'All'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All
            </button>
            {VEHICLE_STATUSES.map((st) => (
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
                {VEHICLE_STATUS_LABELS[st]}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add Vehicle
        </button>
      </div>

      {/* Vehicles Table */}
      <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
        {filteredVehicles.length === 0 ? (
          <EmptyState
            icon={Truck}
            title="No vehicles found"
            description="Try a different filter, or click below to add a vehicle."
            actionLabel="Add Vehicle"
            onAction={openCreateModal}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                  <th className="py-2.5 px-4">Vehicle ID & Type</th>
                  <th className="py-2.5 px-4">Driver</th>
                  <th className="py-2.5 px-4">Sample Location</th>
                  <th className="py-2.5 px-4 text-right">Load Limit</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">Current Delivery</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredVehicles.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 align-top">
                      <p className="font-mono font-semibold text-slate-900">{v.vehicleCode}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">{v.vehicleType}</p>
                    </td>
                    <td className="py-3 px-4 align-top text-slate-800 whitespace-nowrap">
                      {v.driverName}
                    </td>
                    <td className="py-3 px-4 align-top text-slate-600">{v.currentLocation}</td>
                    <td className="py-3 px-4 align-top text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                      {v.capacityKg.toLocaleString()} kg
                    </td>
                    <td className="py-3 px-4 align-top">
                      <div className="flex items-center gap-2">
                        <select
                          value={v.status}
                          onChange={(e) => {
                            const next = e.target.value as VehicleStatus;
                            updateVehicleStatus(v.id, next);
                            pushToast({
                              type: 'info',
                              title: `${v.vehicleCode} is now ${VEHICLE_STATUS_LABELS[next]}`,
                            });
                          }}
                          aria-label={`Change status for ${v.vehicleCode}`}
                          className="px-2 py-1 text-xs bg-white border border-slate-300 rounded text-slate-800 focus:outline-none focus:border-slate-900"
                        >
                          {VEHICLE_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {VEHICLE_STATUS_LABELS[st]}
                            </option>
                          ))}
                        </select>
                        <VehicleStatusText status={v.status} />
                      </div>
                    </td>
                    <td className="py-3 px-4 align-top whitespace-nowrap">
                      {v.assignedOrderId ? (
                        <button
                          type="button"
                          onClick={() => setActivePage('orders')}
                          className="font-mono font-semibold text-slate-900 hover:underline"
                        >
                          {v.assignedOrderId}
                        </button>
                      ) : (
                        <span className="text-slate-400">None</span>
                      )}
                    </td>
                    <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(v)}
                          className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded"
                          title="Edit vehicle"
                          aria-label={`Edit ${v.vehicleCode}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(v)}
                          className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded"
                          title="Remove vehicle"
                          aria-label={`Remove ${v.vehicleCode}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Vehicle Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingVehicle ? `Edit Vehicle — ${editingVehicle.vehicleCode}` : 'Add New Vehicle'}
        subtitle="Enter the vehicle number, driver name, load limit, and sample location."
        size="md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-md">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Vehicle Number <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                value={vehicleCode}
                onChange={(e) => setVehicleCode(e.target.value)}
                placeholder="Example: AP-39-RS-107"
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Vehicle Type</label>
              <select
                value={vehicleType}
                onChange={(e) => setVehicleType(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
              >
                {VEHICLE_TYPES.map((vt) => (
                  <option key={vt} value={vt}>
                    {vt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Driver Name <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                value={driverName}
                onChange={(e) => setDriverName(e.target.value)}
                placeholder="Example: Mahesh Kumar"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Load Limit (kg) <span className="text-red-600">*</span>
              </label>
              <input
                type="number"
                min={100}
                step={100}
                value={capacityKg}
                onChange={(e) => setCapacityKg(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-slate-300 rounded-md"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Sample Location <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              value={currentLocation}
              onChange={(e) => setCurrentLocation(e.target.value)}
              placeholder="Example: Rajampet Main Depot (Sample)"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Current Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as VehicleStatus)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
            >
              {VEHICLE_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {VEHICLE_STATUS_LABELS[st]}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-md"
            >
              {editingVehicle ? 'Save Changes' : 'Save Vehicle'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            deleteVehicle(deleteTarget.id);
            pushToast({
              type: 'warning',
              title: `Removed vehicle ${deleteTarget.vehicleCode}`,
            });
          }
        }}
        title="Remove This Vehicle?"
        description={
          deleteTarget
            ? `Do you want to remove ${deleteTarget.vehicleCode} (${deleteTarget.vehicleType}) from your Vehicles list?`
            : ''
        }
        confirmLabel="Yes, Remove"
      />
    </div>
  );
}
