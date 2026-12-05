import React, { useMemo, useState } from 'react';
import { Download, Eye, Pencil, Search, Trash2 } from 'lucide-react';
import { useCrm } from '../../context/CrmContext';
import { Farmer, FarmerStatus, IrrigationType, ModuleKey, SoilType } from '../../types/crm';
import {
  exportToCsv,
  formatDate,
  formatINR,
  formatNumber,
  getTodayIso,
  isValidIndianPhone,
} from '../../utils/format';
import {
  ConfirmDialog,
  EmptyState,
  Field,
  INPUT_CLASS,
  Modal,
  StatusText,
} from '../ui/SharedUI';

interface FarmersModuleProps {
  externalAddSignal: number;
  inspectFarmerId: string | null;
  onClearInspectFarmer: () => void;
  onNavigateModule: (module: ModuleKey) => void;
}

type FarmerFormState = Omit<Farmer, 'id'>;

const DEFAULT_FORM: FarmerFormState = {
  fullName: '',
  fatherOrSpouseName: '',
  phone: '',
  village: '',
  block: '',
  district: 'Sehore',
  landAcres: 2.5,
  irrigationType: 'Borewell',
  soilType: 'Black Cotton',
  kisanCardNo: '',
  membershipStatus: 'Active',
  shareCapitalPaid: 1000,
  joinedDate: getTodayIso(),
};

const IRRIGATION_OPTIONS: IrrigationType[] = ['Borewell', 'Canal', 'Drip', 'Rainfed'];
const SOIL_OPTIONS: SoilType[] = ['Black Cotton', 'Alluvial', 'Loamy', 'Red'];
const STATUS_OPTIONS: FarmerStatus[] = ['Active', 'Pending KYC', 'Inactive'];

