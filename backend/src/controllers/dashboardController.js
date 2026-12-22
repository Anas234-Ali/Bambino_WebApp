import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { Customer } from '../models/Customer.js';
import { Coupon } from '../models/Coupon.js';
import { COMPLETED_STATUSES, RESTOCK_STATUSES } from '../constants/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import { getStoreSettings } from '../services/settingsService.js';

export const getDashboardStats = asyncHandler(async (req, res) => {
  const settings = await getStoreSettings();
  const lowThreshold = Number(settings.lowStockThreshold || 3);

  const filter = {};
  if (req.query.startDate || req.query.endDate) {
    filter.createdAt = {};
    if (req.query.startDate) filter.createdAt.$gte = new Date(req.query.startDate);
    if (req.query.endDate) filter.createdAt.$lte = new Date(req.query.endDate);
  }

  const [orders, totalProducts, lowStockProducts, totalCustomers, activeCoupons] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }),
    Product.countDocuments({ archived: { $ne: true } }),
    Product.find({ archived: { $ne: true }, stock: { $lte: lowThreshold } })
      .select('id name nameEn stock images categoryId')
      .sort({ stock: 1 })
      .limit(20),
    Customer.countDocuments(),
    Coupon.countDocuments({ active: true }),
  ]);

  let completedOrders = 0;
  let pendingOrders = 0;
  let cancelledOrders = 0;
  let totalRevenue = 0;
  let totalCost = 0;
  let totalDiscounts = 0;
  let totalItemsSold = 0;
  const salesByDate = new Map();
  const productSales = new Map();

  for (const o of orders) {
    if (COMPLETED_STATUSES.has(o.status)) {
      completedOrders += 1;
      const rev = Number(o.total || 0);
      const cost = Number(o.costTotal || 0);
      totalRevenue += rev;
      totalCost += cost;
      totalDiscounts += Number(o.discountTotal || 0);

      const dateKey = new Date(o.completedAt || o.createdAt).toISOString().slice(0, 10);
      const bucket = salesByDate.get(dateKey) || { date: dateKey, revenue: 0, profit: 0, orders: 0 };
      bucket.revenue += rev;
      bucket.profit += rev - cost;
      bucket.orders += 1;
      salesByDate.set(dateKey, bucket);

      for (const item of o.items || []) {
        const qty = Number(item.quantity || 0);
        totalItemsSold += qty;
        const pBucket = productSales.get(item.productId) || {
          productId: item.productId,
          name: item.name,
          image: item.image,
          soldQty: 0,
          revenue: 0,
        };
        pBucket.soldQty += qty;
        pBucket.revenue += Number(item.unitPrice || 0) * qty;
        productSales.set(item.productId, pBucket);
      }
    } else if (RESTOCK_STATUSES.has(o.status)) {
      cancelledOrders += 1;
    } else {
      pendingOrders += 1;
    }
  }

  const totalProfit = totalRevenue - totalCost;
  const avgOrderValue = completedOrders > 0 ? Math.round(totalRevenue / completedOrders) : 0;

  return sendSuccess(res, {
    summary: {
      totalSales: totalRevenue,
      totalRevenue,
      totalCost,
      totalProfit,
      totalDiscounts,
      totalOrders: orders.length,
      completedOrders,
      pendingOrders,
      cancelledOrders,
      totalCustomers,
      totalProducts,
      activeCoupons,
      totalItemsSold,
      avgOrderValue,
    },
    salesChart: Array.from(salesByDate.values()).sort((a, b) => a.date.localeCompare(b.date)),
    topProducts: Array.from(productSales.values()).sort((a, b) => b.soldQty - a.soldQty).slice(0, 10),
    lowStockProducts,
    recentOrders: orders.slice(0, 10),
  });
});
