import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Printer } from 'lucide-react';
import { useCrm } from '../../context/CrmContext';
import { CropSeason, InputCategory, PaymentStatus } from '../../types/crm';
import { exportToCsv, formatINR, formatINRCompact, formatNumber } from '../../utils/format';
import { INPUT_CLASS, KpiCard } from '../ui/SharedUI';

interface ReportsModuleProps {
  onInspectFarmer: (farmerId: string) => void;
}

const SEASONS: CropSeason[] = ['Kharif 2026', 'Rabi 2025-26', 'Zaid 2026'];
const INPUT_CATEGORIES: InputCategory[] = ['Seeds', 'Fertilizer', 'Pesticide', 'Bio-Input', 'Equipment'];
const PAYMENT_STATUSES: PaymentStatus[] = ['Paid', 'Partial', 'Unpaid'];

export function ReportsModule({ onInspectFarmer }: ReportsModuleProps) {
  const { data } = useCrm();

  const [reportTab, setReportTab] = useState<'crop_farmer' | 'procurement_sales'>('crop_farmer');

  // Filters for Report 1: Crop & Farmer
  const [seasonFilter, setSeasonFilter] = useState<string>('All');
  const [villageFilter, setVillageFilter] = useState<string>('All');

  // Filters for Report 2: Procurement & Sales
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [paymentFilter, setPaymentFilter] = useState<string>('All');

  const villages = useMemo(
    () => Array.from(new Set(data.farmers.map((f) => f.village))).sort(),
    [data.farmers]
  );

  /* ---------------------------------------------------------------------- */
  /*  REPORT 1: Crop & Farmer Dynamic Aggregations                          */
  /* ---------------------------------------------------------------------- */
  const cropFarmerReport = useMemo(() => {
    const matchingFarmers = data.farmers.filter(
      (f) => villageFilter === 'All' || f.village === villageFilter
    );
    const matchingFarmerIds = new Set(matchingFarmers.map((f) => f.id));

    const matchingCrops = data.crops.filter((c) => {
      if (!matchingFarmerIds.has(c.farmerId)) return false;
      if (seasonFilter !== 'All' && c.season !== seasonFilter) return false;
      return true;
    });

    const totalLand = matchingFarmers.reduce((s, f) => s + f.landAcres, 0);
    const totalCropAcres = matchingCrops.reduce((s, c) => s + c.acreage, 0);
    const totalEstYield = matchingCrops.reduce((s, c) => s + c.expectedYieldQtl, 0);
    const totalActualYield = matchingCrops.reduce((s, c) => s + c.actualYieldQtl, 0);
    const harvestedPlots = matchingCrops.filter((c) => c.stage === 'Harvested').length;

    // Village breakdown
    const villageMap = new Map<
      string,
      { village: string; farmers: number; landAcres: number; cropAcres: number }
    >();
    for (const f of matchingFarmers) {
      const curr = villageMap.get(f.village) || {
        village: f.village,
        farmers: 0,
        landAcres: 0,
        cropAcres: 0,
      };
      curr.farmers += 1;
      curr.landAcres = Number((curr.landAcres + f.landAcres).toFixed(1));
      villageMap.set(f.village, curr);
    }
    for (const c of matchingCrops) {
      const f = matchingFarmers.find((item) => item.id === c.farmerId);
      if (!f) continue;
      const curr = villageMap.get(f.village);
      if (curr) curr.cropAcres = Number((curr.cropAcres + c.acreage).toFixed(1));
    }
    const villageChart = Array.from(villageMap.values()).sort((a, b) => b.landAcres - a.landAcres);

    // Crop-wise performance table
    const cropMap = new Map<
      string,
      {
        cropName: string;
        plots: number;
        farmerIds: Set<string>;
        acres: number;
        estYield: number;
        actualYield: number;
        harvestedCount: number;
        alerts: number;
      }
    >();
    for (const c of matchingCrops) {
      const curr = cropMap.get(c.cropName) || {
        cropName: c.cropName,
        plots: 0,
        farmerIds: new Set<string>(),
        acres: 0,
        estYield: 0,
        actualYield: 0,
        harvestedCount: 0,
        alerts: 0,
      };
      curr.plots += 1;
      curr.farmerIds.add(c.farmerId);
      curr.acres = Number((curr.acres + c.acreage).toFixed(1));
      curr.estYield += c.expectedYieldQtl;
      curr.actualYield += c.actualYieldQtl;
      if (c.stage === 'Harvested') curr.harvestedCount += 1;
      if (c.healthStatus === 'Pest Alert') curr.alerts += 1;
      cropMap.set(c.cropName, curr);
    }

    const cropTable = Array.from(cropMap.values())
      .map((row) => ({
        cropName: row.cropName,
        plots: row.plots,
        farmers: row.farmerIds.size,
        acres: row.acres,
        estYield: row.estYield,
        actualYield: row.actualYield,
        harvestPct: row.plots > 0 ? Math.round((row.harvestedCount / row.plots) * 100) : 0,
        alerts: row.alerts,
      }))
      .sort((a, b) => b.acres - a.acres);

    return {
      matchingFarmers,
      matchingCrops,
      totalLand,
      totalCropAcres,
      totalEstYield,
      totalActualYield,
      harvestedPlots,
      villageChart,
      cropTable,
    };
  }, [data.farmers, data.crops, villageFilter, seasonFilter]);

  /* ---------------------------------------------------------------------- */
  /*  REPORT 2: Procurement & Sales Dynamic Aggregations                    */
  /* ---------------------------------------------------------------------- */
  const procurementSalesReport = useMemo(() => {
    const validProcurements = data.procurements.filter((p) => {
      if (p.deliveryStatus === 'Cancelled') return false;
      if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;
      return true;
    });

    const validSales = data.salesOrders.filter((s) => {
      if (s.orderStatus === 'Cancelled') return false;
      if (paymentFilter !== 'All' && s.paymentStatus !== paymentFilter) return false;
      return true;
    });

    const totalProcurement = validProcurements.reduce((sum, p) => sum + p.totalAmount, 0);
    const totalSales = validSales.reduce((sum, s) => sum + s.totalValue, 0);
    const paidSales = validSales
      .filter((s) => s.paymentStatus === 'Paid')
      .reduce((sum, s) => sum + s.totalValue, 0);
    const partialSales = validSales
      .filter((s) => s.paymentStatus === 'Partial')
      .reduce((sum, s) => sum + s.totalValue, 0);
    const realizationPct = totalSales > 0 ? Math.round((paidSales / totalSales) * 100) : 0;

    // Spend by input category
    const catMap = new Map<string, { category: string; spend: number; orders: number }>();
    for (const p of validProcurements) {
      const curr = catMap.get(p.category) || { category: p.category, spend: 0, orders: 0 };
      curr.spend += p.totalAmount;
      curr.orders += 1;
      catMap.set(p.category, curr);
    }
    const categoryChart = Array.from(catMap.values()).sort((a, b) => b.spend - a.spend);

    // Buyer sales summary
    const buyerMap = new Map<
      string,
      {
        buyerId: string;
        companyName: string;
        city: string;
        orders: number;
        qtyQtl: number;
        grossValue: number;
        paidValue: number;
        pendingValue: number;
      }
    >();
    for (const s of validSales) {
      const b = data.buyers.find((item) => item.id === s.buyerId);
      const curr = buyerMap.get(s.buyerId) || {
        buyerId: s.buyerId,
        companyName: b?.companyName || s.buyerId,
        city: b?.city || '—',
        orders: 0,
        qtyQtl: 0,
        grossValue: 0,
        paidValue: 0,
        pendingValue: 0,
      };
      curr.orders += 1;
      curr.qtyQtl += s.quantityQtl;
      curr.grossValue += s.totalValue;
      if (s.paymentStatus === 'Paid') {
        curr.paidValue += s.totalValue;
      } else {
        curr.pendingValue += s.totalValue;
      }
      buyerMap.set(s.buyerId, curr);
    }
    const buyerLedger = Array.from(buyerMap.values()).sort((a, b) => b.grossValue - a.grossValue);

    // Farmer-wise Input vs. Sales Settlement Ledger
    const farmerSettlement = data.farmers
      .map((f) => {
        const inputSpend = validProcurements
          .filter((p) => p.farmerId === f.id)
          .reduce((sum, p) => sum + p.totalAmount, 0);
        const fpoCreditInputs = validProcurements
          .filter((p) => p.farmerId === f.id && p.paymentMode === 'FPO Credit')
          .reduce((sum, p) => sum + p.totalAmount, 0);
        const salesTotal = validSales
          .filter((s) => s.farmerId === f.id)
          .reduce((sum, s) => sum + s.totalValue, 0);
        return {
          farmerId: f.id,
          farmerName: f.fullName,
          village: f.village,
          inputSpend,
          fpoCreditInputs,
          salesTotal,
          netPayable: salesTotal - fpoCreditInputs,
        };
      })
      .filter((row) => row.inputSpend > 0 || row.salesTotal > 0)
      .sort((a, b) => b.salesTotal - a.salesTotal);

    return {
      totalProcurement,
      totalSales,
      paidSales,
      partialSales,
      realizationPct,
      netTradeSurplus: totalSales - totalProcurement,
      categoryChart,
      buyerLedger,
      farmerSettlement,
      validProcurementsCount: validProcurements.length,
      validSalesCount: validSales.length,
    };
  }, [data.procurements, data.salesOrders, data.buyers, data.farmers, categoryFilter, paymentFilter]);

  const handleExportReport = () => {
    if (reportTab === 'crop_farmer') {
      exportToCsv(
        'farmer360-crop-farmer-report.csv',
        [
          'Crop',
          'Plots',
          'Farmers',
          'Total Acres',
          'Estimated Yield (qtl)',
          'Actual Harvested (qtl)',
          'Harvested %',
          'Pest Alerts',
        ],
        cropFarmerReport.cropTable.map((r) => [
          r.cropName,
          r.plots,
          r.farmers,
          r.acres,
          r.estYield,
          r.actualYield,
          `${r.harvestPct}%`,
          r.alerts,
        ])
      );
    } else {
      exportToCsv(
        'farmer360-procurement-sales-report.csv',
        [
          'Farmer ID',
          'Farmer Name',
          'Village',
          'Total Input Spend (INR)',
          'FPO Credit Inputs (INR)',
          'Gross Produce Sales (INR)',
          'Net Settlement Payable (INR)',
        ],
        procurementSalesReport.farmerSettlement.map((r) => [
          r.farmerId,
          r.farmerName,
          r.village,
          r.inputSpend,
          r.fpoCreditInputs,
          r.salesTotal,
          r.netPayable,
        ])
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* Report Switcher & Dynamic Filters */}
      <div className="bg-white border border-[#E2E8E5] rounded-lg p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3 no-print">
        <div className="inline-flex items-center p-1 bg-[#F1F5F3] rounded-lg self-start" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={reportTab === 'crop_farmer'}
            onClick={() => setReportTab('crop_farmer')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              reportTab === 'crop_farmer'
                ? 'bg-white text-[#111C17] shadow-xs'
                : 'text-[#5B6E65] hover:text-[#111C17]'
            }`}
          >
            Crop &amp; Farmer Report
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={reportTab === 'procurement_sales'}
            onClick={() => setReportTab('procurement_sales')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              reportTab === 'procurement_sales'
                ? 'bg-white text-[#111C17] shadow-xs'
                : 'text-[#5B6E65] hover:text-[#111C17]'
            }`}
          >
            Procurement &amp; Sales Report
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {reportTab === 'crop_farmer' ? (
            <>
              <select
                value={seasonFilter}
                onChange={(e) => setSeasonFilter(e.target.value)}
                className={`${INPUT_CLASS} w-40`}
                aria-label="Filter report by season"
              >
                <option value="All">All Seasons</option>
                {SEASONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <select
                value={villageFilter}
                onChange={(e) => setVillageFilter(e.target.value)}
                className={`${INPUT_CLASS} w-40`}
                aria-label="Filter report by village"
              >
                <option value="All">All Villages</option>
                {villages.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </>
          ) : (
            <>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className={`${INPUT_CLASS} w-40`}
                aria-label="Filter report by input category"
              >
                <option value="All">All Input Categories</option>
                {INPUT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={paymentFilter}
                onChange={(e) => setPaymentFilter(e.target.value)}
                className={`${INPUT_CLASS} w-40`}
                aria-label="Filter report by payment status"
              >
                <option value="All">All Payment Statuses</option>
                {PAYMENT_STATUSES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </>
          )}

          <button
            type="button"
            onClick={handleExportReport}
            className="px-3 py-2 text-xs font-medium text-[#33453D] bg-white border border-[#D4DDD8] rounded-lg hover:bg-[#F6F8F7] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3 py-2 text-xs font-medium text-[#33453D] bg-white border border-[#D4DDD8] rounded-lg hover:bg-[#F6F8F7] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            Print
          </button>
        </div>
      </div>

      {/* ================================================================== */}
      {/*  REPORT 1: CROP & FARMER REPORT                                    */}
      {/* ================================================================== */}
      {reportTab === 'crop_farmer' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <KpiCard
              label="Farmers in Scope"
              value={formatNumber(cropFarmerReport.matchingFarmers.length)}
              detail={`${formatNumber(cropFarmerReport.totalLand, 1)} registered acres`}
              secondaryDetail={
                cropFarmerReport.matchingFarmers.length > 0
                  ? `Avg ${(cropFarmerReport.totalLand / cropFarmerReport.matchingFarmers.length).toFixed(1)} ac`
                  : undefined
              }
            />
            <KpiCard
              label="Cultivated Crop Plots"
              value={`${formatNumber(cropFarmerReport.totalCropAcres, 1)} ac`}
              detail={`${cropFarmerReport.matchingCrops.length} tracked plots`}
              secondaryDetail={`${cropFarmerReport.harvestedPlots} harvested`}
            />
            <KpiCard
              label="Estimated Output"
              value={`${formatNumber(cropFarmerReport.totalEstYield)} qtl`}
              detail="Projected across filtered plots"
            />
            <KpiCard
              label="Recorded Harvest Output"
              value={`${formatNumber(cropFarmerReport.totalActualYield)} qtl`}
              detail="Weighed at FPO collection centres"
              secondaryDetail={
                cropFarmerReport.totalEstYield > 0
                  ? `${Math.round((cropFarmerReport.totalActualYield / cropFarmerReport.totalEstYield) * 100)}% realized`
                  : undefined
              }
            />
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <div className="bg-white border border-[#E2E8E5] rounded-lg p-5">
              <h2 className="text-sm font-bold text-[#111C17]">Village-wise Landholding &amp; Cultivated Area</h2>
              <p className="text-xs text-[#5B6E65] mt-0.5 mb-4">
                Registered member acres vs. active tracked crop acreage
              </p>
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={cropFarmerReport.villageChart} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EBF0ED" vertical={false} />
                    <XAxis dataKey="village" tick={{ fontSize: 11, fill: '#5B6E65' }} axisLine={{ stroke: '#E2E8E5' }} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: '#5B6E65' }} axisLine={false} tickLine={false} width={44} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#E2E8E5', borderRadius: '8px', fontSize: '12px' }}
                    />
                    <Bar dataKey="landAcres" name="Registered Land (ac)" fill="#0B3224" radius={[4, 4, 0, 0]} maxBarSize={24} />
                    <Bar dataKey="cropAcres" name="Tracked Crop Area (ac)" fill="#7BA896" radius={[4, 4, 0, 0]} maxBarSize={24} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white border border-[#E2E8E5] rounded-lg p-5">
              <h2 className="text-sm font-bold text-[#111C17]">Crop Yield: Estimated vs. Harvested (qtl)</h2>
              <p className="text-xs text-[#5B6E65] mt-0.5 mb-4">
                Live production comparison grouped by commodity
              </p>
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={cropFarmerReport.cropTable} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EBF0ED" vertical={false} />
                    <XAxis dataKey="cropName" tick={{ fontSize: 11, fill: '#5B6E65' }} axisLine={{ stroke: '#E2E8E5' }} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: '#5B6E65' }} axisLine={false} tickLine={false} width={48} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#E2E8E5', borderRadius: '8px', fontSize: '12px' }}
                    />
                    <Bar dataKey="estYield" name="Est. Yield (qtl)" fill="#7BA896" radius={[4, 4, 0, 0]} maxBarSize={24} />
                    <Bar dataKey="actualYield" name="Actual Harvested (qtl)" fill="#0B3224" radius={[4, 4, 0, 0]} maxBarSize={24} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Crop Aggregation Table */}
          <div className="bg-white border border-[#E2E8E5] rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2E8E5]">
              <h2 className="text-sm font-bold text-[#111C17]">Crop Performance Summary</h2>
              <p className="text-xs text-[#5B6E65] mt-0.5">
                Aggregated live from Farmer Management and Crop Management records
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E8E5] bg-[#FAFBFB] text-xs font-semibold text-[#5B6E65]">
                    <th className="py-3 px-4">Crop</th>
                    <th className="py-3 px-4 text-right">Farmers</th>
                    <th className="py-3 px-4 text-right">Plots</th>
                    <th className="py-3 px-4 text-right">Area (ac)</th>
                    <th className="py-3 px-4 text-right">Est. Yield (qtl)</th>
                    <th className="py-3 px-4 text-right">Harvested (qtl)</th>
                    <th className="py-3 px-4 text-right">Completion</th>
                    <th className="py-3 px-4 text-right">Pest Alerts</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F0] text-sm">
                  {cropFarmerReport.cropTable.map((row) => (
                    <tr key={row.cropName} className="hover:bg-[#F9FBFA]">
                      <td className="py-3 px-4 font-semibold text-[#111C17]">{row.cropName}</td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">{row.farmers}</td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">{row.plots}</td>
                      <td className="py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums">
                        {formatNumber(row.acres, 1)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                        {formatNumber(row.estYield)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs font-semibold text-[#146C43] tabular-nums">
                        {formatNumber(row.actualYield)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">{row.harvestPct}%</td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                        <span className={row.alerts > 0 ? 'text-[#B91C1C] font-semibold' : 'text-[#7B8E85]'}>
                          {row.alerts}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/*  REPORT 2: PROCUREMENT & SALES REPORT                              */}
      {/* ================================================================== */}
      {reportTab === 'procurement_sales' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <KpiCard
              label="Total Input Procurement"
              value={formatINRCompact(procurementSalesReport.totalProcurement)}
              detail={`${procurementSalesReport.validProcurementsCount} active orders`}
            />
            <KpiCard
              label="Gross Produce Sales"
              value={formatINRCompact(procurementSalesReport.totalSales)}
              detail={`${procurementSalesReport.validSalesCount} active orders`}
            />
            <KpiCard
              label="Realized (Paid) Sales"
              value={formatINRCompact(procurementSalesReport.paidSales)}
              detail={`Partial orders: ${formatINRCompact(procurementSalesReport.partialSales)}`}
              secondaryDetail={`${procurementSalesReport.realizationPct}%`}
            />
            <KpiCard
              label="Net FPO Trade Surplus"
              value={formatINRCompact(procurementSalesReport.netTradeSurplus)}
              detail="Gross sales minus input procurement"
            />
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <div className="bg-white border border-[#E2E8E5] rounded-lg p-5">
              <h2 className="text-sm font-bold text-[#111C17]">Input Spend by Category (₹)</h2>
              <p className="text-xs text-[#5B6E65] mt-0.5 mb-4">
                Agri-input procurement breakdown across FPO farmers
              </p>
              <div className="h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={procurementSalesReport.categoryChart}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 4, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#EBF0ED" horizontal={false} />
                    <XAxis
                      type="number"
                      tickFormatter={(v: number) => formatINRCompact(v)}
                      tick={{ fontSize: 11, fill: '#5B6E65' }}
                      axisLine={{ stroke: '#E2E8E5' }}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="category"
                      tick={{ fontSize: 12, fill: '#111C17' }}
                      axisLine={false}
                      tickLine={false}
                      width={86}
                    />
                    <Tooltip
                      formatter={(val) => [formatINR(Number(val ?? 0)), 'Input Spend']}
                      contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#E2E8E5', borderRadius: '8px', fontSize: '12px' }}
                    />
                    <Bar dataKey="spend" fill="#175E45" radius={[0, 4, 4, 0]} barSize={20} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white border border-[#E2E8E5] rounded-lg p-5">
              <h2 className="text-sm font-bold text-[#111C17]">Top Buyers by Sales Revenue (₹)</h2>
              <p className="text-xs text-[#5B6E65] mt-0.5 mb-4">
                Institutional, processor, retail, and export buyer contribution
              </p>
              <div className="h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={procurementSalesReport.buyerLedger.slice(0, 6)}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 4, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#EBF0ED" horizontal={false} />
                    <XAxis
                      type="number"
                      tickFormatter={(v: number) => formatINRCompact(v)}
                      tick={{ fontSize: 11, fill: '#5B6E65' }}
                      axisLine={{ stroke: '#E2E8E5' }}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="companyName"
                      tick={{ fontSize: 11, fill: '#111C17' }}
                      axisLine={false}
                      tickLine={false}
                      width={148}
                      tickFormatter={(val: string) => (val.length > 22 ? `${val.slice(0, 21)}…` : val)}
                    />
                    <Tooltip
                      formatter={(val) => [formatINR(Number(val ?? 0)), 'Sales Value']}
                      contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#E2E8E5', borderRadius: '8px', fontSize: '12px' }}
                    />
                    <Bar dataKey="grossValue" fill="#0B3224" radius={[0, 4, 4, 0]} barSize={20} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Buyer Realization Ledger */}
          <div className="bg-white border border-[#E2E8E5] rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2E8E5]">
              <h2 className="text-sm font-bold text-[#111C17]">Buyer-wise Sales &amp; Payment Realization</h2>
              <p className="text-xs text-[#5B6E65] mt-0.5">
                Live breakdown of buyer order volume, paid receipts, and outstanding receivables
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E8E5] bg-[#FAFBFB] text-xs font-semibold text-[#5B6E65]">
                    <th className="py-3 px-4">Buyer Organization</th>
                    <th className="py-3 px-4">City</th>
                    <th className="py-3 px-4 text-right">Orders</th>
                    <th className="py-3 px-4 text-right">Qty (qtl)</th>
                    <th className="py-3 px-4 text-right">Gross Value</th>
                    <th className="py-3 px-4 text-right">Paid</th>
                    <th className="py-3 px-4 text-right">Unpaid / Partial</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F0] text-sm">
                  {procurementSalesReport.buyerLedger.map((b) => (
                    <tr key={b.buyerId} className="hover:bg-[#F9FBFA]">
                      <td className="py-3 px-4 font-semibold text-[#111C17]">{b.companyName}</td>
                      <td className="py-3 px-4 text-xs text-[#5B6E65]">{b.city}</td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">{b.orders}</td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                        {formatNumber(b.qtyQtl)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums">
                        {formatINR(b.grossValue)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-[#146C43] tabular-nums">
                        {formatINR(b.paidValue)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-[#B45309] tabular-nums">
                        {formatINR(b.pendingValue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Farmer Input Credit vs Produce Sales Settlement Ledger */}
          <div className="bg-white border border-[#E2E8E5] rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2E8E5]">
              <h2 className="text-sm font-bold text-[#111C17]">Farmer Input Credit &amp; Produce Settlement Ledger</h2>
              <p className="text-xs text-[#5B6E65] mt-0.5">
                Cross-module reconciliation showing net payable after deducting FPO credit inputs
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E8E5] bg-[#FAFBFB] text-xs font-semibold text-[#5B6E65]">
                    <th className="py-3 px-4">Farmer</th>
                    <th className="py-3 px-4">Village</th>
                    <th className="py-3 px-4 text-right">Total Input Spend</th>
                    <th className="py-3 px-4 text-right">FPO Credit Deductible</th>
                    <th className="py-3 px-4 text-right">Produce Sales</th>
                    <th className="py-3 px-4 text-right">Net Settlement Payable</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F0] text-sm">
                  {procurementSalesReport.farmerSettlement.map((row) => (
                    <tr key={row.farmerId} className="hover:bg-[#F9FBFA]">
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => onInspectFarmer(row.farmerId)}
                          className="text-xs font-semibold text-[#114734] hover:underline text-left"
                        >
                          {row.farmerName}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#5B6E65]">{row.village}</td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                        {formatINR(row.inputSpend)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-[#B45309] tabular-nums">
                        {formatINR(row.fpoCreditInputs)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs font-semibold text-[#111C17] tabular-nums">
                        {formatINR(row.salesTotal)}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono text-xs font-bold tabular-nums ${
                          row.netPayable >= 0 ? 'text-[#146C43]' : 'text-[#B91C1C]'
                        }`}
                      >
                        {formatINR(row.netPayable)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
