import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  Buyer,
  CropRecord,
  CrmData,
  Farmer,
  ProcurementOrder,
  SalesOrder,
  SupportTicket,
  ToastMessage,
} from '../types/crm';
import { SEED_DATA } from '../data/seedData';
import { generateNextId } from '../utils/format';

const STORAGE_KEY = 'farmer360_fpo_crm_v1';

interface CrmContextValue {
  data: CrmData;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  notify: (message: string, tone?: ToastMessage['tone']) => void;

  // Farmer operations
  addFarmer: (farmer: Omit<Farmer, 'id'>) => Farmer;
  updateFarmer: (farmer: Farmer) => void;
  deleteFarmer: (id: string) => void;

  // Crop operations
  addCrop: (crop: Omit<CropRecord, 'id'>) => CropRecord;
  updateCrop: (crop: CropRecord) => void;
  deleteCrop: (id: string) => void;

  // Procurement operations
  addProcurement: (order: Omit<ProcurementOrder, 'id'>) => ProcurementOrder;
  updateProcurement: (order: ProcurementOrder) => void;
  deleteProcurement: (id: string) => void;

  // Buyer operations
  addBuyer: (buyer: Omit<Buyer, 'id'>) => Buyer;
  updateBuyer: (buyer: Buyer) => void;
  deleteBuyer: (id: string) => void;

  // Sales Order operations
  addSalesOrder: (order: Omit<SalesOrder, 'id'>) => SalesOrder;
  updateSalesOrder: (order: SalesOrder) => void;
  deleteSalesOrder: (id: string) => void;

  // Support Ticket operations
  addSupportTicket: (ticket: Omit<SupportTicket, 'id'>) => SupportTicket;
  updateSupportTicket: (ticket: SupportTicket) => void;
  deleteSupportTicket: (id: string) => void;

  // Utilities
  resetDemoData: () => void;
  getFarmerById: (id: string) => Farmer | undefined;
  getCropById: (id: string) => CropRecord | undefined;
  getBuyerById: (id: string) => Buyer | undefined;
}

const CrmContext = createContext<CrmContextValue | undefined>(undefined);

function loadInitialData(): CrmData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return SEED_DATA;
    const parsed = JSON.parse(raw) as Partial<CrmData>;
    if (
      Array.isArray(parsed.farmers) &&
      Array.isArray(parsed.crops) &&
      Array.isArray(parsed.procurements) &&
      Array.isArray(parsed.buyers) &&
      Array.isArray(parsed.salesOrders) &&
      Array.isArray(parsed.supportTickets)
    ) {
      return parsed as CrmData;
    }
    return SEED_DATA;
  } catch {
    return SEED_DATA;
  }
}

