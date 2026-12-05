import React, { useMemo, useState } from 'react';
import { Download, Pencil, Search, Trash2 } from 'lucide-react';
import { useCrm } from '../../context/CrmContext';
import { CropHealth, CropRecord, CropSeason, CropStage } from '../../types/crm';
import { exportToCsv, formatDate, formatNumber, getTodayIso } from '../../utils/format';
import {
  ConfirmDialog,
  EmptyState,
  Field,
  INPUT_CLASS,
  Modal,
  StatusText,
} from '../ui/SharedUI';

interface CropsModuleProps {
  externalAddSignal: number;
  onInspectFarmer: (farmerId: string) => void;
}

type CropFormState = Omit<CropRecord, 'id'>;

const SEASONS: CropSeason[] = ['Kharif 2026', 'Rabi 2025-26', 'Zaid 2026'];
const STAGES: CropStage[] = ['Sowing', 'Vegetative', 'Flowering', 'Maturity', 'Harvested'];
const HEALTH_OPTIONS: CropHealth[] = ['Healthy', 'Needs Attention', 'Pest Alert'];

const COMMON_CROPS = [
  'Soybean',
  'Sharbati Wheat',
  'Desi Chana',
  'Onion',
  'Garlic',
  'Cotton',
  'Maize',
  'Tur Dal',
  'Moong Dal',
  'Mustard',
];