export function FarmersModule({
  externalAddSignal,
  inspectFarmerId,
  onClearInspectFarmer,
  onNavigateModule,
}: FarmersModuleProps) {
  const { data, addFarmer, updateFarmer, deleteFarmer, getBuyerById } = useCrm();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [villageFilter, setVillageFilter] = useState<string>('All');

  const [formOpen, setFormOpen] = useState(false);
  const [editingFarmer, setEditingFarmer] = useState<Farmer | null>(null);
  const [form, setForm] = useState<FarmerFormState>(DEFAULT_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof FarmerFormState, string>>>({});

  const [profileFarmerId, setProfileFarmerId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Farmer | null>(null);

  // Sync external "Add Farmer" button click from header
  const lastAddSignalRef = React.useRef(externalAddSignal);
  React.useEffect(() => {
    if (externalAddSignal !== lastAddSignalRef.current) {
      lastAddSignalRef.current = externalAddSignal;
      openAddModal();
    }
  }, [externalAddSignal]);

  // Sync external inspect farmer request
  React.useEffect(() => {
    if (inspectFarmerId) {
      setProfileFarmerId(inspectFarmerId);
    }
  }, [inspectFarmerId]);

  const villages = useMemo(() => {
    return Array.from(new Set(data.farmers.map((f) => f.village))).sort();
  }, [data.farmers]);

  const filteredFarmers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.farmers.filter((f) => {
      if (statusFilter !== 'All' && f.membershipStatus !== statusFilter) return false;
      if (villageFilter !== 'All' && f.village !== villageFilter) return false;
      if (!q) return true;
      return (
        f.fullName.toLowerCase().includes(q) ||
        f.id.toLowerCase().includes(q) ||
        f.village.toLowerCase().includes(q) ||
        f.district.toLowerCase().includes(q) ||
        f.phone.includes(q) ||
        f.kisanCardNo.toLowerCase().includes(q)
      );
    });
  }, [data.farmers, search, statusFilter, villageFilter]);

  const openAddModal = () => {
    setEditingFarmer(null);
    setForm({ ...DEFAULT_FORM, joinedDate: getTodayIso() });
    setErrors({});
    setFormOpen(true);
  };

  const openEditModal = (farmer: Farmer) => {
    setEditingFarmer(farmer);
    const { id: _id, ...rest } = farmer;
    setForm(rest);
    setErrors({});
    setFormOpen(true);
  };

  const validate = (): boolean => {
    const next: Partial<Record<keyof FarmerFormState, string>> = {};
    if (form.fullName.trim().length < 2) next.fullName = 'Enter farmer full name (at least 2 characters).';
    if (form.fatherOrSpouseName.trim().length < 2)
      next.fatherOrSpouseName = 'Enter father or spouse name.';
    if (!isValidIndianPhone(form.phone)) {
      next.phone = 'Enter a valid 10-digit Indian mobile number starting with 6–9.';
    } else {
      const cleaned = form.phone.replace(/[\s-]/g, '');
      const dup = data.farmers.find(
        (f) => f.phone.replace(/[\s-]/g, '') === cleaned && f.id !== editingFarmer?.id
      );
      if (dup) next.phone = `Mobile number already registered to ${dup.fullName} (${dup.id}).`;
    }
    if (!form.village.trim()) next.village = 'Village name is required.';
    if (!form.block.trim()) next.block = 'Block / Tehsil is required.';
    if (!form.district.trim()) next.district = 'District is required.';
    if (!Number.isFinite(form.landAcres) || form.landAcres <= 0 || form.landAcres > 500) {
      next.landAcres = 'Landholding must be between 0.1 and 500 acres.';
    }
    if (!form.kisanCardNo.trim()) next.kisanCardNo = 'Kisan Card / PM-KISAN reference is required.';
    if (!Number.isFinite(form.shareCapitalPaid) || form.shareCapitalPaid < 0) {
      next.shareCapitalPaid = 'Share capital cannot be negative.';
    }
    if (!form.joinedDate) next.joinedDate = 'Joined date is required.';

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    const normalized: FarmerFormState = {
      ...form,
      fullName: form.fullName.trim(),
      fatherOrSpouseName: form.fatherOrSpouseName.trim(),
      phone: form.phone.replace(/[\s-]/g, ''),
      village: form.village.trim(),
      block: form.block.trim(),
      district: form.district.trim(),
      kisanCardNo: form.kisanCardNo.trim().toUpperCase(),
      landAcres: Number(form.landAcres),
      shareCapitalPaid: Number(form.shareCapitalPaid),
    };

    if (editingFarmer) {
      updateFarmer({ ...normalized, id: editingFarmer.id });
    } else {
      addFarmer(normalized);
    }
    setFormOpen(false);
  };

  const handleExportCsv = () => {
    exportToCsv(
      'farmer360-farmers.csv',
      [
        'Farmer ID',
        'Full Name',
        'Father/Spouse',
        'Phone',
        'Village',
        'Block',
        'District',
        'Land (Acres)',
        'Irrigation',
        'Soil Type',
        'Kisan Card No',
        'Status',
        'Share Capital (INR)',
        'Joined Date',
      ],
      filteredFarmers.map((f) => [
        f.id,
        f.fullName,
        f.fatherOrSpouseName,
        f.phone,
        f.village,
        f.block,
        f.district,
        f.landAcres,
        f.irrigationType,
        f.soilType,
        f.kisanCardNo,
        f.membershipStatus,
        f.shareCapitalPaid,
        f.joinedDate,
      ])
    );
  };

  const activeProfile = useMemo(() => {
    if (!profileFarmerId) return null;
    const farmer = data.farmers.find((f) => f.id === profileFarmerId);
    if (!farmer) return null;
    const crops = data.crops.filter((c) => c.farmerId === farmer.id);
    const procurements = data.procurements.filter((p) => p.farmerId === farmer.id);
    const sales = data.salesOrders.filter((s) => s.farmerId === farmer.id);
    const tickets = data.supportTickets.filter((t) => t.farmerId === farmer.id);
    const totalInputSpend = procurements
      .filter((p) => p.deliveryStatus !== 'Cancelled')
      .reduce((sum, p) => sum + p.totalAmount, 0);
    const totalSalesValue = sales
      .filter((s) => s.orderStatus !== 'Cancelled')
      .reduce((sum, s) => sum + s.totalValue, 0);

    return { farmer, crops, procurements, sales, tickets, totalInputSpend, totalSalesValue };
  }, [profileFarmerId, data]);

  const deleteLinksSummary = useMemo(() => {
    if (!deleteTarget) return '';
    const cCount = data.crops.filter((c) => c.farmerId === deleteTarget.id).length;
    const pCount = data.procurements.filter((p) => p.farmerId === deleteTarget.id).length;
    const sCount = data.salesOrders.filter((s) => s.farmerId === deleteTarget.id).length;
    const tCount = data.supportTickets.filter((t) => t.farmerId === deleteTarget.id).length;
    return `Deleting ${deleteTarget.fullName} (${deleteTarget.id}) will also remove ${cCount} crop record(s), ${pCount} procurement order(s), ${sCount} sales order(s), and ${tCount} support ticket(s) linked to this farmer.`;
  }, [deleteTarget, data]);

  return (
    <div className="space-y-5">
      {/* Filter & Search Toolbar */}
      <div className="bg-white border border-[#E2E8E5] rounded-lg p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#7B8E85] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, ID, village, mobile, or KCC no..."
              className={`${INPUT_CLASS} pl-9`}
              aria-label="Search farmers"
            />
          </div>

          <select
            value={villageFilter}
            onChange={(e) => setVillageFilter(e.target.value)}
            className={`${INPUT_CLASS} sm:w-44`}
            aria-label="Filter by village"
          >
            <option value="All">All Villages</option>
            {villages.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Segmented Status Filter */}
          <div className="inline-flex items-center p-1 bg-[#F1F5F3] rounded-lg" role="group" aria-label="Filter by membership status">
            {['All', ...STATUS_OPTIONS].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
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

      {/* Summary Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5B6E65] px-1">
        <span>
          Showing <strong className="text-[#111C17] font-mono tabular-nums">{filteredFarmers.length}</strong> of{' '}
          <strong className="text-[#111C17] font-mono tabular-nums">{data.farmers.length}</strong> registered farmers
        </span>
        <span className="font-mono tabular-nums">
          Filtered Landholding:{' '}
          <strong className="text-[#111C17]">
            {formatNumber(
              filteredFarmers.reduce((s, f) => s + f.landAcres, 0),
              1
            )}{' '}
            acres
          </strong>
        </span>
      </div>

      {/* Farmers Data Table */}
      <div className="bg-white border border-[#E2E8E5] rounded-lg overflow-hidden">
        {filteredFarmers.length === 0 ? (
          <EmptyState
            title="No farmers match your filters"
            description="Adjust your search query or status filter, or register a new FPO member farmer."
            actionLabel="Add Farmer"
            onAction={openAddModal}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8E5] bg-[#FAFBFB] text-xs font-semibold text-[#5B6E65]">
                  <th className="py-3 px-4">Farmer</th>
                  <th className="py-3 px-4">Village &amp; District</th>
                  <th className="py-3 px-4">Mobile &amp; KCC</th>
                  <th className="py-3 px-4 text-right">Land (ac)</th>
                  <th className="py-3 px-4">Irrigation / Soil</th>
                  <th className="py-3 px-4 text-right">Linked</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F0] text-sm">
                {filteredFarmers.map((farmer) => {
                  const cropCount = data.crops.filter((c) => c.farmerId === farmer.id).length;
                  const orderCount = data.salesOrders.filter((s) => s.farmerId === farmer.id).length;
                  return (
                    <tr key={farmer.id} className="hover:bg-[#F9FBFA] transition-colors">
                      <td className="py-3 px-4 align-top">
                        <button
                          type="button"
                          onClick={() => setProfileFarmerId(farmer.id)}
                          className="text-sm font-semibold text-[#111C17] hover:text-[#114734] hover:underline text-left"
                        >
                          {farmer.fullName}
                        </button>
                        <div className="text-xs text-[#7B8E85] mt-0.5 flex items-center gap-1.5">
                          <span className="font-mono">{farmer.id}</span>
                          <span aria-hidden="true">·</span>
                          <span>S/o {farmer.fatherOrSpouseName}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 align-top">
                        <div className="text-xs font-medium text-[#111C17]">{farmer.village}</div>
                        <div className="text-xs text-[#7B8E85] mt-0.5">
                          {farmer.block}, {farmer.district}
                        </div>
                      </td>
                      <td className="py-3 px-4 align-top font-mono text-xs">
                        <div className="text-[#111C17]">{farmer.phone}</div>
                        <div className="text-[#7B8E85] mt-0.5">{farmer.kisanCardNo}</div>
                      </td>
                      <td className="py-3 px-4 align-top text-right font-mono text-xs font-semibold text-[#111C17] tabular-nums">
                        {formatNumber(farmer.landAcres, 1)}
                      </td>
                      <td className="py-3 px-4 align-top text-xs text-[#33453D]">
                        <div>{farmer.irrigationType}</div>
                        <div className="text-[#7B8E85] mt-0.5">{farmer.soilType}</div>
                      </td>
                      <td className="py-3 px-4 align-top text-right text-xs text-[#5B6E65] font-mono tabular-nums whitespace-nowrap">
                        <div>{cropCount} crops</div>
                        <div className="text-[#7B8E85] mt-0.5">{orderCount} orders</div>
                      </td>
                      <td className="py-3 px-4 align-top">
                        <select
                          value={farmer.membershipStatus}
                          onChange={(e) =>
                            updateFarmer({
                              ...farmer,
                              membershipStatus: e.target.value as FarmerStatus,
                            })
                          }
                          aria-label={`Change status for ${farmer.fullName}`}
                          className="text-xs font-medium bg-transparent border border-[#E2E8E5] rounded-md px-2 py-1 text-[#111C17] focus:outline-none focus:border-[#114734]"
                        >
                          {STATUS_OPTIONS.map((st) => (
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
                            onClick={() => setProfileFarmerId(farmer.id)}
                            className="p-1.5 rounded-md text-[#5B6E65] hover:text-[#0B3224] hover:bg-[#EEF5F2] transition-colors"
                            title="View 360 profile"
                            aria-label={`View 360 profile for ${farmer.fullName}`}
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(farmer)}
                            className="p-1.5 rounded-md text-[#5B6E65] hover:text-[#0B3224] hover:bg-[#EEF5F2] transition-colors"
                            title="Edit farmer"
                            aria-label={`Edit ${farmer.fullName}`}
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(farmer)}
                            className="p-1.5 rounded-md text-[#5B6E65] hover:text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors"
                            title="Delete farmer"
                            aria-label={`Delete ${farmer.fullName}`}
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

      {/* Add / Edit Farmer Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingFarmer ? `Edit Farmer · ${editingFarmer.id}` : 'Register FPO Member Farmer'}
        subtitle="All changes are validated and saved directly to browser storage."
      >
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Full Name" required error={errors.fullName}>
              <input
                type="text"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="e.g. Rameshwar Patidar"
                className={INPUT_CLASS}
              />
            </Field>
            <Field label="Father / Spouse Name" required error={errors.fatherOrSpouseName}>
              <input
                type="text"
                value={form.fatherOrSpouseName}
                onChange={(e) => setForm({ ...form, fatherOrSpouseName: e.target.value })}
                placeholder="e.g. Babulal Patidar"
                className={INPUT_CLASS}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Mobile Number (10-digit)" required error={errors.phone}>
              <input
                type="tel"
                maxLength={10}
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, '') })}
                placeholder="9826145210"
                className={`${INPUT_CLASS} font-mono`}
              />
            </Field>
            <Field label="Kisan Credit Card / PM-KISAN No" required error={errors.kisanCardNo}>
              <input
                type="text"
                value={form.kisanCardNo}
                onChange={(e) => setForm({ ...form, kisanCardNo: e.target.value })}
                placeholder="KCC-MP-440890"
                className={`${INPUT_CLASS} font-mono`}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Village" required error={errors.village}>
              <input
                type="text"
                value={form.village}
                onChange={(e) => setForm({ ...form, village: e.target.value })}
                placeholder="Ashta"
                className={INPUT_CLASS}
              />
            </Field>
            <Field label="Block / Tehsil" required error={errors.block}>
              <input
                type="text"
                value={form.block}
                onChange={(e) => setForm({ ...form, block: e.target.value })}
                placeholder="Ashta"
                className={INPUT_CLASS}
              />
            </Field>
            <Field label="District" required error={errors.district}>
              <input
                type="text"
                value={form.district}
                onChange={(e) => setForm({ ...form, district: e.target.value })}
                placeholder="Sehore"
                className={INPUT_CLASS}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Landholding (Acres)" required error={errors.landAcres}>
              <input
                type="number"
                step="0.1"
                min="0.1"
                value={form.landAcres}
                onChange={(e) => setForm({ ...form, landAcres: parseFloat(e.target.value) || 0 })}
                className={`${INPUT_CLASS} font-mono`}
              />
            </Field>
            <Field label="Irrigation Source" required>
              <select
                value={form.irrigationType}
                onChange={(e) => setForm({ ...form, irrigationType: e.target.value as IrrigationType })}
                className={INPUT_CLASS}
              >
                {IRRIGATION_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Soil Type" required>
              <select
                value={form.soilType}
                onChange={(e) => setForm({ ...form, soilType: e.target.value as SoilType })}
                className={INPUT_CLASS}
              >
                {SOIL_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Membership Status" required>
              <select
                value={form.membershipStatus}
                onChange={(e) => setForm({ ...form, membershipStatus: e.target.value as FarmerStatus })}
                className={INPUT_CLASS}
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Share Capital Paid (₹)" required error={errors.shareCapitalPaid}>
              <input
                type="number"
                min="0"
                step="100"
                value={form.shareCapitalPaid}
                onChange={(e) => setForm({ ...form, shareCapitalPaid: parseInt(e.target.value, 10) || 0 })}
                className={`${INPUT_CLASS} font-mono`}
              />
            </Field>
            <Field label="Joined Date" required error={errors.joinedDate}>
              <input
                type="date"
                value={form.joinedDate}
                onChange={(e) => setForm({ ...form, joinedDate: e.target.value })}
                className={INPUT_CLASS}
              />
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
              {editingFarmer ? 'Save Changes' : 'Register Farmer'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Farmer 360° Connected Profile Modal */}
      <Modal
        open={Boolean(activeProfile)}
        onClose={() => {
          setProfileFarmerId(null);
          onClearInspectFarmer();
        }}
        title={activeProfile ? `${activeProfile.farmer.fullName} · ${activeProfile.farmer.id}` : ''}
        subtitle={
          activeProfile
            ? `${activeProfile.farmer.village}, ${activeProfile.farmer.district} · Mobile ${activeProfile.farmer.phone}`
            : ''
        }
        maxWidthClass="max-w-3xl"
      >
        {activeProfile && (
          <div className="space-y-6">
            {/* Farmer Overview Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-5 border-b border-[#E2E8E5]">
              <div>
                <p className="text-xs text-[#5B6E65]">Landholding</p>
                <p className="text-base font-bold font-mono tabular-nums text-[#111C17] mt-0.5">
                  {formatNumber(activeProfile.farmer.landAcres, 1)} ac
                </p>
                <p className="text-xs text-[#7B8E85]">
                  {activeProfile.farmer.irrigationType} · {activeProfile.farmer.soilType}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#5B6E65]">Membership</p>
                <div className="mt-1">
                  <StatusText value={activeProfile.farmer.membershipStatus} />
                </div>
                <p className="text-xs text-[#7B8E85] mt-0.5 font-mono">
                  Share {formatINR(activeProfile.farmer.shareCapitalPaid)}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#5B6E65]">Input Procurement</p>
                <p className="text-base font-bold font-mono tabular-nums text-[#111C17] mt-0.5">
                  {formatINR(activeProfile.totalInputSpend)}
                </p>
                <p className="text-xs text-[#7B8E85]">{activeProfile.procurements.length} order(s)</p>
              </div>
              <div>
                <p className="text-xs text-[#5B6E65]">Produce Sales</p>
                <p className="text-base font-bold font-mono tabular-nums text-[#146C43] mt-0.5">
                  {formatINR(activeProfile.totalSalesValue)}
                </p>
                <p className="text-xs text-[#7B8E85]">{activeProfile.sales.length} order(s)</p>
              </div>
            </div>

            {/* Connected Crops */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-bold text-[#111C17]">
                  Connected Crops ({activeProfile.crops.length})
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setProfileFarmerId(null);
                    onClearInspectFarmer();
                    onNavigateModule('crops');
                  }}
                  className="text-xs font-semibold text-[#114734] hover:underline"
                >
                  Open Crop Management
                </button>
              </div>
              {activeProfile.crops.length === 0 ? (
                <p className="text-xs text-[#7B8E85]">No crop cycles logged for this farmer.</p>
              ) : (
                <div className="border border-[#E2E8E5] rounded-lg divide-y divide-[#EEF2F0]">
                  {activeProfile.crops.map((c) => (
                    <div key={c.id} className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div>
                        <span className="font-semibold text-[#111C17]">
                          {c.cropName} ({c.variety})
                        </span>
                        <span className="text-[#7B8E85] ml-2">
                          {c.season} · {c.acreage} ac
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-[#33453D]">{c.stage}</span>
                        <StatusText value={c.healthStatus} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Connected Input Procurements */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-bold text-[#111C17]">
                  Input Procurement History ({activeProfile.procurements.length})
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setProfileFarmerId(null);
                    onClearInspectFarmer();
                    onNavigateModule('procurement');
                  }}
                  className="text-xs font-semibold text-[#114734] hover:underline"
                >
                  Open Procurement
                </button>
              </div>
              {activeProfile.procurements.length === 0 ? (
                <p className="text-xs text-[#7B8E85]">No inputs procured yet.</p>
              ) : (
                <div className="border border-[#E2E8E5] rounded-lg divide-y divide-[#EEF2F0]">
                  {activeProfile.procurements.map((p) => (
                    <div key={p.id} className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div>
                        <span className="font-semibold text-[#111C17]">{p.itemName}</span>
                        <span className="text-[#7B8E85] ml-2">
                          {p.quantity} {p.unit} · {p.paymentMode}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono font-semibold text-[#111C17]">
                          {formatINR(p.totalAmount)}
                        </span>
                        <StatusText value={p.deliveryStatus} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Connected Sales Orders */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-bold text-[#111C17]">
                  Produce Sales Orders ({activeProfile.sales.length})
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setProfileFarmerId(null);
                    onClearInspectFarmer();
                    onNavigateModule('sales');
                  }}
                  className="text-xs font-semibold text-[#114734] hover:underline"
                >
                  Open Sales Orders
                </button>
              </div>
              {activeProfile.sales.length === 0 ? (
                <p className="text-xs text-[#7B8E85]">No buyer sales orders recorded yet.</p>
              ) : (
                <div className="border border-[#E2E8E5] rounded-lg divide-y divide-[#EEF2F0]">
                  {activeProfile.sales.map((s) => (
                    <div key={s.id} className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div>
                        <span className="font-semibold text-[#111C17]">
                          {s.cropName} ({s.quantityQtl} qtl)
                        </span>
                        <span className="text-[#7B8E85] ml-2">
                          to {getBuyerById(s.buyerId)?.companyName || s.buyerId} · {formatDate(s.orderDate)}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono font-semibold text-[#111C17]">
                          {formatINR(s.totalValue)}
                        </span>
                        <StatusText value={s.paymentStatus} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Connected Support Cases */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-bold text-[#111C17]">
                  Support Tickets ({activeProfile.tickets.length})
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setProfileFarmerId(null);
                    onClearInspectFarmer();
                    onNavigateModule('support');
                  }}
                  className="text-xs font-semibold text-[#114734] hover:underline"
                >
                  Open Support
                </button>
              </div>
              {activeProfile.tickets.length === 0 ? (
                <p className="text-xs text-[#7B8E85]">No support requests filed.</p>
              ) : (
                <div className="border border-[#E2E8E5] rounded-lg divide-y divide-[#EEF2F0]">
                  {activeProfile.tickets.map((t) => (
                    <div key={t.id} className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div>
                        <span className="font-semibold text-[#111C17]">{t.subject}</span>
                        <span className="text-[#7B8E85] ml-2">
                          {t.category} · {t.assignedOfficer}
                        </span>
                      </div>
                      <StatusText value={t.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete farmer record?"
        message={deleteLinksSummary}
        confirmLabel="Delete Farmer"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteFarmer(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
