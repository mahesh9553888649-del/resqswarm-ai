import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Eye,
  Play,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useResqSwarm } from '../context/ResqSwarmContext';
import { DEMO_DESTINATIONS, SUPPLY_CATEGORIES } from '../data/demoData';
import type {
  Incident,
  IncidentStatus,
  IncidentType,
  RequiredSupply,
  SeverityLevel,
} from '../types/resqswarm';
import {
  ConfirmDialog,
  EmptyState,
  formatDateTime,
  INCIDENT_STATUS_LABELS,
  IncidentStatusText,
  Modal,
  OrderStatusText,
  SeverityText,
} from '../components/ui/CommonUI';

const INCIDENT_TYPES: IncidentType[] = ['Flood', 'Cyclone', 'Earthquake', 'Fire', 'Other'];
const SEVERITIES: SeverityLevel[] = ['Critical', 'High', 'Medium', 'Low'];
const STATUSES: IncidentStatus[] = ['Active', 'Responding', 'Contained', 'Resolved'];

const DEFAULT_UNITS: Record<string, string> = {
  'Drinking Water': '20L Cans',
  'Food Packets': 'Packets',
  'Medical Kits': 'Kits',
  'First-Aid Supplies': 'Boxes',
  Blankets: 'Units',
  'Essential Medicines': 'Packs',
};

