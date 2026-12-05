import React, { useMemo, useState } from 'react';
import { Download, Pencil, Search, Trash2 } from 'lucide-react';
import { useCrm } from '../../context/CrmContext';
import {
  InputCategory,
  PaymentMode,
  ProcurementOrder,
  ProcurementStatus,
} from '../../types/crm';
import { exportToCsv, formatDate, formatINR, formatNumber, getTodayIso } from '../../utils/format';
import { ConfirmDialog, EmptyState, Field, INPUT_CLASS, Modal } from '../ui/SharedUI';

interface ProcurementModuleProps {
  externalAddSignal: number;
  onInspectFarmer: (farmerId: string) => void;
}

type ProcurementFormState = Omit<ProcurementOrder, 'id' | 'totalAmount'>;

const CATEGORIES: InputCategory[] = ['Seeds', 'Fertilizer', 'Pesticide', 'Bio-Input', 'Equipment'];
const STATUSES: ProcurementStatus[] = ['Requested', 'Ordered', 'Delivered', 'Cancelled'];
const PAYMENT_MODES: PaymentMode[] = ['FPO Credit', 'UPI', 'Cash', 'Subsidy Adjusted'];
const UNITS = ['kg', 'bags', 'litres', 'packets', 'units'];

export function ProcurementModule({ externalAddSignal, onInspectFarmer }: ProcurementModuleProps) {
  const {
    data,
    addProcurement,
    updateProcurement,
    deleteProcurement,
    getFarmerById,
    getCropById,
  } = useCrm();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ProcurementOrder | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProcurementOrder | null>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof ProcurementFormState, string>>>({});

  const defaultFarmerId = data.farmers[0]?.id || '';
  const makeDefaultForm = (): ProcurementFormState => ({
    farmerId: defaultFarmerId,
    cropId: '',
    supplierName: '',
    category: 'Seeds',
    itemName: '',
    quantity: 10,
    unit: 'kg',
    unitPrice: 100,
    orderDate: getTodayIso(),
    deliveryStatus: 'Requested',
    paymentMode: 'FPO Credit',
  });

  const [form, setForm] = useState<ProcurementFormState>(makeDefaultForm);

  const lastAddSignalRef = React.useRef(externalAddSignal);
  React.useEffect(() => {
    if (externalAddSignal !== lastAddSignalRef.current) {
      lastAddSignalRef.current = externalAddSignal;
      openAddModal();
    }
  }, [externalAddSignal]);

  const openAddModal = () => {
    setEditing(null);
    setForm(makeDefaultForm());
    setErrors({});
    setFormOpen(true);
  };

  const openEditModal = (order: ProcurementOrder) => {
    setEditing(order);
    const { id: _id, totalAmount: _tot, ...rest } = order;
    setForm(rest);
    setErrors({});
    setFormOpen(true);
  };

  const farmerCrops = useMemo(() => {
    return data.crops.filter((c) => c.farmerId === form.farmerId);
  }, [data.crops, form.farmerId]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.procurements.filter((p) => {
      if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;
      if (statusFilter !== 'All' && p.deliveryStatus !== statusFilter) return false;
      if (!q) return true;
      const farmer = getFarmerById(p.farmerId);
      return (
        p.id.toLowerCase().includes(q) ||
        p.itemName.toLowerCase().includes(q) ||
        p.supplierName.toLowerCase().includes(q) ||
        (farmer?.fullName.toLowerCase().includes(q) ?? false) ||
        (farmer?.village.toLowerCase().includes(q) ?? false)
      );
    });
  }, [data.procurements, search, categoryFilter, statusFilter, getFarmerById]);

  const computedTotal = Math.max(0, Math.round(form.quantity * form.unitPrice));

  const validate = (): boolean => {
    const next: Partial<Record<keyof ProcurementFormState, string>> = {};
    if (!form.farmerId) next.farmerId = 'Select the receiving farmer.';
    if (!form.supplierName.trim()) next.supplierName = 'Supplier or input depot name is required.';
    if (!form.itemName.trim()) next.itemName = 'Input item name is required.';
    if (!Number.isFinite(form.quantity) || form.quantity <= 0) {
      next.quantity = 'Quantity must be greater than 0.';
    }
    if (!Number.isFinite(form.unitPrice) || form.unitPrice <= 0) {
      next.unitPrice = 'Unit price must be greater than ₹0.';
    }
    if (!form.orderDate) next.orderDate = 'Order date is required.';

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    const payload = {
      ...form,
      supplierName: form.supplierName.trim(),
      itemName: form.itemName.trim(),
      quantity: Number(form.quantity),
      unitPrice: Number(form.unitPrice),
      totalAmount: computedTotal,
    };

    if (editing) {
      updateProcurement({ ...payload, id: editing.id });
    } else {
      addProcurement(payload);
    }
    setFormOpen(false);
  };

  const handleExportCsv = () => {
    exportToCsv(
      'farmer360-input-procurement.csv',
      [
        'Order ID',
        'Date',
        'Farmer',
        'Linked Crop',
        'Category',
        'Item',
        'Supplier',
        'Qty',
        'Unit',
        'Unit Price (INR)',
        'Total (INR)',
        'Payment Mode',
        'Status',
      ],
      filteredOrders.map((p) => {
        const f = getFarmerById(p.farmerId);
        const c = p.cropId ? getCropById(p.cropId) : undefined;
        return [
          p.id,
          p.orderDate,
          f?.fullName || p.farmerId,
          c ? `${c.cropName} (${c.variety})` : '',
          p.category,
          p.itemName,
          p.supplierName,
          p.quantity,
          p.unit,
          p.unitPrice,
          p.totalAmount,
          p.paymentMode,
          p.deliveryStatus,
        ];
      })
    );
  };

  const totalSpend = filteredOrders
    .filter((p) => p.deliveryStatus !== 'Cancelled')
    .reduce((sum, p) => sum + p.totalAmount, 0);

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white border border-[#E2E8E5] rounded-lg p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#7B8E85] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search item, supplier, order ID, or farmer..."
              className={`${INPUT_CLASS} pl-9`}
              aria-label="Search procurement orders"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className={`${INPUT_CLASS} sm:w-40`}
            aria-label="Filter by input category"
          >
            <option value="All">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center p-1 bg-[#F1F5F3] rounded-lg">
            {['All', ...STATUSES].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === st
                    ? 'bg-white text-[#111C17] shadow-xs'
                    : 'text-[#5B6E65] hover:text-[#111C17]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3 py-2 text-xs font-medium text-[#33453D] bg-white border border-[#D4DDD8] rounded-lg hover:bg-[#F6F8F7] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Summary line */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5B6E65] px-1">
        <span>
          Showing <strong className="text-[#111C17] font-mono tabular-nums">{filteredOrders.length}</strong> procurement orders
        </span>
        <span className="font-mono tabular-nums">
          Active Spend: <strong className="text-[#111C17]">{formatINR(totalSpend)}</strong>
        </span>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#E2E8E5] rounded-lg overflow-hidden">
        {filteredOrders.length === 0 ? (
          <EmptyState
            title="No input procurement orders match"
            description="Adjust filters or create a new input procurement order for seeds, fertilizers, or equipment."
            actionLabel="New Procurement Order"
            onAction={openAddModal}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8E5] bg-[#FAFBFB] text-xs font-semibold text-[#5B6E65]">
                  <th className="py-3 px-4">Order &amp; Item</th>
                  <th className="py-3 px-4">Farmer &amp; Crop</th>
                  <th className="py-3 px-4">Supplier</th>
                  <th className="py-3 px-4 text-right">Qty &amp; Rate</th>
                  <th className="py-3 px-4 text-right">Total</th>
                  <th className="py-3 px-4">Payment</th>
                  <th className="py-3 px-4">Delivery Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F0] text-sm">
                {filteredOrders.map((order) => {
                  const farmer = getFarmerById(order.farmerId);
                  const crop = order.cropId ? getCropById(order.cropId) : undefined;
                  return (
                    <tr key={order.id} className="hover:bg-[#F9FBFA] transition-colors">
                      <td className="py-3 px-4 align-top">
                        <div className="text-sm font-semibold text-[#111C17]">{order.itemName}</div>
                        <div className="text-xs text-[#7B8E85] mt-0.5 flex items-center gap-1.5">
                          <span className="font-mono">{order.id}</span>
                          <span aria-hidden="true">·</span>
                          <span>{order.category}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatDate(order.orderDate)}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 align-top">
                        {farmer ? (
                          <button
                            type="button"
                            onClick={() => onInspectFarmer(farmer.id)}
                            className="text-xs font-semibold text-[#114734] hover:underline text-left"
                          >
                            {farmer.fullName}
                          </button>
                        ) : (
                          <span className="text-xs text-[#7B8E85]">{order.farmerId}</span>
                        )}
                        <div className="text-xs text-[#7B8E85] mt-0.5">
                          {crop ? `${crop.cropName} (${crop.variety})` : 'General Farm Input'}
                        </div>
                      </td>
                      <td className="py-3 px-4 align-top text-xs text-[#33453D]">
                        {order.supplierName}
                      </td>
                      <td className="py-3 px-4 align-top text-right font-mono text-xs tabular-nums whitespace-nowrap">
                        <div className="text-[#111C17]">
                          {formatNumber(order.quantity)} {order.unit}
                        </div>
                        <div className="text-[#7B8E85] mt-0.5">@{formatINR(order.unitPrice)}</div>
                      </td>
                      <td className="py-3 px-4 align-top text-right font-mono text-xs font-semibold text-[#111C17] tabular-nums whitespace-nowrap">
                        {formatINR(order.totalAmount)}
                      </td>
                      <td className="py-3 px-4 align-top text-xs text-[#5B6E65] whitespace-nowrap">
                        {order.paymentMode}
                      </td>
                      <td className="py-3 px-4 align-top">
                        <select
                          value={order.deliveryStatus}
                          onChange={(e) =>
                            updateProcurement({
                              ...order,
                              deliveryStatus: e.target.value as ProcurementStatus,
                            })
                          }
                          aria-label={`Update delivery status for ${order.id}`}
                          className="text-xs font-medium bg-transparent border border-[#E2E8E5] rounded-md px-2 py-1 text-[#111C17] focus:outline-none focus:border-[#114734]"
                        >
                          {STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4 align-top text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(order)}
                            className="p-1.5 rounded-md text-[#5B6E65] hover:text-[#0B3224] hover:bg-[#EEF5F2] transition-colors"
                            aria-label={`Edit procurement ${order.id}`}
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(order)}
                            className="p-1.5 rounded-md text-[#5B6E65] hover:text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors"
                            aria-label={`Delete procurement ${order.id}`}
                          >
                            <Trash2 className="w-4 h-4" />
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

      {/* Add / Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Input Order · ${editing.id}` : 'Log Input Procurement Order'}
        subtitle="Track seeds, fertilizers, pesticides, and equipment procured for member farmers."
      >
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Recipient Farmer" required error={errors.farmerId}>
              <select
                value={form.farmerId}
                onChange={(e) => setForm({ ...form, farmerId: e.target.value, cropId: '' })}
                className={INPUT_CLASS}
              >
                <option value="">Select farmer...</option>
                {data.farmers.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.fullName} ({f.village})
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Linked Crop Plot (Optional)">
              <select
                value={form.cropId}
                onChange={(e) => setForm({ ...form, cropId: e.target.value })}
                className={INPUT_CLASS}
              >
                <option value="">General Farm Use</option>
                {farmerCrops.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.cropName} — {c.variety} ({c.season})
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Input Category" required>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as InputCategory })}
                className={INPUT_CLASS}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Supplier / Agri Depot" required error={errors.supplierName}>
              <input
                type="text"
                value={form.supplierName}
                onChange={(e) => setForm({ ...form, supplierName: e.target.value })}
                placeholder="e.g. IFFCO Krishi Kendra Sehore"
                className={INPUT_CLASS}
              />
            </Field>
          </div>

          <Field label="Item Description" required error={errors.itemName}>
            <input
              type="text"
              value={form.itemName}
              onChange={(e) => setForm({ ...form, itemName: e.target.value })}
              placeholder="e.g. IFFCO DAP 18-46-0 (50kg)"
              className={INPUT_CLASS}
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <Field label="Quantity" required error={errors.quantity}>
              <input
                type="number"
                min="1"
                step="1"
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: parseFloat(e.target.value) || 0 })}
                className={`${INPUT_CLASS} font-mono`}
              />
            </Field>
            <Field label="Unit" required>
              <select
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                className={INPUT_CLASS}
              >
                {UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Unit Price (₹)" required error={errors.unitPrice}>
              <input
                type="number"
                min="1"
                value={form.unitPrice}
                onChange={(e) => setForm({ ...form, unitPrice: parseFloat(e.target.value) || 0 })}
                className={`${INPUT_CLASS} font-mono`}
              />
            </Field>
            <Field label="Computed Total">
              <div className="px-3 py-2 text-sm font-mono font-bold text-[#0B3224] bg-[#EEF5F2] border border-[#D4DDD8] rounded-lg tabular-nums">
                {formatINR(computedTotal)}
              </div>
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Order Date" required error={errors.orderDate}>
              <input
                type="date"
                value={form.orderDate}
                onChange={(e) => setForm({ ...form, orderDate: e.target.value })}
                className={INPUT_CLASS}
              />
            </Field>
            <Field label="Payment Mode" required>
              <select
                value={form.paymentMode}
                onChange={(e) => setForm({ ...form, paymentMode: e.target.value as PaymentMode })}
                className={INPUT_CLASS}
              >
                {PAYMENT_MODES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Delivery Status" required>
              <select
                value={form.deliveryStatus}
                onChange={(e) =>
                  setForm({ ...form, deliveryStatus: e.target.value as ProcurementStatus })
                }
                className={INPUT_CLASS}
              >
                {STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className="pt-4 border-t border-[#E2E8E5] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 text-sm font-medium text-[#33453D] bg-white border border-[#D4DDD8] rounded-lg hover:bg-[#F6F8F7] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-semibold text-white bg-[#0B3224] hover:bg-[#114734] rounded-lg transition-colors"
            >
              {editing ? 'Save Order' : 'Create Order'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete procurement order?"
        message={
          deleteTarget
            ? `Delete input order ${deleteTarget.id} (${deleteTarget.itemName} · ${formatINR(deleteTarget.totalAmount)})?`
            : ''
        }
        confirmLabel="Delete Order"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteProcurement(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
