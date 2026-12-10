import React, { useMemo, useState } from 'react';
import { AlertTriangle, Boxes, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useResqSwarm } from '../context/ResqSwarmContext';
import { getStockStatus, SUPPLY_CATEGORIES, WAREHOUSE_LOCATIONS } from '../data/demoData';
import type { SupplyCategory, SupplyItem } from '../types/resqswarm';
import {
  ConfirmDialog,
  EmptyState,
  formatDateTime,
  Modal,
  StockStatusText,
} from '../components/ui/CommonUI';

export function InventoryPage() {
  const { state, addSupply, updateSupply, deleteSupply, pushToast } = useResqSwarm();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<SupplyItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SupplyItem | null>(null);

  // Form fields
  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState<SupplyCategory>('Drinking Water');
  const [availableQuantity, setAvailableQuantity] = useState('100');
  const [reorderLevel, setReorderLevel] = useState('50');
  const [unit, setUnit] = useState('Units');
  const [supplierName, setSupplierName] = useState('');
  const [warehouseLocation, setWarehouseLocation] = useState(WAREHOUSE_LOCATIONS[0]);
  const [formError, setFormError] = useState<string | null>(null);

  const lowStockItems = useMemo(
    () =>
      state.inventory.filter((item) => {
        const st = getStockStatus(item);
        return st === 'Low Stock' || st === 'Out of Stock';
      }),
    [state.inventory]
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.inventory.filter((item) => {
      const st = getStockStatus(item);
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
      if (statusFilter !== 'All' && st !== statusFilter) return false;
      if (
        q &&
        !item.itemName.toLowerCase().includes(q) &&
        !item.supplierName.toLowerCase().includes(q) &&
        !item.warehouseLocation.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [state.inventory, search, categoryFilter, statusFilter]);

  const openCreateModal = () => {
    setEditingItem(null);
    setItemName('');
    setCategory('Drinking Water');
    setAvailableQuantity('200');
    setReorderLevel('60');
    setUnit('20L Cans');
    setSupplierName('');
    setWarehouseLocation(WAREHOUSE_LOCATIONS[0]);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (item: SupplyItem) => {
    setEditingItem(item);
    setItemName(item.itemName);
    setCategory(item.category);
    setAvailableQuantity(String(item.availableQuantity));
    setReorderLevel(String(item.reorderLevel));
    setUnit(item.unit);
    setSupplierName(item.supplierName);
    setWarehouseLocation(item.warehouseLocation);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!itemName.trim()) {
      setFormError('Please enter the item name.');
      return;
    }
    const qty = Number(availableQuantity);
    const reorder = Number(reorderLevel);
    if (!Number.isFinite(qty) || qty < 0) {
      setFormError('Amount in stock must be 0 or more.');
      return;
    }
    if (!Number.isFinite(reorder) || reorder < 0) {
      setFormError('Running low limit must be 0 or more.');
      return;
    }
    if (!unit.trim()) {
      setFormError('Please enter a unit (for example: Packets, Kits, or 20L Cans).');
      return;
    }
    if (!supplierName.trim()) {
      setFormError('Please enter the supplier name.');
      return;
    }
    if (!warehouseLocation.trim()) {
      setFormError('Please enter which warehouse stores this item.');
      return;
    }

    if (editingItem) {
      updateSupply(editingItem.id, {
        itemName: itemName.trim(),
        category,
        availableQuantity: Math.round(qty),
        reorderLevel: Math.round(reorder),
        unit: unit.trim(),
        supplierName: supplierName.trim(),
        warehouseLocation: warehouseLocation.trim(),
      });
      pushToast({
        type: 'success',
        title: 'Supply updated',
        description: `${itemName.trim()} now has ${Math.round(qty)} ${unit.trim()} available.`,
      });
    } else {
      const created = addSupply({
        itemName: itemName.trim(),
        category,
        availableQuantity: Math.round(qty),
        reorderLevel: Math.round(reorder),
        unit: unit.trim(),
        supplierName: supplierName.trim(),
        warehouseLocation: warehouseLocation.trim(),
      });
      pushToast({
        type: 'success',
        title: `Supply ${created.id} added`,
        description: `${created.availableQuantity} ${created.unit} added at ${created.warehouseLocation}.`,
      });
    }

    setModalOpen(false);
  };

  const handleQuickRestock = (item: SupplyItem, delta: number) => {
    updateSupply(item.id, { availableQuantity: item.availableQuantity + delta });
    pushToast({
      type: 'success',
      title: `Added ${delta} ${item.unit}`,
      description: `${item.itemName} now has ${(item.availableQuantity + delta).toLocaleString()} ${item.unit} in stock.`,
    });
  };

  return (
    <div className="space-y-5">
      {/* Running Low Warning Strip */}
      {lowStockItems.length > 0 && (
        <div className="bg-orange-50 border border-orange-200 rounded-md px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
            <div className="text-xs">
              <p className="font-semibold text-orange-900">
                Running Low: {lowStockItems.length} item(s) need more stock soon
              </p>
              <p className="text-orange-800 mt-0.5">
                {lowStockItems
                  .map((i) => `${i.itemName} (${i.availableQuantity} ${i.unit} left)`)
                  .join(' · ')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              setStatusFilter((prev) => (prev === 'Low Stock' ? 'All' : 'Low Stock'))
            }
            className="px-3 py-1.5 text-xs font-medium text-orange-900 bg-white border border-orange-300 rounded hover:bg-orange-100/60 transition-colors whitespace-nowrap shrink-0"
          >
            {statusFilter === 'Low Stock' ? 'Show All Supplies' : 'Show Running Low'}
          </button>
        </div>
      )}

      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-md p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search item, supplier, or warehouse…"
              className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by supply type"
            className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-md text-slate-700"
          >
            <option value="All">All Supply Types</option>
            {SUPPLY_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by stock status"
            className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-md text-slate-700"
          >
            <option value="All">All Statuses</option>
            <option value="In Stock">Available</option>
            <option value="Low Stock">Running Low</option>
            <option value="Out of Stock">Out of Stock</option>
          </select>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add Supply Item
        </button>
      </div>

      {/* Supplies Table */}
      <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
        {filteredItems.length === 0 ? (
          <EmptyState
            icon={Boxes}
            title="No supplies found"
            description="Try changing your search, or click below to add a new supply item."
            actionLabel="Add Supply Item"
            onAction={openCreateModal}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                  <th className="py-2.5 px-4">Item Name & Type</th>
                  <th className="py-2.5 px-4 text-right">In Stock</th>
                  <th className="py-2.5 px-4">Unit</th>
                  <th className="py-2.5 px-4">Supplier</th>
                  <th className="py-2.5 px-4">Warehouse</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredItems.map((item) => {
                  const status = getStockStatus(item);
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 align-top">
                        <p className="font-semibold text-slate-900">{item.itemName}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          <span className="font-mono">{item.id}</span> · {item.category} · Updated{' '}
                          {formatDateTime(item.updatedAt)}
                        </p>
                      </td>
                      <td className="py-3 px-4 align-top text-right font-mono tabular-nums">
                        <span
                          className={`font-semibold ${
                            status === 'Out of Stock'
                              ? 'text-red-700'
                              : status === 'Low Stock'
                                ? 'text-orange-700'
                                : 'text-slate-900'
                          }`}
                        >
                          {item.availableQuantity.toLocaleString()}
                        </span>
                        <span className="block text-[10px] text-slate-400">
                          Safe min {item.reorderLevel}
                        </span>
                      </td>
                      <td className="py-3 px-4 align-top text-slate-700 whitespace-nowrap">
                        {item.unit}
                      </td>
                      <td className="py-3 px-4 align-top text-slate-700">{item.supplierName}</td>
                      <td className="py-3 px-4 align-top text-slate-700">
                        {item.warehouseLocation}
                      </td>
                      <td className="py-3 px-4 align-top">
                        <StockStatusText status={status} />
                      </td>
                      <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {status !== 'In Stock' && (
                            <button
                              type="button"
                              onClick={() => handleQuickRestock(item, 100)}
                              className="px-2 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-50 border border-emerald-200 rounded mr-1"
                              title="Add 100 more to stock"
                            >
                              Add 100
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded"
                            title="Edit supply item"
                            aria-label={`Edit ${item.itemName}`}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded"
                            title="Delete supply item"
                            aria-label={`Delete ${item.itemName}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Supply Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingItem ? `Edit Supply — ${editingItem.id}` : 'Add New Supply Item'}
        subtitle="Enter how much stock you have and which warehouse stores it."
        size="md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-md">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Item Name <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="Example: Drinking Water (20L Cans)"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Supply Type</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as SupplyCategory)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
              >
                {SUPPLY_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Unit <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="Example: Packets, Kits, Cans"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Amount in Stock <span className="text-red-600">*</span>
              </label>
              <input
                type="number"
                min={0}
                value={availableQuantity}
                onChange={(e) => setAvailableQuantity(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-slate-300 rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Running Low Warning At
              </label>
              <input
                type="number"
                min={0}
                value={reorderLevel}
                onChange={(e) => setReorderLevel(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-slate-300 rounded-md"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Supplier Name <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              value={supplierName}
              onChange={(e) => setSupplierName(e.target.value)}
              placeholder="Example: Andhra Civil Supplies Corp"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Warehouse Location <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              list="warehouse-list"
              value={warehouseLocation}
              onChange={(e) => setWarehouseLocation(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
            />
            <datalist id="warehouse-list">
              {WAREHOUSE_LOCATIONS.map((wh) => (
                <option key={wh} value={wh} />
              ))}
            </datalist>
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
              {editingItem ? 'Save Changes' : 'Save Supply Item'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            deleteSupply(deleteTarget.id);
            pushToast({
              type: 'warning',
              title: `Removed ${deleteTarget.itemName}`,
            });
          }
        }}
        title="Remove This Supply Item?"
        description={
          deleteTarget
            ? `Do you want to delete "${deleteTarget.itemName}" (${deleteTarget.id}) from Available Supplies?`
            : ''
        }
        confirmLabel="Yes, Delete"
      />
    </div>
  );
}