export function CropsModule({ externalAddSignal, onInspectFarmer }: CropsModuleProps) {
  const { data, addCrop, updateCrop, deleteCrop, getFarmerById } = useCrm();

  const [search, setSearch] = useState('');
  const [seasonFilter, setSeasonFilter] = useState<string>('All');
  const [stageFilter, setStageFilter] = useState<string>('All');
  const [healthFilter, setHealthFilter] = useState<string>('All');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CropRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CropRecord | null>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof CropFormState, string>>>({});

  const defaultFarmerId = data.farmers[0]?.id || '';
  const makeDefaultForm = (): CropFormState => ({
    farmerId: defaultFarmerId,
    cropName: 'Soybean',
    variety: '',
    season: 'Rabi 2025-26',
    acreage: 2.0,
    sowingDate: getTodayIso(),
    expectedHarvestDate: '',
    expectedYieldQtl: 20,
    actualYieldQtl: 0,
    stage: 'Sowing',
    healthStatus: 'Healthy',
    notes: '',
  });

  const [form, setForm] = useState<CropFormState>(makeDefaultForm);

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

  const openEditModal = (crop: CropRecord) => {
    setEditing(crop);
    const { id: _id, ...rest } = crop;
    setForm(rest);
    setErrors({});
    setFormOpen(true);
  };

  const filteredCrops = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.crops.filter((c) => {
      if (seasonFilter !== 'All' && c.season !== seasonFilter) return false;
      if (stageFilter !== 'All' && c.stage !== stageFilter) return false;
      if (healthFilter !== 'All' && c.healthStatus !== healthFilter) return false;
      if (!q) return true;
      const farmer = getFarmerById(c.farmerId);
      return (
        c.id.toLowerCase().includes(q) ||
        c.cropName.toLowerCase().includes(q) ||
        c.variety.toLowerCase().includes(q) ||
        (farmer?.fullName.toLowerCase().includes(q) ?? false) ||
        (farmer?.village.toLowerCase().includes(q) ?? false)
      );
    });
  }, [data.crops, search, seasonFilter, stageFilter, healthFilter, getFarmerById]);

  const selectedFarmer = getFarmerById(form.farmerId);

  const validate = (): boolean => {
    const next: Partial<Record<keyof CropFormState, string>> = {};
    if (!form.farmerId) next.farmerId = 'Select a registered farmer.';
    if (!form.cropName.trim()) next.cropName = 'Crop name is required.';
    if (!form.variety.trim()) next.variety = 'Seed variety is required.';
    if (!Number.isFinite(form.acreage) || form.acreage <= 0) {
      next.acreage = 'Enter a valid plot area greater than 0 acres.';
    } else if (selectedFarmer && form.acreage > selectedFarmer.landAcres) {
      next.acreage = `Plot acreage exceeds ${selectedFarmer.fullName}'s registered landholding (${selectedFarmer.landAcres} ac).`;
    }
    if (!form.sowingDate) next.sowingDate = 'Sowing date is required.';
    if (!form.expectedHarvestDate) {
      next.expectedHarvestDate = 'Expected harvest date is required.';
    } else if (form.sowingDate && form.expectedHarvestDate <= form.sowingDate) {
      next.expectedHarvestDate = 'Expected harvest date must be after sowing date.';
    }
    if (!Number.isFinite(form.expectedYieldQtl) || form.expectedYieldQtl <= 0) {
      next.expectedYieldQtl = 'Expected yield must be greater than 0 quintals.';
    }
    if (!Number.isFinite(form.actualYieldQtl) || form.actualYieldQtl < 0) {
      next.actualYieldQtl = 'Actual yield cannot be negative.';
    }
    if (form.stage === 'Harvested' && form.actualYieldQtl <= 0) {
      next.actualYieldQtl = 'Enter actual harvested yield (qtl) when stage is Harvested.';
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    const payload: CropFormState = {
      ...form,
      cropName: form.cropName.trim(),
      variety: form.variety.trim(),
      acreage: Number(form.acreage),
      expectedYieldQtl: Number(form.expectedYieldQtl),
      actualYieldQtl: Number(form.actualYieldQtl),
      notes: form.notes.trim(),
    };

    if (editing) {
      updateCrop({ ...payload, id: editing.id });
    } else {
      addCrop(payload);
    }
    setFormOpen(false);
  };

  const handleExportCsv = () => {
    exportToCsv(
      'farmer360-crops.csv',
      [
        'Crop ID',
        'Farmer',
        'Village',
        'Crop',
        'Variety',
        'Season',
        'Acreage',
        'Sowing Date',
        'Expected Harvest',
        'Est Yield (qtl)',
        'Actual Yield (qtl)',
        'Stage',
        'Health',
      ],
      filteredCrops.map((c) => {
        const f = getFarmerById(c.farmerId);
        return [
          c.id,
          f?.fullName || c.farmerId,
          f?.village || '',
          c.cropName,
          c.variety,
          c.season,
          c.acreage,
          c.sowingDate,
          c.expectedHarvestDate,
          c.expectedYieldQtl,
          c.actualYieldQtl,
          c.stage,
          c.healthStatus,
        ];
      })
    );
  };

  const totalAcres = filteredCrops.reduce((s, c) => s + c.acreage, 0);
  const totalEstYield = filteredCrops.reduce((s, c) => s + c.expectedYieldQtl, 0);

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white border border-[#E2E8E5] rounded-lg p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#7B8E85] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search crop, variety, farmer, or village..."
              className={`${INPUT_CLASS} pl-9`}
              aria-label="Search crops"
            />
          </div>
          <select
            value={seasonFilter}
            onChange={(e) => setSeasonFilter(e.target.value)}
            className={`${INPUT_CLASS} sm:w-40`}
            aria-label="Filter by season"
          >
            <option value="All">All Seasons</option>
            {SEASONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            className={`${INPUT_CLASS} sm:w-36`}
            aria-label="Filter by crop stage"
          >
            <option value="All">All Stages</option>
            {STAGES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
          <select
            value={healthFilter}
            onChange={(e) => setHealthFilter(e.target.value)}
            className={`${INPUT_CLASS} sm:w-40`}
            aria-label="Filter by health status"
          >
            <option value="All">All Health</option>
            {HEALTH_OPTIONS.map((h) => (
              <option key={h} value={h}>
                {h}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="px-3 py-2 text-xs font-medium text-[#33453D] bg-white border border-[#D4DDD8] rounded-lg hover:bg-[#F6F8F7] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start xl:self-auto"
        >
          <Download className="w-3.5 h-3.5" />
          Export CSV
        </button>
      </div>

      {/* Summary line */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5B6E65] px-1">
        <span>
          Showing <strong className="text-[#111C17] font-mono tabular-nums">{filteredCrops.length}</strong> crop plots
        </span>
        <div className="flex items-center gap-4 font-mono tabular-nums">
          <span>
            Total Area: <strong className="text-[#111C17]">{formatNumber(totalAcres, 1)} ac</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Est. Output: <strong className="text-[#111C17]">{formatNumber(totalEstYield)} qtl</strong>
          </span>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#E2E8E5] rounded-lg overflow-hidden">
        {filteredCrops.length === 0 ? (
          <EmptyState
            title="No crop plots found"
            description="Adjust your search or season filters, or log a new crop cycle linked to a member farmer."
            actionLabel="Add Crop Plot"
            onAction={openAddModal}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8E5] bg-[#FAFBFB] text-xs font-semibold text-[#5B6E65]">
                  <th className="py-3 px-4">Crop &amp; Variety</th>
                  <th className="py-3 px-4">Farmer</th>
                  <th className="py-3 px-4">Season &amp; Window</th>
                  <th className="py-3 px-4 text-right">Area (ac)</th>
                  <th className="py-3 px-4 text-right">Yield (Est / Act)</th>
                  <th className="py-3 px-4">Stage</th>
                  <th className="py-3 px-4">Health</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F0] text-sm">
                {filteredCrops.map((crop) => {
                  const farmer = getFarmerById(crop.farmerId);
                  return (
                    <tr key={crop.id} className="hover:bg-[#F9FBFA] transition-colors">
                      <td className="py-3 px-4 align-top">
                        <div className="text-sm font-semibold text-[#111C17]">{crop.cropName}</div>
                        <div className="text-xs text-[#7B8E85] mt-0.5 flex items-center gap-1.5">
                          <span className="font-mono">{crop.id}</span>
                          <span aria-hidden="true">·</span>
                          <span>{crop.variety}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 align-top">
                        {farmer ? (
                          <>
                            <button
                              type="button"
                              onClick={() => onInspectFarmer(farmer.id)}
                              className="text-xs font-semibold text-[#114734] hover:underline text-left"
                            >
                              {farmer.fullName}
                            </button>
                            <div className="text-xs text-[#7B8E85] mt-0.5">{farmer.village}</div>
                          </>
                        ) : (
                          <span className="text-xs text-[#7B8E85]">{crop.farmerId}</span>
                        )}
                      </td>
                      <td className="py-3 px-4 align-top text-xs">
                        <div className="font-medium text-[#111C17]">{crop.season}</div>
                        <div className="text-[#7B8E85] mt-0.5 font-mono">
                          {formatDate(crop.sowingDate)} → {formatDate(crop.expectedHarvestDate)}
                        </div>
                      </td>
                      <td className="py-3 px-4 align-top text-right font-mono text-xs font-semibold text-[#111C17] tabular-nums">
                        {formatNumber(crop.acreage, 1)}
                      </td>
                      <td className="py-3 px-4 align-top text-right font-mono text-xs tabular-nums whitespace-nowrap">
                        <div className="text-[#111C17] font-semibold">{formatNumber(crop.expectedYieldQtl)} qtl</div>
                        <div className="text-[#7B8E85] mt-0.5">
                          {crop.actualYieldQtl > 0 ? `Act: ${formatNumber(crop.actualYieldQtl)} qtl` : 'Pending'}
                        </div>
                      </td>
                      <td className="py-3 px-4 align-top">
                        <select
                          value={crop.stage}
                          onChange={(e) => {
                            const nextStage = e.target.value as CropStage;
                            updateCrop({
                              ...crop,
                              stage: nextStage,
                              actualYieldQtl:
                                nextStage === 'Harvested' && crop.actualYieldQtl === 0
                                  ? crop.expectedYieldQtl
                                  : crop.actualYieldQtl,
                            });
                          }}
                          aria-label={`Update growth stage for ${crop.cropName} (${crop.id})`}
                          className="text-xs font-medium bg-transparent border border-[#E2E8E5] rounded-md px-2 py-1 text-[#111C17] focus:outline-none focus:border-[#114734]"
                        >
                          {STAGES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4 align-top">
                        <StatusText value={crop.healthStatus} />
                      </td>
                      <td className="py-3 px-4 align-top text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(crop)}
                            className="p-1.5 rounded-md text-[#5B6E65] hover:text-[#0B3224] hover:bg-[#EEF5F2] transition-colors"
                            aria-label={`Edit ${crop.cropName}`}
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(crop)}
                            className="p-1.5 rounded-md text-[#5B6E65] hover:text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors"
                            aria-label={`Delete ${crop.cropName}`}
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
        title={editing ? `Edit Crop Plot · ${editing.id}` : 'Add Crop Cycle Record'}
        subtitle="Link a seasonal crop plot to a registered FPO member farmer."
      >
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field
              label="Member Farmer"
              required
              error={errors.farmerId}
              hint={
                selectedFarmer
                  ? `Registered landholding: ${selectedFarmer.landAcres} acres (${selectedFarmer.village})`
                  : undefined
              }
            >
              <select
                value={form.farmerId}
                onChange={(e) => setForm({ ...form, farmerId: e.target.value })}
                className={INPUT_CLASS}
              >
                <option value="">Select a farmer...</option>
                {data.farmers.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.fullName} ({f.village} · {f.landAcres} ac)
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Season" required>
              <select
                value={form.season}
                onChange={(e) => setForm({ ...form, season: e.target.value as CropSeason })}
                className={INPUT_CLASS}
              >
                {SEASONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Crop Name" required error={errors.cropName}>
              <input
                type="text"
                list="common-crops-list"
                value={form.cropName}
                onChange={(e) => setForm({ ...form, cropName: e.target.value })}
                placeholder="e.g. Sharbati Wheat"
                className={INPUT_CLASS}
              />
              <datalist id="common-crops-list">
                {COMMON_CROPS.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </Field>

            <Field label="Variety / Hybrid" required error={errors.variety}>
              <input
                type="text"
                value={form.variety}
                onChange={(e) => setForm({ ...form, variety: e.target.value })}
                placeholder="e.g. HI-1544 or JS-9560"
                className={INPUT_CLASS}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Plot Area (Acres)" required error={errors.acreage}>
              <input
                type="number"
                step="0.1"
                min="0.1"
                value={form.acreage}
                onChange={(e) => setForm({ ...form, acreage: parseFloat(e.target.value) || 0 })}
                className={`${INPUT_CLASS} font-mono`}
              />
            </Field>
            <Field label="Sowing Date" required error={errors.sowingDate}>
              <input
                type="date"
                value={form.sowingDate}
                onChange={(e) => setForm({ ...form, sowingDate: e.target.value })}
                className={INPUT_CLASS}
              />
            </Field>
            <Field label="Expected Harvest Date" required error={errors.expectedHarvestDate}>
              <input
                type="date"
                value={form.expectedHarvestDate}
                onChange={(e) => setForm({ ...form, expectedHarvestDate: e.target.value })}
                className={INPUT_CLASS}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Field label="Expected Yield (qtl)" required error={errors.expectedYieldQtl}>
              <input
                type="number"
                min="1"
                value={form.expectedYieldQtl}
                onChange={(e) => setForm({ ...form, expectedYieldQtl: parseFloat(e.target.value) || 0 })}
                className={`${INPUT_CLASS} font-mono`}
              />
            </Field>
            <Field label="Actual Yield (qtl)" error={errors.actualYieldQtl}>
              <input
                type="number"
                min="0"
                value={form.actualYieldQtl}
                onChange={(e) => setForm({ ...form, actualYieldQtl: parseFloat(e.target.value) || 0 })}
                className={`${INPUT_CLASS} font-mono`}
              />
            </Field>
            <Field label="Growth Stage" required>
              <select
                value={form.stage}
                onChange={(e) => setForm({ ...form, stage: e.target.value as CropStage })}
                className={INPUT_CLASS}
              >
                {STAGES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Crop Health" required>
              <select
                value={form.healthStatus}
                onChange={(e) => setForm({ ...form, healthStatus: e.target.value as CropHealth })}
                className={INPUT_CLASS}
              >
                {HEALTH_OPTIONS.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Field label="Agronomy Notes">
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Irrigation schedule, soil treatment, moisture reading, or pest observations..."
              className={INPUT_CLASS}
            />
          </Field>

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
              {editing ? 'Save Crop Changes' : 'Save Crop Record'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete crop record?"
        message={
          deleteTarget
            ? `Remove ${deleteTarget.cropName} (${deleteTarget.variety}, ${deleteTarget.id})? Linked procurement and support entries will keep their records with the crop reference cleared.`
            : ''
        }
        confirmLabel="Delete Crop"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteCrop(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