export function CrmProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<CrmData>(loadInitialData);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [data]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((message: string, tone: ToastMessage['tone'] = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  // Farmers
  const addFarmer = useCallback(
    (farmerInput: Omit<Farmer, 'id'>): Farmer => {
      let created!: Farmer;
      setData((prev) => {
        const id = generateNextId('FRM', prev.farmers.map((f) => f.id), 1001);
        created = { ...farmerInput, id };
        return { ...prev, farmers: [created, ...prev.farmers] };
      });
      notify(`Farmer ${farmerInput.fullName} registered.`);
      return created;
    },
    [notify]
  );

  const updateFarmer = useCallback(
    (farmer: Farmer) => {
      setData((prev) => ({
        ...prev,
        farmers: prev.farmers.map((f) => (f.id === farmer.id ? farmer : f)),
      }));
      notify(`Updated farmer record for ${farmer.fullName}.`);
    },
    [notify]
  );

  const deleteFarmer = useCallback(
    (id: string) => {
      setData((prev) => {
        const target = prev.farmers.find((f) => f.id === id);
        if (target) {
          notify(`Deleted ${target.fullName} and unlinked associated records.`, 'warning');
        }
        return {
          ...prev,
          farmers: prev.farmers.filter((f) => f.id !== id),
          crops: prev.crops.filter((c) => c.farmerId !== id),
          procurements: prev.procurements.filter((p) => p.farmerId !== id),
          salesOrders: prev.salesOrders.filter((s) => s.farmerId !== id),
          supportTickets: prev.supportTickets.filter((t) => t.farmerId !== id),
        };
      });
    },
    [notify]
  );

  // Crops
  const addCrop = useCallback(
    (cropInput: Omit<CropRecord, 'id'>): CropRecord => {
      let created!: CropRecord;
      setData((prev) => {
        const id = generateNextId('CRP', prev.crops.map((c) => c.id), 2001);
        created = { ...cropInput, id };
        return { ...prev, crops: [created, ...prev.crops] };
      });
      notify(`Added ${cropInput.cropName} (${cropInput.variety}) crop record.`);
      return created;
    },
    [notify]
  );

  const updateCrop = useCallback(
    (crop: CropRecord) => {
      setData((prev) => ({
        ...prev,
        crops: prev.crops.map((c) => (c.id === crop.id ? crop : c)),
      }));
      notify(`Saved crop update for ${crop.cropName} (${crop.id}).`);
    },
    [notify]
  );

  const deleteCrop = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        crops: prev.crops.filter((c) => c.id !== id),
        procurements: prev.procurements.map((p) => (p.cropId === id ? { ...p, cropId: '' } : p)),
        salesOrders: prev.salesOrders.map((s) => (s.cropId === id ? { ...s, cropId: '' } : s)),
        supportTickets: prev.supportTickets.map((t) => (t.cropId === id ? { ...t, cropId: '' } : t)),
      }));
      notify(`Deleted crop record ${id}.`, 'warning');
    },
    [notify]
  );

  // Procurements
  const addProcurement = useCallback(
    (orderInput: Omit<ProcurementOrder, 'id'>): ProcurementOrder => {
      let created!: ProcurementOrder;
      setData((prev) => {
        const id = generateNextId('PRC', prev.procurements.map((p) => p.id), 3001);
        created = { ...orderInput, id };
        return { ...prev, procurements: [created, ...prev.procurements] };
      });
      notify(`Procurement order created for ${orderInput.itemName}.`);
      return created;
    },
    [notify]
  );

  const updateProcurement = useCallback(
    (order: ProcurementOrder) => {
      setData((prev) => ({
        ...prev,
        procurements: prev.procurements.map((p) => (p.id === order.id ? order : p)),
      }));
      notify(`Updated procurement ${order.id}.`);
    },
    [notify]
  );

  const deleteProcurement = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        procurements: prev.procurements.filter((p) => p.id !== id),
      }));
      notify(`Deleted procurement order ${id}.`, 'warning');
    },
    [notify]
  );

  // Buyers
  const addBuyer = useCallback(
    (buyerInput: Omit<Buyer, 'id'>): Buyer => {
      let created!: Buyer;
      setData((prev) => {
        const id = generateNextId('BYR', prev.buyers.map((b) => b.id), 4001);
        created = { ...buyerInput, id };
        return { ...prev, buyers: [created, ...prev.buyers] };
      });
      notify(`Buyer ${buyerInput.companyName} added.`);
      return created;
    },
    [notify]
  );

  const updateBuyer = useCallback(
    (buyer: Buyer) => {
      setData((prev) => ({
        ...prev,
        buyers: prev.buyers.map((b) => (b.id === buyer.id ? buyer : b)),
      }));
      notify(`Updated buyer ${buyer.companyName}.`);
    },
    [notify]
  );

  const deleteBuyer = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        buyers: prev.buyers.filter((b) => b.id !== id),
        salesOrders: prev.salesOrders.filter((s) => s.buyerId !== id),
      }));
      notify(`Deleted buyer ${id} and associated sales orders.`, 'warning');
    },
    [notify]
  );

  // Sales Orders
  const addSalesOrder = useCallback(
    (orderInput: Omit<SalesOrder, 'id'>): SalesOrder => {
      let created!: SalesOrder;
      setData((prev) => {
        const id = generateNextId('ORD', prev.salesOrders.map((s) => s.id), 5001);
        created = { ...orderInput, id };
        return { ...prev, salesOrders: [created, ...prev.salesOrders] };
      });
      notify(`Sales order logged for ${orderInput.cropName} (${orderInput.quantityQtl} qtl).`);
      return created;
    },
    [notify]
  );

  const updateSalesOrder = useCallback(
    (order: SalesOrder) => {
      setData((prev) => ({
        ...prev,
        salesOrders: prev.salesOrders.map((s) => (s.id === order.id ? order : s)),
      }));
      notify(`Updated sales order ${order.id}.`);
    },
    [notify]
  );

  const deleteSalesOrder = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        salesOrders: prev.salesOrders.filter((s) => s.id !== id),
      }));
      notify(`Deleted sales order ${id}.`, 'warning');
    },
    [notify]
  );

  // Support Tickets
  const addSupportTicket = useCallback(
    (ticketInput: Omit<SupportTicket, 'id'>): SupportTicket => {
      let created!: SupportTicket;
      setData((prev) => {
        const id = generateNextId('SUP', prev.supportTickets.map((t) => t.id), 6001);
        created = { ...ticketInput, id };
        return { ...prev, supportTickets: [created, ...prev.supportTickets] };
      });
      notify(`Support ticket created: ${ticketInput.subject}`);
      return created;
    },
    [notify]
  );

  const updateSupportTicket = useCallback(
    (ticket: SupportTicket) => {
      setData((prev) => ({
        ...prev,
        supportTickets: prev.supportTickets.map((t) => (t.id === ticket.id ? ticket : t)),
      }));
      notify(`Updated support ticket ${ticket.id}.`);
    },
    [notify]
  );

  const deleteSupportTicket = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        supportTickets: prev.supportTickets.filter((t) => t.id !== id),
      }));
      notify(`Deleted support ticket ${id}.`, 'warning');
    },
    [notify]
  );

  const resetDemoData = useCallback(() => {
    setData(SEED_DATA);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_DATA));
    } catch {
      // ignore
    }
    notify('Restored default FPO dataset (24 farmers and linked records).', 'info');
  }, [notify]);

  const getFarmerById = useCallback(
    (id: string) => data.farmers.find((f) => f.id === id),
    [data.farmers]
  );

  const getCropById = useCallback(
    (id: string) => data.crops.find((c) => c.id === id),
    [data.crops]
  );

  const getBuyerById = useCallback(
    (id: string) => data.buyers.find((b) => b.id === id),
    [data.buyers]
  );

  return (
    <CrmContext.Provider
      value={{
        data,
        toasts,
        dismissToast,
        notify,
        addFarmer,
        updateFarmer,
        deleteFarmer,
        addCrop,
        updateCrop,
        deleteCrop,
        addProcurement,
        updateProcurement,
        deleteProcurement,
        addBuyer,
        updateBuyer,
        deleteBuyer,
        addSalesOrder,
        updateSalesOrder,
        deleteSalesOrder,
        addSupportTicket,
        updateSupportTicket,
        deleteSupportTicket,
        resetDemoData,
        getFarmerById,
        getCropById,
        getBuyerById,
      }}
    >
      {children}
    </CrmContext.Provider>
  );
}

export function useCrm(): CrmContextValue {
  const ctx = useContext(CrmContext);
  if (!ctx) {
    throw new Error('useCrm must be used within a CrmProvider');
  }
  return ctx;
}
