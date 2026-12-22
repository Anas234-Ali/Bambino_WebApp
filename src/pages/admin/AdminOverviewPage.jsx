import { useMemo, useState } from 'react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faBoxOpen,
  faChartPie,
  faCheckCircle,
  faClipboardList,
  faClock,
  faCoins,
  faPercent,
  faSackDollar,
  faTicket,
  faUsers,
  faXmarkCircle,
} from '@fortawesome/free-solid-svg-icons';
import { useStore } from '../../context/StoreContext';
import { useTheme } from '../../context/ThemeContext';
import { formatPrice } from '../../utils/formatters';
import { normalizeCouponCode } from '../../services/couponService';

const DATE_PRESETS = [
  { id: 'all', label: 'كل الأوقات' },
  { id: 'today', label: 'اليوم' },
  { id: 'yesterday', label: 'أمس' },
  { id: 'last7', label: 'آخر 7 أيام' },
  { id: 'last30', label: 'آخر 30 يوم' },
  { id: 'thisMonth', label: 'هذا الشهر' },
  { id: 'lastMonth', label: 'الشهر الماضي' },
  { id: 'thisYear', label: 'هذا العام' },
  { id: 'custom', label: 'فترة مخصصة' },
];

function KpiCard({ icon, label, value, sub, accent = 'pink' }) {
  const tone =
    accent === 'emerald'
      ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400'
      : accent === 'amber'
      ? 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400'
      : accent === 'rose'
      ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400'
      : accent === 'sky'
      ? 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400'
      : 'bg-brand-blush text-brand-pink dark:bg-brand-pink/20 dark:text-brand-rose';

  return (
    <div className="boutique-card p-4 sm:p-5 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-[11px] sm:text-xs font-medium text-ink-muted dark:text-ink-darkMuted truncate">{label}</p>
        <p className="font-heading font-extrabold text-xl sm:text-2xl text-ink dark:text-ink-dark mt-1 tabular-nums">
          {value}
        </p>
        {sub && <p className="text-[11px] text-ink-soft dark:text-ink-darkMuted mt-0.5 tabular-nums">{sub}</p>}
      </div>
      <span className={`w-10 h-10 sm:w-11 sm:h-11 rounded-2xl flex items-center justify-center text-base sm:text-lg shrink-0 ${tone}`}>
        <FontAwesomeIcon icon={icon} />
      </span>
    </div>
  );
}

function getDateRange(preset, customStart, customEnd) {
  const now = new Date();
  const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0).getTime();
  const endOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999).getTime();

  if (preset === 'today') return [startOfDay(now), endOfDay(now)];
  if (preset === 'yesterday') {
    const y = new Date(now);
    y.setDate(now.getDate() - 1);
    return [startOfDay(y), endOfDay(y)];
  }
  if (preset === 'last7') {
    const d = new Date(now);
    d.setDate(now.getDate() - 6);
    return [startOfDay(d), endOfDay(now)];
  }
  if (preset === 'last30') {
    const d = new Date(now);
    d.setDate(now.getDate() - 29);
    return [startOfDay(d), endOfDay(now)];
  }
  if (preset === 'thisMonth') {
    return [new Date(now.getFullYear(), now.getMonth(), 1).getTime(), endOfDay(now)];
  }
  if (preset === 'lastMonth') {
    return [
      new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime(),
      new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999).getTime(),
    ];
  }
  if (preset === 'thisYear') {
    return [new Date(now.getFullYear(), 0, 1).getTime(), endOfDay(now)];
  }
  if (preset === 'custom') {
    const s = customStart ? new Date(`${customStart}T00:00:00`).getTime() : null;
    const e = customEnd ? new Date(`${customEnd}T23:59:59`).getTime() : null;
    return [s, e];
  }
  return [null, null];
}

