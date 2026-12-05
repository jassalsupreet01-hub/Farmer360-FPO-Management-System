import React, { useMemo, useState } from 'react';
import { Pencil, Search, Trash2 } from 'lucide-react';
import { useCrm } from '../../context/CrmContext';
import {
  SupportCategory,
  SupportPriority,
  SupportStatus,
  SupportTicket,
} from '../../types/crm';
import { formatDate, getTodayIso } from '../../utils/format';
import {
  ConfirmDialog,
  EmptyState,
  Field,
  INPUT_CLASS,
  Modal,
  StatusText,
} from '../ui/SharedUI';

interface SupportModuleProps {
  externalAddSignal: number;
  onInspectFarmer: (farmerId: string) => void;
}

type TicketFormState = Omit<SupportTicket, 'id'>;

const CATEGORIES: SupportCategory[] = [
  'Pest & Disease',
  'Soil Testing',
  'Irrigation',
  'Input Credit',
  'Mandi Price Advisory',
  'Insurance / PMFBY',
];
const PRIORITIES: SupportPriority[] = ['Low', 'Medium', 'High', 'Urgent'];
const STATUSES: SupportStatus[] = ['Open', 'In Progress', 'Resolved', 'Closed'];
const OFFICERS = [
  'Dr. Rajeshwari Patidar',
  'Anil Verma',
  'Suresh Chouhan',
  'Meena Rathore',
];

