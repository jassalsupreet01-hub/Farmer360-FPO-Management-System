import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Check } from 'lucide-react';
import { useCrm } from '../../context/CrmContext';
import { ModuleKey } from '../../types/crm';
import { formatDate, formatINR, formatINRCompact, formatNumber } from '../../utils/format';
import { KpiCard, StatusText } from '../ui/SharedUI';

interface DashboardModuleProps {
  onNavigate: (module: ModuleKey) => void;
  onInspectFarmer: (farmerId: string) => void;
}

export function DashboardModule({ onNavigate, onInspectFarmer }: DashboardModuleProps) {
  const { data, updateSupportTicket, getFarmerById, getBuyerById } = useCrm();

  const metrics = useMemo(() => {
    const activeFarmers = data.farmers.filter((f) => f.membershipStatus === 'Active').length;
    const totalLand = data.farmers.reduce((sum, f) => sum + f.landAcres, 0);

    const totalCropAcres = data.crops.reduce((sum, c) => sum + c.acreage, 0);
    const totalExpectedYield = data.crops.reduce((sum, c) => sum + c.expectedYieldQtl, 0);
    const pestAlerts = data.crops.filter((c) => c.healthStatus === 'Pest Alert').length;

    const activeProcurements = data.procurements.filter((p) => p.deliveryStatus !== 'Cancelled');
    const totalProcurementSpend = activeProcurements.reduce((sum, p) => sum + p.totalAmount, 0);
    const pendingDeliveries = activeProcurements.filter((p) => p.deliveryStatus !== 'Delivered').length;

    const validOrders = data.salesOrders.filter((s) => s.orderStatus !== 'Cancelled');
    const grossSales = validOrders.reduce((sum, s) => sum + s.totalValue, 0);
    const paidSales = validOrders
      .filter((s) => s.paymentStatus === 'Paid')
      .reduce((sum, s) => sum + s.totalValue, 0);
    const realizationPct = grossSales > 0 ? Math.round((paidSales / grossSales) * 100) : 0;

    return {
      totalFarmers: data.farmers.length,
      activeFarmers,
      totalLand,
      totalCropAcres,
      totalExpectedYield,
      pestAlerts,
      totalProcurementSpend,
      pendingDeliveries,
      grossSales,
      realizationPct,
      totalOrders: validOrders.length,
    };
  }, [data]);

  const monthlyCashflow = useMemo(() => {
    const map = new Map<string, { monthKey: string; label: string; procurement: number; sales: number }>();

    const addEntry = (dateStr: string, type: 'procurement' | 'sales', amount: number) => {
      if (!dateStr || dateStr.length < 7) return;
      const monthKey = dateStr.slice(0, 7);
      const [y, m] = monthKey.split('-');
      const d = new Date(Number(y), Number(m) - 1, 1);
      const label = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
      const existing = map.get(monthKey) || { monthKey, label, procurement: 0, sales: 0 };
      existing[type] += amount;
      map.set(monthKey, existing);
    };

    for (const p of data.procurements) {
      if (p.deliveryStatus !== 'Cancelled') addEntry(p.orderDate, 'procurement', p.totalAmount);
    }
    for (const s of data.salesOrders) {
      if (s.orderStatus !== 'Cancelled') addEntry(s.orderDate, 'sales', s.totalValue);
    }

    return Array.from(map.values())
      .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
      .slice(-6);
  }, [data.procurements, data.salesOrders]);

  const cropDistribution = useMemo(() => {
    const map = new Map<string, { crop: string; acres: number; yieldQtl: number }>();
    for (const c of data.crops) {
      const curr = map.get(c.cropName) || { crop: c.cropName, acres: 0, yieldQtl: 0 };
      curr.acres = Number((curr.acres + c.acreage).toFixed(1));
      curr.yieldQtl += c.actualYieldQtl > 0 ? c.actualYieldQtl : c.expectedYieldQtl;
      map.set(c.cropName, curr);
    }
    return Array.from(map.values()).sort((a, b) => b.acres - a.acres);
  }, [data.crops]);

  const recentOrders = useMemo(() => {
    return [...data.salesOrders]
      .sort((a, b) => b.orderDate.localeCompare(a.orderDate))
      .slice(0, 5);
  }, [data.salesOrders]);

  const openSupport = useMemo(() => {
    return data.supportTickets
      .filter((t) => t.status === 'Open' || t.status === 'In Progress')
      .sort((a, b) => b.createdDate.localeCompare(a.createdDate))
      .slice(0, 5);
  }, [data.supportTickets]);

  return (
    <div className="space-y-6">
      {/* KPI Grid */}
      <section aria-label="Key FPO metrics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Registered Member Farmers"
          value={formatNumber(metrics.totalFarmers)}
          detail={`${metrics.activeFarmers} active members`}
          secondaryDetail={`${formatNumber(metrics.totalLand, 1)} ac`}
        />
        <KpiCard
          label="Tracked Crop Acreage"
          value={`${formatNumber(metrics.totalCropAcres, 1)} ac`}
          detail={`Est. ${formatNumber(metrics.totalExpectedYield)} qtl output`}
          secondaryDetail={metrics.pestAlerts > 0 ? `${metrics.pestAlerts} alerts` : 'Healthy'}
        />
        <KpiCard
          label="Input Procurement Value"
          value={formatINRCompact(metrics.totalProcurementSpend)}
          detail={`${data.procurements.length} input orders`}
          secondaryDetail={`${metrics.pendingDeliveries} in transit`}
        />
        <KpiCard
          label="Gross Produce Sales"
          value={formatINRCompact(metrics.grossSales)}
          detail={`${metrics.totalOrders} buyer orders`}
          secondaryDetail={`${metrics.realizationPct}% paid`}
        />
      </section>

      {/* Charts Grid */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Monthly Procurement vs Sales */}
        <div className="xl:col-span-7 bg-white border border-[#E2E8E5] rounded-lg p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
            <div>
              <h2 className="text-sm font-bold text-[#111C17]">Monthly Trade Overview</h2>
              <p className="text-xs text-[#5B6E65] mt-0.5">
                Input procurement outlay compared against produce sales orders
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-[#5B6E65]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#0B3224]" />
                Sales Revenue
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#7BA896]" />
                Input Procurement
              </span>
            </div>
          </div>

          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyCashflow} margin={{ top: 4, right: 8, left: 0, bottom: 0 }} barGap={4}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EBF0ED" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 12, fill: '#5B6E65' }}
                  axisLine={{ stroke: '#E2E8E5' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v: number) => formatINRCompact(v)}
                  tick={{ fontSize: 11, fill: '#5B6E65' }}
                  axisLine={false}
                  tickLine={false}
                  width={64}
                />
                <Tooltip
                  formatter={(value, name) => [
                    formatINR(Number(value ?? 0)),
                    name === 'sales' ? 'Sales Revenue' : 'Input Procurement',
                  ]}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E8E5',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="sales" fill="#0B3224" radius={[4, 4, 0, 0]} maxBarSize={28} />
                <Bar dataKey="procurement" fill="#7BA896" radius={[4, 4, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Crop-wise Acreage */}
        <div className="xl:col-span-5 bg-white border border-[#E2E8E5] rounded-lg p-5">
          <div className="flex items-baseline justify-between gap-2 mb-5">
            <div>
              <h2 className="text-sm font-bold text-[#111C17]">Acreage by Crop</h2>
              <p className="text-xs text-[#5B6E65] mt-0.5">Active Kharif &amp; Rabi plots in acres</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('crops')}
              className="text-xs font-semibold text-[#114734] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              View Crops
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={cropDistribution}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 4, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#EBF0ED" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11, fill: '#5B6E65' }}
                  axisLine={{ stroke: '#E2E8E5' }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="crop"
                  tick={{ fontSize: 12, fill: '#111C17' }}
                  axisLine={false}
                  tickLine={false}
                  width={102}
                />
                <Tooltip
                  formatter={(value) => [`${value ?? 0} acres`, 'Cultivated Area']}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E8E5',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="acres" fill="#175E45" radius={[0, 4, 4, 0]} barSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Operational Lists */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Recent Sales Orders */}
        <div className="xl:col-span-7 bg-white border border-[#E2E8E5] rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E8E5] flex items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-bold text-[#111C17]">Recent Sales Orders</h2>
              <p className="text-xs text-[#5B6E65] mt-0.5">Latest buyer dispatches linked to FPO farmers</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('sales')}
              className="text-xs font-semibold text-[#114734] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              All Orders
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8E5] bg-[#FAFBFB] text-xs font-semibold text-[#5B6E65]">
                  <th className="py-2.5 px-4">Order</th>
                  <th className="py-2.5 px-4">Buyer &amp; Farmer</th>
                  <th className="py-2.5 px-4">Crop</th>
                  <th className="py-2.5 px-4 text-right">Value</th>
                  <th className="py-2.5 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F0] text-sm">
                {recentOrders.map((order) => {
                  const buyer = getBuyerById(order.buyerId);
                  const farmer = getFarmerById(order.farmerId);
                  return (
                    <tr key={order.id} className="hover:bg-[#F9FBFA] transition-colors">
                      <td className="py-3 px-4 align-top">
                        <div className="font-mono text-xs font-semibold text-[#111C17]">{order.id}</div>
                        <div className="text-xs text-[#7B8E85] mt-0.5">{formatDate(order.orderDate)}</div>
                      </td>
                      <td className="py-3 px-4 align-top">
                        <div className="text-xs font-semibold text-[#111C17] truncate max-w-[200px]">
                          {buyer?.companyName || 'Unknown Buyer'}
                        </div>
                        {farmer ? (
                          <button
                            type="button"
                            onClick={() => onInspectFarmer(farmer.id)}
                            className="text-xs text-[#114734] hover:underline mt-0.5 text-left"
                          >
                            {farmer.fullName}
                          </button>
                        ) : (
                          <span className="text-xs text-[#7B8E85]">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 align-top">
                        <div className="text-xs font-medium text-[#111C17]">{order.cropName}</div>
                        <div className="text-xs text-[#5B6E65] font-mono tabular-nums mt-0.5">
                          {order.quantityQtl} qtl
                        </div>
                      </td>
                      <td className="py-3 px-4 align-top text-right font-mono text-xs font-semibold text-[#111C17] tabular-nums">
                        {formatINR(order.totalValue)}
                      </td>
                      <td className="py-3 px-4 align-top">
                        <StatusText value={order.orderStatus} />
                        <div className="text-[11px] text-[#7B8E85] mt-0.5">{order.paymentStatus}</div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Open Support Tickets */}
        <div className="xl:col-span-5 bg-white border border-[#E2E8E5] rounded-lg overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[#E2E8E5] flex items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-bold text-[#111C17]">Active Farmer Support</h2>
              <p className="text-xs text-[#5B6E65] mt-0.5">Open agronomy &amp; credit assistance requests</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('support')}
              className="text-xs font-semibold text-[#114734] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              Support Queue
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-[#EEF2F0] flex-1">
            {openSupport.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#5B6E65]">
                All farmer support cases are resolved.
              </div>
            ) : (
              openSupport.map((ticket) => {
                const farmer = getFarmerById(ticket.farmerId);
                return (
                  <div key={ticket.id} className="px-5 py-3.5 hover:bg-[#F9FBFA] transition-colors">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#111C17] leading-snug">
                          {ticket.subject}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#5B6E65] mt-1">
                          {farmer && (
                            <button
                              type="button"
                              onClick={() => onInspectFarmer(farmer.id)}
                              className="text-[#114734] font-medium hover:underline"
                            >
                              {farmer.fullName}
                            </button>
                          )}
                          <span aria-hidden="true">·</span>
                          <span>{ticket.category}</span>
                          <span aria-hidden="true">·</span>
                          <StatusText value={ticket.priority} />
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          updateSupportTicket({
                            ...ticket,
                            status: 'Resolved',
                            resolutionNotes:
                              ticket.resolutionNotes || 'Resolved by FPO field officer from dashboard.',
                          })
                        }
                        className="px-2.5 py-1 text-xs font-medium text-[#114734] bg-[#EEF5F2] hover:bg-[#DCECE5] rounded-md transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                        title="Mark ticket as resolved"
                      >
                        <Check className="w-3 h-3" />
                        Resolve
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