export default function AdminOverviewPage() {
  const { orders, products, categories, customers, orderStatuses } = useStore();
  const { isDark } = useTheme();
  const [preset, setPreset] = useState('all');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [productSort, setProductSort] = useState('mostSold');

  const filteredOrders = useMemo(() => {
    const [startTs, endTs] = getDateRange(preset, customStart, customEnd);
    return orders.filter((o) => {
      const refDate = o.status === 'completed' ? (o.completedAt || o.createdAt) : o.createdAt;
      const ts = new Date(refDate || 0).getTime();
      if (startTs != null && ts < startTs) return false;
      if (endTs != null && ts > endTs) return false;
      return true;
    });
  }, [orders, preset, customStart, customEnd]);

  const analytics = useMemo(() => {
    // STRICT RULE: Only orders with status === 'completed' contribute to realized revenue & profit
    const completedOrders = filteredOrders.filter((o) => o.status === 'completed');
    const cancelledOrders = filteredOrders.filter((o) => o.status === 'cancelled');
    const pendingOrders = filteredOrders.filter(
      (o) => o.status !== 'completed' && o.status !== 'cancelled'
    );

    const totalRevenue = completedOrders.reduce((s, o) => s + Number(o.total || 0), 0);
    const totalCost = completedOrders.reduce((s, o) => s + Number(o.costTotal || 0), 0);
    const totalProfit = totalRevenue - totalCost;
    const totalDiscounts = completedOrders.reduce((s, o) => s + Number(o.discountTotal || 0), 0);
    const totalCouponUses = completedOrders.filter((o) => !!o.couponCode).length;
    const avgOrderValue = completedOrders.length > 0 ? Math.round(totalRevenue / completedOrders.length) : 0;

    let totalProductsSold = 0;
    const byProduct = {};
    const byCoupon = {};
    const byDate = {};

    completedOrders.forEach((o) => {
      const orderNet = Number(o.total || 0);
      const orderCost = Number(o.costTotal || 0);
      const dateKey = String(o.completedAt || o.createdAt || '').slice(0, 10) || 'غير محدد';
      if (!byDate[dateKey]) byDate[dateKey] = { label: dateKey, revenue: 0, profit: 0 };
      byDate[dateKey].revenue += orderNet;
      byDate[dateKey].profit += orderNet - orderCost;

      if (o.couponCode) {
        const ck = normalizeCouponCode(o.couponCode);
        if (!byCoupon[ck]) {
          byCoupon[ck] = { code: ck, uses: 0, discounts: 0, revenue: 0, profit: 0, customers: new Set() };
        }
        byCoupon[ck].uses += 1;
        byCoupon[ck].discounts += Number(o.couponDiscount || 0);
        byCoupon[ck].revenue += orderNet;
        byCoupon[ck].profit += orderNet - orderCost;
        if (o.customerPhone) byCoupon[ck].customers.add(o.customerPhone);
      }

      const orderSubtotal = Number(o.subtotal || o.itemsSubtotal || 0) || 1;
      const couponDiscountOrder = Number(o.couponDiscount || 0);

      (o.items || []).forEach((item) => {
        const qty = Number(item.quantity || 0);
        totalProductsSold += qty;
        const gross = Number(item.unitPrice || 0) * qty;
        const share = gross / orderSubtotal;
        const allocatedCoupon = couponDiscountOrder * share;
        const itemNetRevenue = Math.max(0, gross - allocatedCoupon);
        const itemCost = Number(item.costPrice || 0) * qty;
        const itemProfit = itemNetRevenue - itemCost;

        if (!byProduct[item.productId]) {
          const metaProd = products.find((p) => p.id === item.productId);
          const metaCat = categories.find((c) => c.id === (item.categoryId || metaProd?.categoryId));
          byProduct[item.productId] = {
            productId: item.productId,
            name: item.name,
            image: item.image,
            categoryName: metaCat?.name || 'غير مصنف',
            sellingPrice: Number(item.unitPrice || metaProd?.originalPrice || 0),
            purchaseCost: Number(item.costPrice ?? metaProd?.costPrice ?? 0),
            qty: 0,
            orderIds: new Set(),
            revenue: 0,
            cost: 0,
            discounts: 0,
            profit: 0,
          };
        }
        byProduct[item.productId].qty += qty;
        byProduct[item.productId].orderIds.add(o.id);
        byProduct[item.productId].revenue += Math.round(itemNetRevenue);
        byProduct[item.productId].cost += Math.round(itemCost);
        byProduct[item.productId].discounts += Math.round(allocatedCoupon);
        byProduct[item.productId].profit += Math.round(itemProfit);
      });
    });

    const productStats = Object.values(byProduct).map((p) => ({
      ...p,
      ordersCount: p.orderIds.size,
      margin: p.revenue > 0 ? Math.round((p.profit / p.revenue) * 100) : 0,
    }));
    const bestSelling = [...productStats].sort((a, b) => b.qty - a.qty).slice(0, 5);
    const mostProfitable = [...productStats].sort((a, b) => b.profit - a.profit).slice(0, 5);
    const lowSelling = [...productStats].sort((a, b) => a.qty - b.qty).slice(0, 5);

    const statusCounts = {};
    filteredOrders.forEach((o) => {
      statusCounts[o.status] = (statusCounts[o.status] || 0) + 1;
    });
    const statusChart = Object.entries(statusCounts).map(([statusId, count]) => {
      const meta = orderStatuses.find((s) => s.id === statusId);
      return { name: meta?.arabicLabel || statusId, count };
    });

    const couponPerformance = Object.values(byCoupon)
      .map((c) => ({ ...c, uniqueCustomers: c.customers.size }))
      .sort((a, b) => b.uses - a.uses);
    const couponRevenue = couponPerformance.reduce((s, c) => s + Number(c.revenue || 0), 0);
    const couponProfit = couponPerformance.reduce((s, c) => s + Number(c.profit || 0), 0);

    const chartSeries = Object.values(byDate).sort((a, b) => a.label.localeCompare(b.label));

    return {
      completedCount: completedOrders.length,
      pendingCount: pendingOrders.length,
      cancelledCount: cancelledOrders.length,
      totalRevenue,
      totalCost,
      totalProfit,
      totalDiscounts,
      totalCouponUses,
      couponRevenue,
      couponProfit,
      avgOrderValue,
      totalProductsSold,
      productStats,
      bestSelling,
      mostProfitable,
      lowSelling,
      statusChart,
      couponPerformance,
      chartSeries,
    };
  }, [filteredOrders, orderStatuses, products, categories]);

  const axisColor = isDark ? '#BFAAB2' : '#8D8185';
  const gridColor = isDark ? '#382A32' : '#F2E7EA';

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="font-heading font-extrabold text-xl sm:text-2xl text-ink dark:text-ink-dark">
            تحليلات المبيعات والأرباح الحقيقية
          </h2>
          <p className="text-xs text-ink-muted dark:text-ink-darkMuted mt-0.5">
            تُحتسب الإيرادات والأرباح الرسمية من الطلبات <strong>المكتملة (Completed)</strong> فقط (بيانات LocalStorage المحلية).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select value={preset} onChange={(e) => setPreset(e.target.value)} className="boutique-input py-2 w-auto min-w-[140px] text-xs sm:text-sm">
            {DATE_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
          </select>
          {preset === 'custom' && (
            <>
              <input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} className="boutique-input py-2 w-auto text-xs" />
              <input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} className="boutique-input py-2 w-auto text-xs" />
            </>
          )}
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <KpiCard icon={faCoins} label="إجمالي الإيرادات (مكتملة)" value={formatPrice(analytics.totalRevenue)} sub={`متوسط الطلب: ${formatPrice(analytics.avgOrderValue)}`} />
        <KpiCard icon={faSackDollar} label="صافي الربح (مكتملة)" value={formatPrice(analytics.totalProfit)} sub={`التكلفة: ${formatPrice(analytics.totalCost)}`} accent={analytics.totalProfit >= 0 ? 'emerald' : 'rose'} />
        <KpiCard icon={faCheckCircle} label="الطلبات المكتملة" value={analytics.completedCount} sub={`منتجات مباعة: ${analytics.totalProductsSold}`} accent="emerald" />
        <KpiCard icon={faClock} label="قيد التنفيذ / المعلقة" value={analytics.pendingCount} sub={`لا تُحتسب في الأرباح بعد`} accent="amber" />
        <KpiCard icon={faXmarkCircle} label="الطلبات الملغاة" value={analytics.cancelledCount} accent="rose" />
        <KpiCard icon={faPercent} label="إجمالي الخصومات الممنوحة" value={formatPrice(analytics.totalDiscounts)} sub={`استخدام الكوبونات: ${analytics.totalCouponUses}`} accent="amber" />
        <KpiCard icon={faTicket} label="إيراد الكوبونات (مكتملة)" value={formatPrice(analytics.couponRevenue)} sub={`صافي ربح الكوبونات: ${formatPrice(analytics.couponProfit)}`} accent="sky" />
        <KpiCard icon={faUsers} label="إجمالي العملاء" value={customers.length} accent="sky" />
        <KpiCard icon={faBoxOpen} label="إجمالي المنتجات بالمتجر" value={products.length} sub={`منتهي المخزون: ${products.filter((p) => Number(p.stock) <= 0).length}`} />
      </div>

      {analytics.completedCount === 0 ? (
        <div className="boutique-card p-10 text-center space-y-2">
          <FontAwesomeIcon icon={faChartPie} className="text-4xl text-brand-rose mx-auto" />
          <h3 className="font-heading font-bold text-lg">لا توجد طلبات مكتملة في هذه الفترة</h3>
          <p className="text-xs text-ink-muted max-w-md mx-auto">
            تظهر الإيرادات وصافي الأرباح والرسوم البيانية بمجرد تحويل حالة أي طلب إلى <strong>مكتمل (Completed)</strong> من صفحة إدارة الطلبات.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            {/* Revenue & Profit Over Time */}
            <div className="xl:col-span-7 boutique-card p-4 sm:p-6">
              <h3 className="font-heading font-bold text-base sm:text-lg mb-4">الإيرادات وصافي الربح بمرور الوقت</h3>
              <div className="h-64 sm:h-72 w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={analytics.chartSeries} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#D90070" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#D90070" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="profitGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10B981" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                    <XAxis dataKey="label" stroke={axisColor} fontSize={11} />
                    <YAxis stroke={axisColor} fontSize={11} />
                    <Tooltip contentStyle={{ borderRadius: '14px', border: 'none', backgroundColor: isDark ? '#26121F' : '#FFFFFF', color: isDark ? '#FFF0F6' : '#321527' }} />
                    <Area type="monotone" dataKey="revenue" name="الإيرادات" stroke="#D90070" strokeWidth={2.5} fill="url(#salesGrad)" />
                    <Area type="monotone" dataKey="profit" name="الربح" stroke="#10B981" strokeWidth={2.5} fill="url(#profitGrad)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Order Status Distribution */}
            <div className="xl:col-span-5 boutique-card p-4 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-heading font-bold text-base sm:text-lg">توزيع حالات الطلبات</h3>
                <FontAwesomeIcon icon={faClipboardList} className="text-brand-pink" />
              </div>
              <div className="h-64 sm:h-72 w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.statusChart} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                    <XAxis dataKey="name" stroke={axisColor} fontSize={11} />
                    <YAxis stroke={axisColor} fontSize={11} allowDecimals={false} />
                    <Tooltip contentStyle={{ borderRadius: '14px', border: 'none', backgroundColor: isDark ? '#26121F' : '#FFFFFF', color: isDark ? '#FFF0F6' : '#321527' }} />
                    <Bar dataKey="count" name="عدد الطلبات" fill="#FF1493" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Best-Selling, Most Profitable & Least-Selling */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="boutique-card p-4 sm:p-5 space-y-3">
              <h3 className="font-heading font-bold text-base">الأكثر مبيعاً (بالكمية)</h3>
              <div className="space-y-2.5">
                {analytics.bestSelling.map((p) => (
                  <div key={p.productId} className="flex items-center gap-3 p-2.5 rounded-2xl bg-surface-warm/70 dark:bg-surface-darkElevated">
                    <img src={p.image} alt={p.name} className="w-11 h-11 rounded-xl object-contain bg-white p-0.5 shrink-0 border border-[#f3dbe6]" />
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-xs sm:text-sm truncate">{p.name}</p>
                      <p className="text-[11px] text-ink-muted tabular-nums">الكمية: {p.qty} • الإيراد: {formatPrice(p.revenue)}</p>
                    </div>
                    <span className="text-xs font-extrabold text-emerald-600 tabular-nums shrink-0">{formatPrice(p.profit)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="boutique-card p-4 sm:p-5 space-y-3">
              <h3 className="font-heading font-bold text-base">الأكثر ربحية</h3>
              <div className="space-y-2.5">
                {analytics.mostProfitable.map((p) => (
                  <div key={p.productId} className="flex items-center gap-3 p-2.5 rounded-2xl bg-surface-warm/70 dark:bg-surface-darkElevated">
                    <img src={p.image} alt={p.name} className="w-11 h-11 rounded-xl object-contain bg-white p-0.5 shrink-0 border border-[#f3dbe6]" />
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-xs sm:text-sm truncate">{p.name}</p>
                      <p className="text-[11px] text-ink-muted tabular-nums">الكمية: {p.qty} • الإيراد: {formatPrice(p.revenue)}</p>
                    </div>
                    <span className="text-xs font-extrabold text-emerald-600 tabular-nums shrink-0">{formatPrice(p.profit)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="boutique-card p-4 sm:p-5 space-y-3">
              <h3 className="font-heading font-bold text-base">الأقل مبيعاً (ضمن المكتملة)</h3>
              <div className="space-y-2.5">
                {analytics.lowSelling.map((p) => (
                  <div key={p.productId} className="flex items-center gap-3 p-2.5 rounded-2xl bg-surface-warm/70 dark:bg-surface-darkElevated">
                    <img src={p.image} alt={p.name} className="w-11 h-11 rounded-xl object-contain bg-white p-0.5 shrink-0 border border-[#f3dbe6]" />
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-xs sm:text-sm truncate">{p.name}</p>
                      <p className="text-[11px] text-ink-muted tabular-nums">الكمية: {p.qty} • الإيراد: {formatPrice(p.revenue)}</p>
                    </div>
                    <span className="text-xs font-extrabold text-amber-600 tabular-nums shrink-0">{formatPrice(p.profit)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Sortable Product-Level Sales Analytics Table */}
          {analytics.productStats.length > 0 && (
            <div className="boutique-card overflow-hidden">
              <div className="p-4 border-b border-[#efe3e6] dark:border-[#3d2e36] flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-heading font-bold text-base">تحليل أداء المنتجات التفصيلي (المكتملة فقط)</h3>
                <select
                  value={productSort}
                  onChange={(e) => setProductSort(e.target.value)}
                  className="boutique-input py-1.5 w-auto text-xs"
                >
                  <option value="mostSold">الأكثر مبيعاً</option>
                  <option value="leastSold">الأقل مبيعاً</option>
                  <option value="highestRevenue">الأعلى إيراداً</option>
                  <option value="highestProfit">الأعلى ربحية</option>
                  <option value="lowestProfit">الأقل ربحية</option>
                </select>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-right min-w-[820px]">
                  <thead className="bg-surface-warm dark:bg-surface-darkElevated text-ink-muted">
                    <tr>
                      <th className="p-3">المنتج</th>
                      <th className="p-3">التصنيف</th>
                      <th className="p-3">الكمية / الطلبات</th>
                      <th className="p-3">البيع / التكلفة</th>
                      <th className="p-3">الإيراد الصافي</th>
                      <th className="p-3">إجمالي التكلفة</th>
                      <th className="p-3">خصم مخصّص</th>
                      <th className="p-3">الربح (الهامش)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f2e8eb] dark:divide-[#382a32]">
                    {[...analytics.productStats]
                      .sort((a, b) => {
                        if (productSort === 'leastSold') return a.qty - b.qty;
                        if (productSort === 'highestRevenue') return b.revenue - a.revenue;
                        if (productSort === 'highestProfit') return b.profit - a.profit;
                        if (productSort === 'lowestProfit') return a.profit - b.profit;
                        return b.qty - a.qty;
                      })
                      .map((p) => (
                        <tr key={p.productId}>
                          <td className="p-3">
                            <div className="flex items-center gap-2.5">
                              <img src={p.image} alt={p.name} className="w-9 h-9 rounded-lg object-contain bg-white border border-[#f3dbe6] shrink-0" />
                              <div className="min-w-0">
                                <p className="font-bold truncate max-w-[180px]">{p.name}</p>
                                <p className="text-[10px] text-ink-muted tabular-nums" dir="ltr">{p.productId}</p>
                              </div>
                            </div>
                          </td>
                          <td className="p-3">{p.categoryName}</td>
                          <td className="p-3 tabular-nums">{p.qty} وحدة / {p.ordersCount} طلب</td>
                          <td className="p-3 tabular-nums">{formatPrice(p.sellingPrice)} / {formatPrice(p.purchaseCost)}</td>
                          <td className="p-3 tabular-nums font-semibold">{formatPrice(p.revenue)}</td>
                          <td className="p-3 tabular-nums text-ink-muted">{formatPrice(p.cost)}</td>
                          <td className="p-3 tabular-nums text-amber-600">{formatPrice(p.discounts)}</td>
                          <td className={`p-3 tabular-nums font-bold ${p.profit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                            {formatPrice(p.profit)} ({p.margin}%)
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Coupon Performance */}
          {analytics.couponPerformance.length > 0 && (
            <div className="boutique-card overflow-hidden">
              <div className="p-4 border-b border-[#efe3e6] dark:border-[#3d2e36] flex items-center gap-2">
                <FontAwesomeIcon icon={faTicket} className="text-brand-pink" />
                <h3 className="font-heading font-bold text-base">أداء الكوبونات (الطلبات المكتملة)</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-sm text-right">
                  <thead className="bg-surface-warm dark:bg-surface-darkElevated text-ink-muted">
                    <tr>
                      <th className="p-3">الكود</th>
                      <th className="p-3">عدد الاستخدامات</th>
                      <th className="p-3">العملاء</th>
                      <th className="p-3">إجمالي الخصومات</th>
                      <th className="p-3">الإيراد</th>
                      <th className="p-3">صافي الربح</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f2e8eb] dark:divide-[#382a32]">
                    {analytics.couponPerformance.map((c) => (
                      <tr key={c.code}>
                        <td className="p-3 font-bold text-brand-deep dark:text-brand-rose" dir="ltr">{c.code}</td>
                        <td className="p-3 tabular-nums">{c.uses}</td>
                        <td className="p-3 tabular-nums">{c.uniqueCustomers}</td>
                        <td className="p-3 tabular-nums text-amber-600">{formatPrice(c.discounts)}</td>
                        <td className="p-3 tabular-nums">{formatPrice(c.revenue)}</td>
                        <td className="p-3 tabular-nums font-bold text-emerald-600">{formatPrice(c.profit)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
