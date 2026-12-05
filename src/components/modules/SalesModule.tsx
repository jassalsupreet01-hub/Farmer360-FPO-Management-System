import React, { useMemo, useState } from 'react';
import { Download, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useCrm } from '../../context/CrmContext';
import {
  Buyer,
  BuyerStatus,
  BuyerType,
  OrderStatus,
  PaymentStatus,
  SalesOrder,
} from '../../types/crm';
import {
  exportToCsv,
  formatDate,
  formatINR,
  formatNumber,
  getTodayIso,
  isValidGST,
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

interface SalesModuleProps {
  externalAddSignal: number;
  onInspectFarmer: (farmerId: string) => void;
}

const BUYER_TYPES: BuyerType[] = ['Processor', 'Retail Chain', 'Mandi Trader', 'Exporter', 'Institutional'];
const BUYER_STATUSES: BuyerStatus[] = ['Active', 'On Hold'];
const ORDER_STATUSES: OrderStatus[] = ['Draft', 'Confirmed', 'Dispatched', 'Delivered', 'Cancelled'];
const PAYMENT_STATUSES: PaymentStatus[] = ['Unpaid', 'Partial', 'Paid'];

type OrderFormState = Omit<SalesOrder, 'id' | 'totalValue'>;
type BuyerFormState = Omit<Buyer, 'id'>;

export function SalesModule({ externalAddSignal, onInspectFarmer }: SalesModuleProps) {
  const {
    data,
    addSalesOrder,
    updateSalesOrder,
    deleteSalesOrder,
    addBuyer,
    updateBuyer,
    deleteBuyer,
    getFarmerById,
    getBuyerById,
  } = useCrm();

  const [activeTab, setActiveTab] = useState<'orders' | 'buyers'>('orders');
  const [search, setSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('All');
  const [paymentFilter, setPaymentFilter] = useState<string>('All');

  // Sales Order Modal state
  const [orderFormOpen, setOrderFormOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<SalesOrder | null>(null);
  const [deleteOrderTarget, setDeleteOrderTarget] = useState<SalesOrder | null>(null);
  const [orderErrors, setOrderErrors] = useState<Partial<Record<keyof OrderFormState, string>>>({});

  const makeDefaultOrderForm = (): OrderFormState => ({
    buyerId: data.buyers[0]?.id || '',
    farmerId: data.farmers[0]?.id || '',
    cropId: '',
    cropName: 'Soybean',
    quantityQtl: 25,
    ratePerQtl: 4800,
    orderDate: getTodayIso(),
    dispatchDate: getTodayIso(),
    orderStatus: 'Confirmed',
    paymentStatus: 'Unpaid',
  });
  const [orderForm, setOrderForm] = useState<OrderFormState>(makeDefaultOrderForm);

  // Buyer Modal state
  const [buyerFormOpen, setBuyerFormOpen] = useState(false);
  const [editingBuyer, setEditingBuyer] = useState<Buyer | null>(null);
  const [deleteBuyerTarget, setDeleteBuyerTarget] = useState<Buyer | null>(null);
  const [buyerErrors, setBuyerErrors] = useState<Partial<Record<keyof BuyerFormState, string>>>({});

  const makeDefaultBuyerForm = (): BuyerFormState => ({
    companyName: '',
    contactPerson: '',
    phone: '',
    city: 'Indore',
    buyerType: 'Processor',
    gstNumber: '',
    creditLimit: 500000,
    status: 'Active',
  });
  const [buyerForm, setBuyerForm] = useState<BuyerFormState>(makeDefaultBuyerForm);

  const lastAddSignalRef = React.useRef(externalAddSignal);
  React.useEffect(() => {
    if (externalAddSignal !== lastAddSignalRef.current) {
      lastAddSignalRef.current = externalAddSignal;
      if (activeTab === 'buyers') {
        openAddBuyer();
      } else {
        openAddOrder();
      }
    }
  }, [externalAddSignal, activeTab]);

  const openAddOrder = () => {
    setEditingOrder(null);
    setOrderForm(makeDefaultOrderForm());
    setOrderErrors({});
    setOrderFormOpen(true);
  };

  const openEditOrder = (order: SalesOrder) => {
    setEditingOrder(order);
    const { id: _id, totalValue: _tv, ...rest } = order;
    setOrderForm(rest);
    setOrderErrors({});
    setOrderFormOpen(true);
  };

  const openAddBuyer = () => {
    setEditingBuyer(null);
    setBuyerForm(makeDefaultBuyerForm());
    setBuyerErrors({});
    setBuyerFormOpen(true);
  };

  const openEditBuyer = (buyer: Buyer) => {
    setEditingBuyer(buyer);
    const { id: _id, ...rest } = buyer;
    setBuyerForm(rest);
    setBuyerErrors({});
    setBuyerFormOpen(true);
  };

  const farmerCrops = useMemo(() => {
    return data.crops.filter((c) => c.farmerId === orderForm.farmerId);
  }, [data.crops, orderForm.farmerId]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.salesOrders.filter((o) => {
      if (orderStatusFilter !== 'All' && o.orderStatus !== orderStatusFilter) return false;
      if (paymentFilter !== 'All' && o.paymentStatus !== paymentFilter) return false;
      if (!q) return true;
      const buyer = getBuyerById(o.buyerId);
      const farmer = getFarmerById(o.farmerId);
      return (
        o.id.toLowerCase().includes(q) ||
        o.cropName.toLowerCase().includes(q) ||
        (buyer?.companyName.toLowerCase().includes(q) ?? false) ||
        (farmer?.fullName.toLowerCase().includes(q) ?? false)
      );
    });
  }, [data.salesOrders, search, orderStatusFilter, paymentFilter, getBuyerById, getFarmerById]);

  const filteredBuyers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.buyers.filter((b) => {
      if (!q) return true;
      return (
        b.id.toLowerCase().includes(q) ||
        b.companyName.toLowerCase().includes(q) ||
        b.contactPerson.toLowerCase().includes(q) ||
        b.city.toLowerCase().includes(q) ||
        b.buyerType.toLowerCase().includes(q) ||
        b.phone.includes(q)
      );
    });
  }, [data.buyers, search]);

  const computedOrderTotal = Math.max(0, Math.round(orderForm.quantityQtl * orderForm.ratePerQtl));

  const validateOrder = (): boolean => {
    const next: Partial<Record<keyof OrderFormState, string>> = {};
    if (!orderForm.buyerId) next.buyerId = 'Select a registered buyer.';
    if (!orderForm.farmerId) next.farmerId = 'Select the supplying farmer.';
    if (!orderForm.cropName.trim()) next.cropName = 'Crop commodity name is required.';
    if (!Number.isFinite(orderForm.quantityQtl) || orderForm.quantityQtl <= 0) {
      next.quantityQtl = 'Quantity must be greater than 0 quintals.';
    }
    if (!Number.isFinite(orderForm.ratePerQtl) || orderForm.ratePerQtl <= 0) {
      next.ratePerQtl = 'Rate per quintal must be greater than ₹0.';
    }
    if (!orderForm.orderDate) next.orderDate = 'Order date is required.';
    if (orderForm.dispatchDate && orderForm.orderDate && orderForm.dispatchDate < orderForm.orderDate) {
      next.dispatchDate = 'Dispatch date cannot be earlier than order date.';
    }
    setOrderErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleOrderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateOrder()) return;

    const payload = {
      ...orderForm,
      cropName: orderForm.cropName.trim(),
      quantityQtl: Number(orderForm.quantityQtl),
      ratePerQtl: Number(orderForm.ratePerQtl),
      totalValue: computedOrderTotal,
    };

    if (editingOrder) {
      updateSalesOrder({ ...payload, id: editingOrder.id });
    } else {
      addSalesOrder(payload);
    }
    setOrderFormOpen(false);
  };

  const validateBuyer = (): boolean => {
    const next: Partial<Record<keyof BuyerFormState, string>> = {};
    if (buyerForm.companyName.trim().length < 2) next.companyName = 'Company / buyer name is required.';
    if (buyerForm.contactPerson.trim().length < 2) next.contactPerson = 'Contact person name is required.';
    if (!isValidIndianPhone(buyerForm.phone)) {
      next.phone = 'Enter a valid 10-digit Indian mobile number.';
    }
    if (!buyerForm.city.trim()) next.city = 'City / mandi location is required.';
    if (!isValidGST(buyerForm.gstNumber)) {
      next.gstNumber = 'Enter a valid 15-character Indian GSTIN or leave blank.';
    }
    if (!Number.isFinite(buyerForm.creditLimit) || buyerForm.creditLimit < 0) {
      next.creditLimit = 'Credit limit cannot be negative.';
    }
    setBuyerErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleBuyerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateBuyer()) return;

    const payload: BuyerFormState = {
      ...buyerForm,
      companyName: buyerForm.companyName.trim(),
      contactPerson: buyerForm.contactPerson.trim(),
      phone: buyerForm.phone.replace(/[\s-]/g, ''),
      city: buyerForm.city.trim(),
      gstNumber: buyerForm.gstNumber.trim().toUpperCase(),
      creditLimit: Number(buyerForm.creditLimit),
    };

    if (editingBuyer) {
      updateBuyer({ ...payload, id: editingBuyer.id });
    } else {
      addBuyer(payload);
    }
    setBuyerFormOpen(false);
  };

  const handleExportOrdersCsv = () => {
    exportToCsv(
      'farmer360-sales-orders.csv',
      [
        'Order ID',
        'Order Date',
        'Dispatch Date',
        'Buyer',
        'Farmer',
        'Crop',
        'Qty (qtl)',
        'Rate/qtl (INR)',
        'Total Value (INR)',
        'Order Status',
        'Payment Status',
      ],
      filteredOrders.map((o) => [
        o.id,
        o.orderDate,
        o.dispatchDate,
        getBuyerById(o.buyerId)?.companyName || o.buyerId,
        getFarmerById(o.farmerId)?.fullName || o.farmerId,
        o.cropName,
        o.quantityQtl,
        o.ratePerQtl,
        o.totalValue,
        o.orderStatus,
        o.paymentStatus,
      ])
    );
  };

  const filteredOrderValue = filteredOrders
    .filter((o) => o.orderStatus !== 'Cancelled')
    .reduce((sum, o) => sum + o.totalValue, 0);

  return (
    <div className="space-y-5">
      {/* Sub-navigation + Toolbar */}
      <div className="bg-white border border-[#E2E8E5] rounded-lg p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Segmented Module Switcher */}
          <div className="inline-flex items-center p-1 bg-[#F1F5F3] rounded-lg" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'orders'}
              onClick={() => setActiveTab('orders')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                activeTab === 'orders'
                  ? 'bg-white text-[#111C17] shadow-xs'
                  : 'text-[#5B6E65] hover:text-[#111C17]'
              }`}
            >
              Sales Orders ({data.salesOrders.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'buyers'}
              onClick={() => setActiveTab('buyers')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                activeTab === 'buyers'
                  ? 'bg-white text-[#111C17] shadow-xs'
                  : 'text-[#5B6E65] hover:text-[#111C17]'
              }`}
            >
              Buyers Directory ({data.buyers.length})
            </button>
          </div>

          <div className="relative flex-1 min-w-[220px] sm:w-72">
            <Search className="w-4 h-4 text-[#7B8E85] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                activeTab === 'orders'
                  ? 'Search order ID, buyer, farmer, crop...'
                  : 'Search company, contact, city, type...'
              }
              className={`${INPUT_CLASS} pl-9`}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {activeTab === 'orders' ? (
            <>
              <select
                value={orderStatusFilter}
                onChange={(e) => setOrderStatusFilter(e.target.value)}
                className={`${INPUT_CLASS} w-36`}
                aria-label="Filter by order status"
              >
                <option value="All">All Statuses</option>
                {ORDER_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
              <select
                value={paymentFilter}
                onChange={(e) => setPaymentFilter(e.target.value)}
                className={`${INPUT_CLASS} w-36`}
                aria-label="Filter by payment status"
              >
                <option value="All">All Payments</option>
                {PAYMENT_STATUSES.map((ps) => (
                  <option key={ps} value={ps}>
                    {ps}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleExportOrdersCsv}
                className="px-3 py-2 text-xs font-medium text-[#33453D] bg-white border border-[#D4DDD8] rounded-lg hover:bg-[#F6F8F7] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={openAddBuyer}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-[#0B3224] hover:bg-[#114734] rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Buyer
            </button>
          )}
        </div>
      </div>

      {/* SALES ORDERS TAB */}
      {activeTab === 'orders' && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5B6E65] px-1">
            <span>
              Showing <strong className="text-[#111C17] font-mono tabular-nums">{filteredOrders.length}</strong> sales orders
            </span>
            <span className="font-mono tabular-nums">
              Active Order Value: <strong className="text-[#111C17]">{formatINR(filteredOrderValue)}</strong>
            </span>
          </div>

          <div className="bg-white border border-[#E2E8E5] rounded-lg overflow-hidden">
            {filteredOrders.length === 0 ? (
              <EmptyState
                title="No sales orders found"
                description="Log a new buyer sales order linked to a farmer's crop lot."
                actionLabel="Create Sales Order"
                onAction={openAddOrder}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E2E8E5] bg-[#FAFBFB] text-xs font-semibold text-[#5B6E65]">
                      <th className="py-3 px-4">Order</th>
                      <th className="py-3 px-4">Buyer</th>
                      <th className="py-3 px-4">Supplying Farmer</th>
                      <th className="py-3 px-4">Produce Lot</th>
                      <th className="py-3 px-4 text-right">Value</th>
                      <th className="py-3 px-4">Order Status</th>
                      <th className="py-3 px-4">Payment</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF2F0] text-sm">
                    {filteredOrders.map((order) => {
                      const buyer = getBuyerById(order.buyerId);
                      const farmer = getFarmerById(order.farmerId);
                      return (
                        <tr key={order.id} className="hover:bg-[#F9FBFA] transition-colors">
                          <td className="py-3 px-4 align-top">
                            <div className="font-mono text-xs font-semibold text-[#111C17]">{order.id}</div>
                            <div className="text-xs text-[#7B8E85] mt-0.5">{formatDate(order.orderDate)}</div>
                          </td>
                          <td className="py-3 px-4 align-top">
                            <div className="text-xs font-semibold text-[#111C17]">
                              {buyer?.companyName || order.buyerId}
                            </div>
                            <div className="text-xs text-[#7B8E85] mt-0.5">
                              {buyer ? `${buyer.city} · ${buyer.buyerType}` : ''}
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
                              <span className="text-xs text-[#7B8E85]">{order.farmerId}</span>
                            )}
                          </td>
                          <td className="py-3 px-4 align-top">
                            <div className="text-xs font-semibold text-[#111C17]">{order.cropName}</div>
                            <div className="text-xs text-[#5B6E65] font-mono tabular-nums mt-0.5">
                              {formatNumber(order.quantityQtl)} qtl @ {formatINR(order.ratePerQtl)}
                            </div>
                          </td>
                          <td className="py-3 px-4 align-top text-right font-mono text-xs font-semibold text-[#111C17] tabular-nums whitespace-nowrap">
                            {formatINR(order.totalValue)}
                          </td>
                          <td className="py-3 px-4 align-top">
                            <select
                              value={order.orderStatus}
                              onChange={(e) =>
                                updateSalesOrder({
                                  ...order,
                                  orderStatus: e.target.value as OrderStatus,
                                })
                              }
                              aria-label={`Update order status for ${order.id}`}
                              className="text-xs font-medium bg-transparent border border-[#E2E8E5] rounded-md px-2 py-1 text-[#111C17] focus:outline-none focus:border-[#114734]"
                            >
                              {ORDER_STATUSES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-3 px-4 align-top">
                            <select
                              value={order.paymentStatus}
                              onChange={(e) =>
                                updateSalesOrder({
                                  ...order,
                                  paymentStatus: e.target.value as PaymentStatus,
                                })
                              }
                              aria-label={`Update payment status for ${order.id}`}
                              className="text-xs font-medium bg-transparent border border-[#E2E8E5] rounded-md px-2 py-1 text-[#111C17] focus:outline-none focus:border-[#114734]"
                            >
                              {PAYMENT_STATUSES.map((ps) => (
                                <option key={ps} value={ps}>
                                  {ps}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-3 px-4 align-top text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditOrder(order)}
                                className="p-1.5 rounded-md text-[#5B6E65] hover:text-[#0B3224] hover:bg-[#EEF5F2] transition-colors"
                                aria-label={`Edit order ${order.id}`}
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteOrderTarget(order)}
                                className="p-1.5 rounded-md text-[#5B6E65] hover:text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors"
                                aria-label={`Delete order ${order.id}`}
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
        </>
      )}

      {/* BUYERS DIRECTORY TAB */}
      {activeTab === 'buyers' && (
        <div className="bg-white border border-[#E2E8E5] rounded-lg overflow-hidden">
          {filteredBuyers.length === 0 ? (
            <EmptyState
              title="No buyers match your search"
              description="Add a new institutional processor, mandi trader, exporter, or retail buyer."
              actionLabel="Add Buyer"
              onAction={openAddBuyer}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E8E5] bg-[#FAFBFB] text-xs font-semibold text-[#5B6E65]">
                    <th className="py-3 px-4">Company &amp; GSTIN</th>
                    <th className="py-3 px-4">Contact</th>
                    <th className="py-3 px-4">Location &amp; Type</th>
                    <th className="py-3 px-4 text-right">Credit Limit</th>
                    <th className="py-3 px-4 text-right">Orders &amp; Volume</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F0] text-sm">
                  {filteredBuyers.map((buyer) => {
                    const buyerOrders = data.salesOrders.filter(
                      (s) => s.buyerId === buyer.id && s.orderStatus !== 'Cancelled'
                    );
                    const totalVol = buyerOrders.reduce((sum, s) => sum + s.totalValue, 0);
                    return (
                      <tr key={buyer.id} className="hover:bg-[#F9FBFA] transition-colors">
                        <td className="py-3 px-4 align-top">
                          <div className="text-sm font-semibold text-[#111C17]">{buyer.companyName}</div>
                          <div className="text-xs text-[#7B8E85] font-mono mt-0.5">
                            {buyer.id} {buyer.gstNumber ? `· ${buyer.gstNumber}` : ''}
                          </div>
                        </td>
                        <td className="py-3 px-4 align-top text-xs">
                          <div className="font-medium text-[#111C17]">{buyer.contactPerson}</div>
                          <div className="font-mono text-[#7B8E85] mt-0.5">{buyer.phone}</div>
                        </td>
                        <td className="py-3 px-4 align-top text-xs">
                          <div className="text-[#111C17] font-medium">{buyer.city}</div>
                          <div className="text-[#7B8E85] mt-0.5">{buyer.buyerType}</div>
                        </td>
                        <td className="py-3 px-4 align-top text-right font-mono text-xs text-[#33453D] tabular-nums whitespace-nowrap">
                          {formatINR(buyer.creditLimit)}
                        </td>
                        <td className="py-3 px-4 align-top text-right font-mono text-xs tabular-nums whitespace-nowrap">
                          <div className="font-semibold text-[#111C17]">{formatINR(totalVol)}</div>
                          <div className="text-[#7B8E85] mt-0.5">{buyerOrders.length} orders</div>
                        </td>
                        <td className="py-3 px-4 align-top">
                          <StatusText value={buyer.status} />
                        </td>
                        <td className="py-3 px-4 align-top text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditBuyer(buyer)}
                              className="p-1.5 rounded-md text-[#5B6E65] hover:text-[#0B3224] hover:bg-[#EEF5F2] transition-colors"
                              aria-label={`Edit buyer ${buyer.companyName}`}
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteBuyerTarget(buyer)}
                              className="p-1.5 rounded-md text-[#5B6E65] hover:text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors"
                              aria-label={`Delete buyer ${buyer.companyName}`}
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
      )}

      {/* Sales Order Form Modal */}
      <Modal
        open={orderFormOpen}
        onClose={() => setOrderFormOpen(false)}
        title={editingOrder ? `Edit Sales Order · ${editingOrder.id}` : 'Create Produce Sales Order'}
        subtitle="Connect a registered buyer with a member farmer and crop lot."
      >
        <form onSubmit={handleOrderSubmit} noValidate className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Buyer Organization" required error={orderErrors.buyerId}>
              <select
                value={orderForm.buyerId}
                onChange={(e) => setOrderForm({ ...orderForm, buyerId: e.target.value })}
                className={INPUT_CLASS}
              >
                <option value="">Select buyer...</option>
                {data.buyers.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.companyName} ({b.city})
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Supplying Farmer" required error={orderErrors.farmerId}>
              <select
                value={orderForm.farmerId}
                onChange={(e) => setOrderForm({ ...orderForm, farmerId: e.target.value, cropId: '' })}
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
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Linked Crop Plot (Auto-fills crop name)">
              <select
                value={orderForm.cropId}
                onChange={(e) => {
                  const chosenId = e.target.value;
                  const crop = farmerCrops.find((c) => c.id === chosenId);
                  setOrderForm({
                    ...orderForm,
                    cropId: chosenId,
                    cropName: crop ? crop.cropName : orderForm.cropName,
                  });
                }}
                className={INPUT_CLASS}
              >
                <option value="">Select crop lot (optional)</option>
                {farmerCrops.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.cropName} — {c.variety} ({c.actualYieldQtl || c.expectedYieldQtl} qtl)
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Commodity / Crop Name" required error={orderErrors.cropName}>
              <input
                type="text"
                value={orderForm.cropName}
                onChange={(e) => setOrderForm({ ...orderForm, cropName: e.target.value })}
                placeholder="e.g. Sharbati Wheat"
                className={INPUT_CLASS}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Quantity (Quintals)" required error={orderErrors.quantityQtl}>
              <input
                type="number"
                min="1"
                step="0.5"
                value={orderForm.quantityQtl}
                onChange={(e) => setOrderForm({ ...orderForm, quantityQtl: parseFloat(e.target.value) || 0 })}
                className={`${INPUT_CLASS} font-mono`}
              />
            </Field>
            <Field label="Rate per Quintal (₹)" required error={orderErrors.ratePerQtl}>
              <input
                type="number"
                min="1"
                value={orderForm.ratePerQtl}
                onChange={(e) => setOrderForm({ ...orderForm, ratePerQtl: parseFloat(e.target.value) || 0 })}
                className={`${INPUT_CLASS} font-mono`}
              />
            </Field>
            <Field label="Total Order Value">
              <div className="px-3 py-2 text-sm font-mono font-bold text-[#0B3224] bg-[#EEF5F2] border border-[#D4DDD8] rounded-lg tabular-nums">
                {formatINR(computedOrderTotal)}
              </div>
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Field label="Order Date" required error={orderErrors.orderDate}>
              <input
                type="date"
                value={orderForm.orderDate}
                onChange={(e) => setOrderForm({ ...orderForm, orderDate: e.target.value })}
                className={INPUT_CLASS}
              />
            </Field>
            <Field label="Dispatch Date" error={orderErrors.dispatchDate}>
              <input
                type="date"
                value={orderForm.dispatchDate}
                onChange={(e) => setOrderForm({ ...orderForm, dispatchDate: e.target.value })}
                className={INPUT_CLASS}
              />
            </Field>
            <Field label="Order Status" required>
              <select
                value={orderForm.orderStatus}
                onChange={(e) => setOrderForm({ ...orderForm, orderStatus: e.target.value as OrderStatus })}
                className={INPUT_CLASS}
              >
                {ORDER_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Payment Status" required>
              <select
                value={orderForm.paymentStatus}
                onChange={(e) =>
                  setOrderForm({ ...orderForm, paymentStatus: e.target.value as PaymentStatus })
                }
                className={INPUT_CLASS}
              >
                {PAYMENT_STATUSES.map((ps) => (
                  <option key={ps} value={ps}>
                    {ps}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className="pt-4 border-t border-[#E2E8E5] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setOrderFormOpen(false)}
              className="px-4 py-2 text-sm font-medium text-[#33453D] bg-white border border-[#D4DDD8] rounded-lg hover:bg-[#F6F8F7] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-semibold text-white bg-[#0B3224] hover:bg-[#114734] rounded-lg transition-colors"
            >
              {editingOrder ? 'Save Sales Order' : 'Create Sales Order'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Buyer Form Modal */}
      <Modal
        open={buyerFormOpen}
        onClose={() => setBuyerFormOpen(false)}
        title={editingBuyer ? `Edit Buyer · ${editingBuyer.id}` : 'Add Institutional / Mandi Buyer'}
        subtitle="Manage FPO buyer accounts and credit terms."
      >
        <form onSubmit={handleBuyerSubmit} noValidate className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Company / Organization Name" required error={buyerErrors.companyName}>
              <input
                type="text"
                value={buyerForm.companyName}
                onChange={(e) => setBuyerForm({ ...buyerForm, companyName: e.target.value })}
                placeholder="e.g. Malwa Dal & Flour Mills"
                className={INPUT_CLASS}
              />
            </Field>
            <Field label="Contact Person" required error={buyerErrors.contactPerson}>
              <input
                type="text"
                value={buyerForm.contactPerson}
                onChange={(e) => setBuyerForm({ ...buyerForm, contactPerson: e.target.value })}
                placeholder="e.g. Pradeep Agrawal"
                className={INPUT_CLASS}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Mobile Number" required error={buyerErrors.phone}>
              <input
                type="tel"
                maxLength={10}
                value={buyerForm.phone}
                onChange={(e) => setBuyerForm({ ...buyerForm, phone: e.target.value.replace(/\D/g, '') })}
                placeholder="9827219054"
                className={`${INPUT_CLASS} font-mono`}
              />
            </Field>
            <Field label="City / Mandi" required error={buyerErrors.city}>
              <input
                type="text"
                value={buyerForm.city}
                onChange={(e) => setBuyerForm({ ...buyerForm, city: e.target.value })}
                placeholder="Indore"
                className={INPUT_CLASS}
              />
            </Field>
            <Field label="Buyer Category" required>
              <select
                value={buyerForm.buyerType}
                onChange={(e) => setBuyerForm({ ...buyerForm, buyerType: e.target.value as BuyerType })}
                className={INPUT_CLASS}
              >
                {BUYER_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="GSTIN (Optional)" error={buyerErrors.gstNumber}>
              <input
                type="text"
                maxLength={15}
                value={buyerForm.gstNumber}
                onChange={(e) => setBuyerForm({ ...buyerForm, gstNumber: e.target.value.toUpperCase() })}
                placeholder="23AACCM3312H1Z9"
                className={`${INPUT_CLASS} font-mono`}
              />
            </Field>
            <Field label="Credit Limit (₹)" required error={buyerErrors.creditLimit}>
              <input
                type="number"
                min="0"
                step="50000"
                value={buyerForm.creditLimit}
                onChange={(e) =>
                  setBuyerForm({ ...buyerForm, creditLimit: parseInt(e.target.value, 10) || 0 })
                }
                className={`${INPUT_CLASS} font-mono`}
              />
            </Field>
            <Field label="Account Status" required>
              <select
                value={buyerForm.status}
                onChange={(e) => setBuyerForm({ ...buyerForm, status: e.target.value as BuyerStatus })}
                className={INPUT_CLASS}
              >
                {BUYER_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className="pt-4 border-t border-[#E2E8E5] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setBuyerFormOpen(false)}
              className="px-4 py-2 text-sm font-medium text-[#33453D] bg-white border border-[#D4DDD8] rounded-lg hover:bg-[#F6F8F7] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-semibold text-white bg-[#0B3224] hover:bg-[#114734] rounded-lg transition-colors"
            >
              {editingBuyer ? 'Save Buyer' : 'Add Buyer'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteOrderTarget)}
        title="Delete sales order?"
        message={
          deleteOrderTarget
            ? `Delete sales order ${deleteOrderTarget.id} (${deleteOrderTarget.cropName} · ${formatINR(deleteOrderTarget.totalValue)})?`
            : ''
        }
        confirmLabel="Delete Order"
        onCancel={() => setDeleteOrderTarget(null)}
        onConfirm={() => {
          if (deleteOrderTarget) deleteSalesOrder(deleteOrderTarget.id);
          setDeleteOrderTarget(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteBuyerTarget)}
        title="Delete buyer account?"
        message={
          deleteBuyerTarget
            ? `Deleting ${deleteBuyerTarget.companyName} (${deleteBuyerTarget.id}) will also remove ${
                data.salesOrders.filter((s) => s.buyerId === deleteBuyerTarget.id).length
              } linked sales order(s).`
            : ''
        }
        confirmLabel="Delete Buyer"
        onCancel={() => setDeleteBuyerTarget(null)}
        onConfirm={() => {
          if (deleteBuyerTarget) deleteBuyer(deleteBuyerTarget.id);
          setDeleteBuyerTarget(null);
        }}
      />
    </div>
  );
}