export function IncidentsPage() {
  const {
    state,
    addIncident,
    updateIncidentStatus,
    deleteIncident,
    openSimulationModal,
    setActivePage,
    pushToast,
  } = useResqSwarm();

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('All');
  const [severityFilter, setSeverityFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All');

  const [createOpen, setCreateOpen] = useState(false);
  const [detailIncidentId, setDetailIncidentId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Incident | null>(null);

  // Form fields
  const [name, setName] = useState('');
  const [type, setType] = useState<IncidentType>('Flood');
  const [severity, setSeverity] = useState<SeverityLevel>('High');
  const [location, setLocation] = useState(DEMO_DESTINATIONS[0]);
  const [affectedPeople, setAffectedPeople] = useState('250');
  const [description, setDescription] = useState('');
  const [requiredSupplies, setRequiredSupplies] = useState<RequiredSupply[]>([
    { itemName: 'Drinking Water', quantity: 100, unit: '20L Cans' },
    { itemName: 'Food Packets', quantity: 200, unit: 'Packets' },
  ]);
  const [formError, setFormError] = useState<string | null>(null);

  const filteredIncidents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.incidents.filter((inc) => {
      if (typeFilter !== 'All' && inc.type !== typeFilter) return false;
      if (severityFilter !== 'All' && inc.severity !== severityFilter) return false;
      if (statusFilter !== 'All' && inc.status !== statusFilter) return false;
      if (
        q &&
        !inc.name.toLowerCase().includes(q) &&
        !inc.location.toLowerCase().includes(q) &&
        !inc.id.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [state.incidents, search, typeFilter, severityFilter, statusFilter]);

  const detailIncident = detailIncidentId
    ? state.incidents.find((i) => i.id === detailIncidentId) ?? null
    : null;

  const resetForm = () => {
    setName('');
    setType('Flood');
    setSeverity('High');
    setLocation(DEMO_DESTINATIONS[0]);
    setAffectedPeople('250');
    setDescription('');
    setRequiredSupplies([
      { itemName: 'Drinking Water', quantity: 100, unit: '20L Cans' },
      { itemName: 'Food Packets', quantity: 200, unit: 'Packets' },
    ]);
    setFormError(null);
  };

  const handleAddSupplyRow = () => {
    const used = new Set(requiredSupplies.map((r) => r.itemName));
    const nextCat = SUPPLY_CATEGORIES.find((c) => !used.has(c)) ?? 'Medical Kits';
    setRequiredSupplies((prev) => [
      ...prev,
      { itemName: nextCat, quantity: 25, unit: DEFAULT_UNITS[nextCat] ?? 'Units' },
    ]);
  };

  const handleUpdateSupplyRow = (index: number, patch: Partial<RequiredSupply>) => {
    setRequiredSupplies((prev) =>
      prev.map((row, i) => {
        if (i !== index) return row;
        const updated = { ...row, ...patch };
        if (patch.itemName && DEFAULT_UNITS[patch.itemName]) {
          updated.unit = DEFAULT_UNITS[patch.itemName];
        }
        return updated;
      })
    );
  };

  const handleRemoveSupplyRow = (index: number) => {
    setRequiredSupplies((prev) => prev.filter((_, i) => i !== index));
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!name.trim()) {
      setFormError('Please enter a name for this emergency.');
      return;
    }
    if (!location.trim()) {
      setFormError('Please enter the village, town, or area name.');
      return;
    }
    const peopleNum = Number(affectedPeople);
    if (!Number.isFinite(peopleNum) || peopleNum <= 0) {
      setFormError('Please enter how many people need help (must be more than 0).');
      return;
    }
    const validSupplies = requiredSupplies.filter(
      (s) => s.itemName.trim() !== '' && Number(s.quantity) > 0
    );
    if (validSupplies.length === 0) {
      setFormError('Please add at least one supply item needed.');
      return;
    }
    if (!description.trim()) {
      setFormError('Please write a short note explaining what happened.');
      return;
    }

    const created = addIncident({
      name: name.trim(),
      type,
      severity,
      location: location.trim(),
      affectedPeople: Math.round(peopleNum),
      requiredSupplies: validSupplies.map((s) => ({
        itemName: s.itemName.trim(),
        quantity: Math.round(Number(s.quantity)),
        unit: s.unit.trim() || 'Units',
      })),
      description: description.trim(),
      status: 'Active',
      isDemoData: false,
    });

    pushToast({
      type: 'success',
      title: `Emergency ${created.id} saved`,
      description: `${created.name} is now on the Current Emergencies list.`,
    });
    setCreateOpen(false);
    resetForm();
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
              placeholder="Search by name, area, or ID…"
              className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            aria-label="Filter by emergency type"
            className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-md text-slate-700 focus:outline-none focus:border-slate-900"
          >
            <option value="All">All Types</option>
            {INCIDENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            aria-label="Filter by urgency"
            className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-md text-slate-700 focus:outline-none focus:border-slate-900"
          >
            <option value="All">All Urgency Levels</option>
            {SEVERITIES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-md text-slate-700 focus:outline-none focus:border-slate-900"
          >
            <option value="All">All Statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {INCIDENT_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => {
            resetForm();
            setCreateOpen(true);
          }}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add New Emergency
        </button>
      </div>

      {/* Emergencies Table */}
      <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span>
            Showing <strong className="font-mono text-slate-900 tabular-nums">{filteredIncidents.length}</strong> of{' '}
            <strong className="font-mono text-slate-900 tabular-nums">{state.incidents.length}</strong> emergencies
          </span>
          <span className="text-[11px] text-slate-500">
            Example records for Rajampet & nearby areas are marked SAMPLE DATA
          </span>
        </div>

        {filteredIncidents.length === 0 ? (
          <EmptyState
            icon={AlertTriangle}
            title="No emergencies found"
            description="Try clearing your filters, or click below to report a new emergency."
            actionLabel="Add New Emergency"
            onAction={() => {
              resetForm();
              setCreateOpen(true);
            }}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-2.5 px-4">Emergency & Place</th>
                  <th className="py-2.5 px-4">Type</th>
                  <th className="py-2.5 px-4">Urgency</th>
                  <th className="py-2.5 px-4 text-right">People Affected</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredIncidents.map((inc) => (
                  <tr key={inc.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 align-top">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-[11px] font-semibold text-slate-500">
                          {inc.id}
                        </span>
                        <button
                          type="button"
                          onClick={() => setDetailIncidentId(inc.id)}
                          className="font-semibold text-slate-900 hover:underline text-left"
                        >
                          {inc.name}
                        </button>
                        {inc.isDemoData && (
                          <span className="text-[10px] font-mono text-slate-400">SAMPLE DATA</span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {inc.location} · {inc.requiredSupplies.length} supply items needed
                      </p>
                    </td>
                    <td className="py-3 px-4 align-top text-slate-700 whitespace-nowrap">{inc.type}</td>
                    <td className="py-3 px-4 align-top">
                      <SeverityText severity={inc.severity} />
                    </td>
                    <td className="py-3 px-4 align-top text-right font-mono tabular-nums text-slate-900">
                      {inc.affectedPeople.toLocaleString()}
                    </td>
                    <td className="py-3 px-4 align-top">
                      <select
                        value={inc.status}
                        onChange={(e) => {
                          const next = e.target.value as IncidentStatus;
                          updateIncidentStatus(inc.id, next);
                          pushToast({
                            type: 'info',
                            title: `${inc.id} is now ${INCIDENT_STATUS_LABELS[next]}`,
                          });
                        }}
                        aria-label={`Change status for ${inc.name}`}
                        className="px-2 py-1 text-xs bg-white border border-slate-300 rounded text-slate-800 focus:outline-none focus:border-slate-900"
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {INCIDENT_STATUS_LABELS[s]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setDetailIncidentId(inc.id)}
                          className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded"
                          title="See details"
                          aria-label={`See details for ${inc.name}`}
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openSimulationModal(inc.id)}
                          className="p-1.5 text-orange-600 hover:text-orange-700 hover:bg-orange-50 rounded"
                          title="Test emergency response for this emergency"
                          aria-label={`Test response for ${inc.name}`}
                        >
                          <Play className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(inc)}
                          className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded"
                          title="Delete emergency"
                          aria-label={`Delete ${inc.name}`}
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

      {/* Add Emergency Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add New Emergency"
        subtitle="Enter where the emergency is, how many people need help, and what supplies to send."
        size="lg"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          {formError && (
            <div className="p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-md">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Emergency Name <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Example: Nandalur River Flooding"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Type of Emergency</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as IncidentType)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white focus:outline-none focus:border-slate-900"
              >
                {INCIDENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">How Urgent?</label>
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value as SeverityLevel)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white focus:outline-none focus:border-slate-900"
              >
                {SEVERITIES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Where Is It? <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                list="rajampet-locations"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Type village, town, or area name"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
              />
              <datalist id="rajampet-locations">
                {DEMO_DESTINATIONS.map((loc) => (
                  <option key={loc} value={loc} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                People Affected <span className="text-red-600">*</span>
              </label>
              <input
                type="number"
                min={1}
                value={affectedPeople}
                onChange={(e) => setAffectedPeople(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
              />
            </div>
          </div>

          {/* Supplies Needed */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-medium text-slate-700">
                Supplies Needed <span className="text-red-600">*</span>
              </label>
              <button
                type="button"
                onClick={handleAddSupplyRow}
                className="text-xs font-medium text-slate-700 hover:text-slate-900 inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Another Item
              </button>
            </div>

            <div className="space-y-2">
              {requiredSupplies.map((row, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <select
                    value={row.itemName}
                    onChange={(e) => handleUpdateSupplyRow(idx, { itemName: e.target.value })}
                    className="col-span-6 px-2.5 py-2 text-xs border border-slate-300 rounded-md bg-white"
                  >
                    {SUPPLY_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    value={row.quantity}
                    onChange={(e) =>
                      handleUpdateSupplyRow(idx, { quantity: Math.max(0, Number(e.target.value)) })
                    }
                    className="col-span-3 px-2.5 py-2 text-xs font-mono tabular-nums border border-slate-300 rounded-md"
                    aria-label="Amount needed"
                  />
                  <input
                    type="text"
                    value={row.unit}
                    onChange={(e) => handleUpdateSupplyRow(idx, { unit: e.target.value })}
                    className="col-span-2 px-2.5 py-2 text-xs border border-slate-300 rounded-md"
                    aria-label="Unit"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveSupplyRow(idx)}
                    disabled={requiredSupplies.length <= 1}
                    className="col-span-1 p-1.5 text-slate-400 hover:text-red-600 disabled:opacity-30 flex justify-center"
                    aria-label="Remove item"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Short Description <span className="text-red-600">*</span>
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Write a few simple lines about what happened and where shelters are open…"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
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
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-md"
            >
              Save Emergency
            </button>
          </div>
        </form>
      </Modal>

      {/* Emergency Details Modal */}
      <Modal
        open={Boolean(detailIncident)}
        onClose={() => setDetailIncidentId(null)}
        title={detailIncident ? `${detailIncident.id} — ${detailIncident.name}` : ''}
        subtitle={
          detailIncident
            ? `${detailIncident.type} · ${detailIncident.location}${detailIncident.isDemoData ? ' · SAMPLE DATA' : ''}`
            : ''
        }
        size="lg"
      >
        {detailIncident && (
          <div className="space-y-5 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-4 border-b border-slate-200">
              <div>
                <span className="block text-slate-500">Urgency</span>
                <div className="mt-1">
                  <SeverityText severity={detailIncident.severity} />
                </div>
              </div>
              <div>
                <span className="block text-slate-500">Status</span>
                <div className="mt-1">
                  <IncidentStatusText status={detailIncident.status} />
                </div>
              </div>
              <div>
                <span className="block text-slate-500">People Affected</span>
                <span className="block mt-1 font-mono font-semibold text-slate-900 tabular-nums">
                  {detailIncident.affectedPeople.toLocaleString()}
                </span>
              </div>
              <div>
                <span className="block text-slate-500">Reported On</span>
                <span className="block mt-1 font-mono text-slate-700 tabular-nums">
                  {formatDateTime(detailIncident.createdAt)}
                </span>
              </div>
            </div>

            <div>
              <h3 className="font-semibold text-slate-900 mb-1">What Happened</h3>
              <p className="text-slate-600 leading-relaxed">{detailIncident.description}</p>
            </div>

            <div>
              <h3 className="font-semibold text-slate-900 mb-2">Supplies Needed</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {detailIncident.requiredSupplies.map((s, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between px-3 py-2 bg-slate-50 border border-slate-200 rounded"
                  >
                    <span className="text-slate-800">{s.itemName}</span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {s.quantity} {s.unit}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="font-semibold text-slate-900 mb-2">Deliveries for This Emergency</h3>
              {state.orders.filter((o) => o.incidentId === detailIncident.id).length === 0 ? (
                <p className="text-slate-500">No supply deliveries sent for this emergency yet.</p>
              ) : (
                <div className="divide-y divide-slate-200 border border-slate-200 rounded">
                  {state.orders
                    .filter((o) => o.incidentId === detailIncident.id)
                    .map((order) => (
                      <div key={order.id} className="px-3 py-2.5 flex items-center justify-between gap-2">
                        <div>
                          <span className="font-mono font-semibold text-slate-900">{order.id}</span>
                          <span className="text-slate-500 ml-2">
                            Vehicle {order.vehicleCode} · {order.supplies.length} items
                          </span>
                        </div>
                        <OrderStatusText status={order.status} />
                      </div>
                    ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-4 border-t border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setDetailIncidentId(null);
                  setActivePage('orders');
                }}
                className="px-3.5 py-2 font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
              >
                Send Supplies Manually
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = detailIncident.id;
                  setDetailIncidentId(null);
                  openSimulationModal(id);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 font-semibold text-white bg-orange-600 hover:bg-orange-700 rounded-md"
              >
                <Play className="w-3.5 h-3.5" />
                Test Emergency Response
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            deleteIncident(deleteTarget.id);
            pushToast({
              type: 'warning',
              title: `Removed emergency ${deleteTarget.id}`,
              description: deleteTarget.name,
            });
          }
        }}
        title="Remove This Emergency?"
        description={
          deleteTarget
            ? `Do you want to delete "${deleteTarget.name}" (${deleteTarget.id})? Past delivery records will still stay in your list.`
            : ''
        }
        confirmLabel="Yes, Delete"
      />
    </div>
  );
}