export function SupportModule({ externalAddSignal, onInspectFarmer }: SupportModuleProps) {
  const {
    data,
    addSupportTicket,
    updateSupportTicket,
    deleteSupportTicket,
    getFarmerById,
    getCropById,
  } = useCrm();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [priorityFilter, setPriorityFilter] = useState<string>('All');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<SupportTicket | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SupportTicket | null>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof TicketFormState, string>>>({});

  const makeDefaultForm = (): TicketFormState => ({
    farmerId: data.farmers[0]?.id || '',
    cropId: '',
    category: 'Pest & Disease',
    priority: 'Medium',
    subject: '',
    description: '',
    assignedOfficer: OFFICERS[0],
    createdDate: getTodayIso(),
    status: 'Open',
    resolutionNotes: '',
  });
  const [form, setForm] = useState<TicketFormState>(makeDefaultForm);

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

  const openEditModal = (ticket: SupportTicket) => {
    setEditing(ticket);
    const { id: _id, ...rest } = ticket;
    setForm(rest);
    setErrors({});
    setFormOpen(true);
  };

  const farmerCrops = useMemo(() => {
    return data.crops.filter((c) => c.farmerId === form.farmerId);
  }, [data.crops, form.farmerId]);

  const filteredTickets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.supportTickets.filter((t) => {
      if (statusFilter !== 'All' && t.status !== statusFilter) return false;
      if (categoryFilter !== 'All' && t.category !== categoryFilter) return false;
      if (priorityFilter !== 'All' && t.priority !== priorityFilter) return false;
      if (!q) return true;
      const farmer = getFarmerById(t.farmerId);
      return (
        t.id.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.assignedOfficer.toLowerCase().includes(q) ||
        (farmer?.fullName.toLowerCase().includes(q) ?? false) ||
        (farmer?.village.toLowerCase().includes(q) ?? false)
      );
    });
  }, [data.supportTickets, search, statusFilter, categoryFilter, priorityFilter, getFarmerById]);

  const validate = (): boolean => {
    const next: Partial<Record<keyof TicketFormState, string>> = {};
    if (!form.farmerId) next.farmerId = 'Select a registered farmer.';
    if (form.subject.trim().length < 4) next.subject = 'Enter a short issue summary (min 4 chars).';
    if (form.description.trim().length < 8)
      next.description = 'Provide field details or farmer query (min 8 chars).';
    if (!form.assignedOfficer.trim()) next.assignedOfficer = 'Assign a field officer or agronomist.';
    if (!form.createdDate) next.createdDate = 'Date is required.';
    if ((form.status === 'Resolved' || form.status === 'Closed') && form.resolutionNotes.trim().length < 4) {
      next.resolutionNotes = 'Add resolution notes before marking the ticket resolved or closed.';
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    const payload: TicketFormState = {
      ...form,
      subject: form.subject.trim(),
      description: form.description.trim(),
      assignedOfficer: form.assignedOfficer.trim(),
      resolutionNotes: form.resolutionNotes.trim(),
    };

    if (editing) {
      updateSupportTicket({ ...payload, id: editing.id });
    } else {
      addSupportTicket(payload);
    }
    setFormOpen(false);
  };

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
              placeholder="Search ticket subject, farmer, officer, ID..."
              className={`${INPUT_CLASS} pl-9`}
              aria-label="Search support tickets"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className={`${INPUT_CLASS} sm:w-44`}
            aria-label="Filter by category"
          >
            <option value="All">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className={`${INPUT_CLASS} sm:w-36`}
            aria-label="Filter by priority"
          >
            <option value="All">All Priorities</option>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        <div className="inline-flex items-center p-1 bg-[#F1F5F3] rounded-lg self-start xl:self-auto">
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
      </div>

      {/* Table */}
      <div className="bg-white border border-[#E2E8E5] rounded-lg overflow-hidden">
        {filteredTickets.length === 0 ? (
          <EmptyState
            title="No support tickets found"
            description="No farmer support tickets match your current filters."
            actionLabel="Log Support Ticket"
            onAction={openAddModal}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8E5] bg-[#FAFBFB] text-xs font-semibold text-[#5B6E65]">
                  <th className="py-3 px-4">Ticket &amp; Issue</th>
                  <th className="py-3 px-4">Farmer &amp; Crop</th>
                  <th className="py-3 px-4">Category &amp; Priority</th>
                  <th className="py-3 px-4">Assigned Officer</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F0] text-sm">
                {filteredTickets.map((ticket) => {
                  const farmer = getFarmerById(ticket.farmerId);
                  const crop = ticket.cropId ? getCropById(ticket.cropId) : undefined;
                  return (
                    <tr key={ticket.id} className="hover:bg-[#F9FBFA] transition-colors">
                      <td className="py-3 px-4 align-top max-w-sm">
                        <div className="text-sm font-semibold text-[#111C17] leading-snug">
                          {ticket.subject}
                        </div>
                        <div className="text-xs text-[#7B8E85] mt-0.5 flex items-center gap-1.5">
                          <span className="font-mono">{ticket.id}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatDate(ticket.createdDate)}</span>
                        </div>
                        {ticket.resolutionNotes && (
                          <p className="text-xs text-[#33453D] mt-1.5 line-clamp-2">
                            Resolution: {ticket.resolutionNotes}
                          </p>
                        )}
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
                          <span className="text-xs text-[#7B8E85]">{ticket.farmerId}</span>
                        )}
                        <div className="text-xs text-[#7B8E85] mt-0.5">
                          {crop ? `${crop.cropName} (${crop.variety})` : farmer?.village || 'General'}
                        </div>
                      </td>
                      <td className="py-3 px-4 align-top">
                        <div className="text-xs font-medium text-[#111C17]">{ticket.category}</div>
                        <div className="mt-1">
                          <StatusText value={ticket.priority} />
                        </div>
                      </td>
                      <td className="py-3 px-4 align-top text-xs text-[#33453D] whitespace-nowrap">
                        {ticket.assignedOfficer}
                      </td>
                      <td className="py-3 px-4 align-top">
                        <select
                          value={ticket.status}
                          onChange={(e) =>
                            updateSupportTicket({
                              ...ticket,
                              status: e.target.value as SupportStatus,
                            })
                          }
                          aria-label={`Update status for ticket ${ticket.id}`}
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
                            onClick={() => openEditModal(ticket)}
                            className="p-1.5 rounded-md text-[#5B6E65] hover:text-[#0B3224] hover:bg-[#EEF5F2] transition-colors"
                            aria-label={`Edit ticket ${ticket.id}`}
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(ticket)}
                            className="p-1.5 rounded-md text-[#5B6E65] hover:text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors"
                            aria-label={`Delete ticket ${ticket.id}`}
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

      {/* Add / Edit Ticket Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Support Ticket · ${editing.id}` : 'Log Farmer Support Request'}
        subtitle="Track agronomy advisory, pest interventions, credit KYC, and insurance support."
      >
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Farmer" required error={errors.farmerId}>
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
            <Field label="Related Crop Plot (Optional)">
              <select
                value={form.cropId}
                onChange={(e) => setForm({ ...form, cropId: e.target.value })}
                className={INPUT_CLASS}
              >
                <option value="">General Support</option>
                {farmerCrops.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.cropName} — {c.variety} ({c.stage})
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Support Category" required>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as SupportCategory })}
                className={INPUT_CLASS}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Priority" required>
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value as SupportPriority })}
                className={INPUT_CLASS}
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Status" required>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as SupportStatus })}
                className={INPUT_CLASS}
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Field label="Subject" required error={errors.subject}>
            <input
              type="text"
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              placeholder="e.g. Pod borer larvae spotted in chickpea plot"
              className={INPUT_CLASS}
            />
          </Field>

          <Field label="Issue Description" required error={errors.description}>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Describe symptoms, affected acreage, or farmer request..."
              className={INPUT_CLASS}
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Assigned Field Officer" required error={errors.assignedOfficer}>
              <input
                type="text"
                list="fpo-officers-list"
                value={form.assignedOfficer}
                onChange={(e) => setForm({ ...form, assignedOfficer: e.target.value })}
                className={INPUT_CLASS}
              />
              <datalist id="fpo-officers-list">
                {OFFICERS.map((o) => (
                  <option key={o} value={o} />
                ))}
              </datalist>
            </Field>
            <Field label="Logged Date" required error={errors.createdDate}>
              <input
                type="date"
                value={form.createdDate}
                onChange={(e) => setForm({ ...form, createdDate: e.target.value })}
                className={INPUT_CLASS}
              />
            </Field>
          </div>

          <Field
            label="Resolution / Field Visit Notes"
            required={form.status === 'Resolved' || form.status === 'Closed'}
            error={errors.resolutionNotes}
          >
            <textarea
              rows={2}
              value={form.resolutionNotes}
              onChange={(e) => setForm({ ...form, resolutionNotes: e.target.value })}
              placeholder="Record agronomy dosage, visit outcome, or follow-up status..."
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
              {editing ? 'Save Ticket' : 'Create Ticket'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete support ticket?"
        message={
          deleteTarget
            ? `Delete support ticket ${deleteTarget.id} ("${deleteTarget.subject}")?`
            : ''
        }
        confirmLabel="Delete Ticket"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteSupportTicket(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
