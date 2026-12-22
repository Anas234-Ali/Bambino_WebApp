import { createContext, useContext, useEffect, useState, useCallback, useMemo, useRef } from 'react';
import {
  BRAND,
  DEFAULT_ORDER_STATUSES,
  STORAGE_KEYS,
} from '../utils/constants';
import { readStorage, writeStorage, removeStorage } from '../services/storageService';
import {
  adminApi,
  cartApi,
  categoriesApi,
  couponsApi,
  generateIdempotencyKey,
  ordersApi,
  productsApi,
  reviewsApi,
  settingsApi,
  wishlistApi,
} from '../services/api';
import { normalizeCouponCode } from '../services/couponService';
import { getEffectivePrice } from '../utils/formatters';
import { useAuth } from './AuthContext';
import { useSound } from './SoundContext';
import { useToast } from './ToastContext';

const StoreContext = createContext(null);

const DEFAULT_SETTINGS = {
  storeName: BRAND.name,
  whatsappIntl: BRAND.whatsappIntl,
  facebookGroupUrl: BRAND.facebookGroupUrl,
  showroomHours: BRAND.showroomHours,
  showroomLocation: BRAND.showroomLocation,
  currency: BRAND.currencyCode,
  currencyLabel: BRAND.currency,
  shippingFee: 0,
  freeShippingThreshold: 0,
  lowStockThreshold: 3,
  allowGuestCheckout: true,
  orderStatuses: DEFAULT_ORDER_STATUSES,
};

export function StoreProvider({ children }) {
  const { user, authReady, isAuthenticated, isBackoffice, hasPermission, login, logout } = useAuth();
  const { playSound } = useSound();
  const { showToast } = useToast();

  // Backend-sourced catalog & storefront state
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [storeSettings, setStoreSettings] = useState(DEFAULT_SETTINGS);
  const [orderStatuses, setOrderStatuses] = useState(DEFAULT_ORDER_STATUSES);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState('');

  // Guest-temporary localStorage cart/wishlist (synced to MongoDB upon login)
  const [cart, setCart] = useState(() => readStorage(STORAGE_KEYS.CART, []));
  const [wishlist, setWishlist] = useState(() => readStorage(STORAGE_KEYS.WISHLIST, []));
  const [appliedCouponCode, setAppliedCouponCode] = useState(() =>
    readStorage(STORAGE_KEYS.APPLIED_COUPON, '')
  );
  const [couponEvaluation, setCouponEvaluation] = useState({
    valid: false,
    error: null,
    coupon: null,
    discountAmount: 0,
    eligibleSubtotal: 0,
  });

  // Backend-sourced orders & backoffice state
  const [myOrders, setMyOrders] = useState([]);
  const [adminOrders, setAdminOrders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const [coupons, setCoupons] = useState([]);
  const [dashboardStats, setDashboardStats] = useState(null);

  const syncedUserIdRef = useRef(null);

  // Persist guest cart/wishlist ONLY when NOT authenticated
  useEffect(() => {
    if (!isAuthenticated) writeStorage(STORAGE_KEYS.CART, cart);
  }, [cart, isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) writeStorage(STORAGE_KEYS.WISHLIST, wishlist);
  }, [wishlist, isAuthenticated]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.APPLIED_COUPON, appliedCouponCode);
  }, [appliedCouponCode]);

  // 1. Load public storefront data from backend
  const refreshCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError('');
    try {
      const [prodRes, catRes, revRes, setRes] = await Promise.all([
        productsApi.list({ limit: 100 }),
        categoriesApi.list(false),
        reviewsApi.listGallery(false),
        settingsApi.getPublic(),
      ]);
      setProducts(Array.isArray(prodRes?.data) ? prodRes.data : []);
      setCategories(Array.isArray(catRes?.data) ? catRes.data : []);
      setReviews(Array.isArray(revRes?.data) ? revRes.data : []);
      if (setRes?.data) {
        setStoreSettings((prev) => ({ ...prev, ...setRes.data }));
        if (Array.isArray(setRes.data.orderStatuses) && setRes.data.orderStatuses.length) {
          setOrderStatuses(setRes.data.orderStatuses);
        }
      }
    } catch (err) {
      setCatalogError(err.message || 'تعذر تحميل بيانات المتجر من الخادم.');
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authReady) refreshCatalog();
  }, [authReady, refreshCatalog]);

  // 2. Load customer/guest orders
  const refreshMyOrders = useCallback(async () => {
    try {
      const res = await ordersApi.myOrders();
      setMyOrders(Array.isArray(res?.data) ? res.data : []);
    } catch {
      setMyOrders([]);
    }
  }, []);

  useEffect(() => {
    if (authReady) refreshMyOrders();
  }, [authReady, user?.id, refreshMyOrders]);

  // 3. Sync guest cart & load server cart/wishlist on authentication
  useEffect(() => {
    if (!authReady) return;
    if (!isAuthenticated || !user?.id) {
      syncedUserIdRef.current = null;
      return;
    }
    if (syncedUserIdRef.current === user.id) return;
    syncedUserIdRef.current = user.id;

    (async () => {
      try {
        const guestCart = readStorage(STORAGE_KEYS.CART, []);
        if (Array.isArray(guestCart) && guestCart.length > 0) {
          const synced = await cartApi.sync(
            guestCart.map((i) => ({
              productId: i.productId,
              variantId: i.variantId || null,
              variantKey: i.variantKey || i.variantId || 'default',
              quantity: i.quantity || 1,
            }))
          );
          setCart(Array.isArray(synced?.data?.items) ? synced.data.items : []);
          removeStorage(STORAGE_KEYS.CART);
        } else {
          const res = await cartApi.get();
          setCart(Array.isArray(res?.data?.items) ? res.data.items : []);
        }

        const wlRes = await wishlistApi.get();
        const serverIds = Array.isArray(wlRes?.data?.productIds) ? wlRes.data.productIds : [];
        const guestWl = readStorage(STORAGE_KEYS.WISHLIST, []);
        if (Array.isArray(guestWl) && guestWl.length > 0) {
          for (const pid of guestWl) {
            if (!serverIds.includes(pid)) {
              await wishlistApi.add(pid).catch(() => {});
            }
          }
          const updated = await wishlistApi.get();
          setWishlist(Array.isArray(updated?.data?.productIds) ? updated.data.productIds : serverIds);
          removeStorage(STORAGE_KEYS.WISHLIST);
        } else {
          setWishlist(serverIds);
        }
      } catch {
        // Keep local cart intact if sync fails temporarily
      }
    })();
  }, [authReady, isAuthenticated, user?.id]);

  // 4. Load privileged backoffice data when admin/staff signs in
  const refreshAdminData = useCallback(async () => {
    if (!isBackoffice) {
      setAdminOrders([]);
      setCustomers([]);
      setNotifications([]);
      setUnreadNotificationCount(0);
      setCoupons([]);
      setDashboardStats(null);
      return;
    }

    const tasks = [];
    if (hasPermission('products:read')) {
      tasks.push(
        adminApi.listProducts().then((r) => setProducts(Array.isArray(r?.data) ? r.data : [])).catch(() => {}),
        categoriesApi.list(true).then((r) => setCategories(Array.isArray(r?.data) ? r.data : [])).catch(() => {})
      );
    }
    if (hasPermission('orders:read')) {
      tasks.push(
        adminApi.listOrders({ limit: 200 }).then((r) => setAdminOrders(Array.isArray(r?.data) ? r.data : [])).catch(() => {})
      );
    }
    if (hasPermission('customers:read')) {
      tasks.push(
        adminApi.listCustomers().then((r) => setCustomers(Array.isArray(r?.data) ? r.data : [])).catch(() => {})
      );
    }
    if (hasPermission('coupons:read')) {
      tasks.push(
        adminApi.listCoupons().then((r) => setCoupons(Array.isArray(r?.data) ? r.data : [])).catch(() => {})
      );
    }
    if (hasPermission('notifications:read')) {
      tasks.push(
        adminApi.listNotifications().then((r) => {
          setNotifications(Array.isArray(r?.data?.notifications) ? r.data.notifications : []);
          setUnreadNotificationCount(Number(r?.data?.unreadCount || 0));
        }).catch(() => {})
      );
    }
    if (hasPermission('reviews:moderate')) {
      tasks.push(
        reviewsApi.listGallery(true).then((r) => setReviews(Array.isArray(r?.data) ? r.data : [])).catch(() => {})
      );
    }
    if (hasPermission('dashboard:view')) {
      tasks.push(
        adminApi.dashboard().then((r) => setDashboardStats(r?.data || null)).catch(() => {})
      );
    }
    await Promise.all(tasks);
  }, [isBackoffice, hasPermission]);

  useEffect(() => {
    if (authReady) refreshAdminData();
  }, [authReady, isBackoffice, user?.id, refreshAdminData]);

  // Unified orders view (admin sees all DB orders; customers/guests see only their own)
  const orders = isBackoffice ? adminOrders : myOrders;
  const myOrderIds = useMemo(() => myOrders.map((o) => o.id), [myOrders]);
  const adminSession = isBackoffice ? user : null;

  // Derived customer-facing lists
  const visibleCategories = useMemo(
    () => categories.filter((c) => c.visible !== false).sort((a, b) => (a.order || 0) - (b.order || 0)),
    [categories]
  );

  // تحديث أسعار السلة المحفوظة عند تغيير سعر المنتج
  useEffect(() => {
    setCart((prev) => {
      let changed = false;
      const next = prev.map((item) => {
        const product = products.find((p) => p.id === item.productId);
        if (!product) return item;
        const unitPrice = getEffectivePrice(product);
        const originalPrice = Math.max(Number(product.originalPrice || unitPrice), unitPrice);
        if (unitPrice === item.unitPrice && originalPrice === item.originalPrice) return item;
        changed = true;
        return { ...item, unitPrice, originalPrice };
      });
      return changed ? next : prev;
    });
  }, [products, cart]);

  const visibleProducts = useMemo(
    () => products.filter((p) => p.visible !== false && p.archived !== true),
    [products]
  );

  // ===== Cart helpers =====
  const addToCart = useCallback(
    (product, quantity = 1, selectedVariant = null) => {
      if (!product) return false;
      const availableStock = selectedVariant
        ? Math.min(Number(selectedVariant.stock ?? product.stock), Number(product.stock))
        : Number(product.stock);
      if (availableStock <= 0) {
        showToast('هذا المنتج غير متوفر حالياً بالمخزون.', 'error');
        return false;
      }

      const variantKey = selectedVariant?.id || 'default';
      const unitPrice = getEffectivePrice(product, selectedVariant);

      setCart((prev) => {
        const idx = prev.findIndex((i) => i.productId === product.id && i.variantKey === variantKey);
        if (idx > -1) {
          const updated = [...prev];
          const nextQty = Math.min(updated[idx].quantity + quantity, Math.max(availableStock, 1));
          updated[idx] = { ...updated[idx], quantity: nextQty };
          return updated;
        }
        return [
          ...prev,
          {
            productId: product.id,
            categoryId: product.categoryId,
            variantKey,
            variantId: selectedVariant?.id || null,
            variantLabel: selectedVariant?.label || null,
            name: product.name,
            nameEn: product.nameEn || '',
            image: selectedVariant?.image || product.images?.[0] || '',
            originalPrice: Math.max(Number(product.originalPrice || unitPrice), unitPrice),
            unitPrice,
            quantity: Math.min(quantity, availableStock),
            maxStock: availableStock,
          },
        ];
      });

      if (isAuthenticated) {
        cartApi
          .addItem({
            productId: product.id,
            variantId: selectedVariant?.id || null,
            variantKey,
            quantity,
          })
          .then((res) => {
            if (Array.isArray(res?.data?.items)) setCart(res.data.items);
          })
          .catch((err) => showToast(err.message, 'error'));
      }

      playSound('cart');
      showToast(`تمت إضافة "${product.name}" إلى السلة بنجاح`, 'cart');
      return true;
    },
    [isAuthenticated, playSound, showToast]
  );

  const updateCartQuantity = useCallback(
    (productId, variantKey, nextQty) => {
      if (nextQty <= 0) {
        setCart((prev) => prev.filter((i) => !(i.productId === productId && i.variantKey === variantKey)));
      } else {
        setCart((prev) =>
          prev.map((i) =>
            i.productId === productId && i.variantKey === variantKey
              ? { ...i, quantity: Math.min(nextQty, i.maxStock || 99) }
              : i
          )
        );
      }
      if (isAuthenticated) {
        cartApi
          .updateItem(productId, variantKey, Math.max(0, nextQty))
          .then((res) => {
            if (Array.isArray(res?.data?.items)) setCart(res.data.items);
          })
          .catch(() => {});
      }
    },
    [isAuthenticated]
  );

  const removeFromCart = useCallback(
    (productId, variantKey) => {
      setCart((prev) => prev.filter((i) => !(i.productId === productId && i.variantKey === variantKey)));
      if (isAuthenticated) {
        cartApi.removeItem(productId, variantKey).catch(() => {});
      }
      showToast('تم حذف المنتج من السلة', 'info');
    },
    [isAuthenticated, showToast]
  );

  const clearCart = useCallback(() => {
    setCart([]);
    setAppliedCouponCode('');
    setCouponEvaluation({ valid: false, error: null, coupon: null, discountAmount: 0, eligibleSubtotal: 0 });
    if (isAuthenticated) {
      cartApi.clear().catch(() => {});
    }
  }, [isAuthenticated]);

  // Re-validate applied coupon against the backend whenever cart changes
  useEffect(() => {
    if (!appliedCouponCode || cart.length === 0) {
      setCouponEvaluation({ valid: false, error: null, coupon: null, discountAmount: 0, eligibleSubtotal: 0 });
      return;
    }
    let cancelled = false;
    couponsApi
      .validate({
        code: appliedCouponCode,
        items: cart.map((i) => ({ productId: i.productId, variantId: i.variantId || null, quantity: i.quantity })),
      })
      .then((res) => {
        if (cancelled) return;
        const d = res?.data;
        if (d?.valid) {
          setCouponEvaluation({
            valid: true,
            error: null,
            coupon: { code: d.code, name: d.name, discountType: d.discountType, discountValue: d.discountValue },
            discountAmount: Number(d.discountAmount || 0),
            eligibleSubtotal: Number(d.eligibleSubtotal || 0),
          });
        } else {
          setCouponEvaluation({ valid: false, error: d?.error || null, coupon: null, discountAmount: 0, eligibleSubtotal: 0 });
          setAppliedCouponCode('');
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [appliedCouponCode, cart]);

  const applyCoupon = useCallback(
    async (code, customerPhone = '', itemsOverride = null) => {
      const targetItems = Array.isArray(itemsOverride) && itemsOverride.length > 0 ? itemsOverride : cart;
      const normalized = normalizeCouponCode(code);
      if (!normalized) return { ok: false, error: 'الكوبون غير صحيح' };
      try {
        const res = await couponsApi.validate({
          code: normalized,
          customerPhone,
          items: targetItems.map((i) => ({
            productId: i.productId,
            variantId: i.variantId || null,
            quantity: Number(i.quantity || 1),
          })),
        });
        const d = res?.data;
        if (!d?.valid) {
          return { ok: false, error: d?.error || 'الكوبون غير صحيح' };
        }
        if (!itemsOverride) {
          setAppliedCouponCode(d.code);
          setCouponEvaluation({
            valid: true,
            error: null,
            coupon: { code: d.code, name: d.name, discountType: d.discountType, discountValue: d.discountValue },
            discountAmount: Number(d.discountAmount || 0),
            eligibleSubtotal: Number(d.eligibleSubtotal || 0),
          });
        }
        playSound('wishlist');
        showToast(`تم تطبيق الكوبون ${d.code} بنجاح!`, 'success');
        return { ok: true, result: d };
      } catch (err) {
        return { ok: false, error: err.message || 'الكوبون غير صحيح' };
      }
    },
    [cart, playSound, showToast]
  );

  const removeCoupon = useCallback(
    (silent = false) => {
      setAppliedCouponCode('');
      setCouponEvaluation({ valid: false, error: null, coupon: null, discountAmount: 0, eligibleSubtotal: 0 });
      if (!silent) showToast('تمت إزالة الكوبون من الطلب', 'info');
    },
    [showToast]
  );

  const cartSummary = useMemo(() => {
    const itemCount = cart.reduce((sum, i) => sum + i.quantity, 0);
    const subtotal = cart.reduce((sum, i) => sum + Math.max(i.originalPrice || i.unitPrice, i.unitPrice) * i.quantity, 0);
    const itemsTotalAfterProductDiscount = cart.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
    const productDiscountTotal = Math.max(0, subtotal - itemsTotalAfterProductDiscount);
    const couponDiscount = couponEvaluation.valid ? couponEvaluation.discountAmount : 0;
    const total = Math.max(0, itemsTotalAfterProductDiscount - couponDiscount);
    const discountTotal = productDiscountTotal + couponDiscount;
    return {
      itemCount,
      subtotal,
      itemsSubtotal: itemsTotalAfterProductDiscount,
      productDiscountTotal,
      couponDiscount,
      appliedCoupon: couponEvaluation.valid ? couponEvaluation.coupon : null,
      discountTotal,
      total,
    };
  }, [cart, couponEvaluation]);

  // ===== Wishlist helpers =====
  const isInWishlist = useCallback((productId) => wishlist.includes(productId), [wishlist]);

  const toggleWishlist = useCallback(
    (product) => {
      if (!product) return;
      const exists = wishlist.includes(product.id);
      if (exists) {
        setWishlist((prev) => prev.filter((id) => id !== product.id));
        if (isAuthenticated) wishlistApi.remove(product.id).catch(() => {});
        showToast('تمت إزالة المنتج من المفضلة', 'info');
      } else {
        setWishlist((prev) => [product.id, ...prev]);
        if (isAuthenticated) wishlistApi.add(product.id).catch(() => {});
        playSound('wishlist');
        showToast(`تمت إضافة "${product.name}" إلى المفضلة`, 'wishlist');
      }
    },
    [wishlist, isAuthenticated, playSound, showToast]
  );

  // ===== Checkout -> Real Backend Order Creation =====
  const createOrder = useCallback(
    async ({
      customerName,
      customerPhone,
      customerEmail = '',
      customerGovernorate = '',
      customerArea = '',
      customerAddress = '',
      notes = '',
      couponCode = '',
      paymentProvider = 'cod',
      itemsOverride = null,
      isDirectBuy = false,
      removePurchasedFromCart = false,
      lang = 'ar',
      idempotencyKey = null,
    }) => {
      const sourceItems = Array.isArray(itemsOverride) && itemsOverride.length > 0 ? itemsOverride : cart;
      if (sourceItems.length === 0) return { error: 'سلة التسوق فارغة.' };

      try {
        const res = await ordersApi.create(
          {
            customerName,
            customerPhone,
            customerEmail,
            customerGovernorate,
            customerArea,
            customerAddress,
            notes,
            couponCode,
            paymentProvider,
            isDirectBuy,
            removePurchasedFromCart,
            lang,
            items: sourceItems.map((i) => ({
              productId: i.productId,
              variantId: i.variantId || null,
              variantKey: i.variantKey || i.variantId || 'default',
              quantity: Math.max(1, Number(i.quantity) || 1),
            })),
          },
          idempotencyKey || generateIdempotencyKey()
        );

        const created = res?.data?.order;
        if (!created) return { error: 'تعذر تسجيل الطلب.' };

        setMyOrders((prev) => [created, ...prev.filter((o) => o.id !== created.id)]);
        if (isBackoffice) {
          setAdminOrders((prev) => [created, ...prev.filter((o) => o.id !== created.id)]);
        }

        if (couponCode) setAppliedCouponCode('');

        if (!isDirectBuy) {
          if (removePurchasedFromCart && Array.isArray(itemsOverride)) {
            const purchasedKeys = new Set(
              sourceItems.map((i) => `${i.productId}::${i.variantKey || i.variantId || 'default'}`)
            );
            setCart((prev) =>
              prev.filter((ci) => !purchasedKeys.has(`${ci.productId}::${ci.variantKey || ci.variantId || 'default'}`))
            );
          } else {
            setCart([]);
            if (!isAuthenticated) removeStorage(STORAGE_KEYS.CART);
          }
        }

        // Refresh live catalog stock from DB
        refreshCatalog();
        if (isBackoffice) refreshAdminData();

        playSound('order');
        showToast(`تم تسجيل الطلب ${created.id} بنجاح!`, 'success');
        return { ...created, _whatsappUrl: res?.data?.whatsappUrl || null };
      } catch (err) {
        return {
          error: err.message || 'تعذر تأكيد الطلب.',
          stockInvalid: err.code === 'INSUFFICIENT_STOCK' || err.code === 'PRODUCT_UNAVAILABLE',
          couponInvalid: err.code === 'COUPON_INVALID' || err.code === 'COUPON_LIMIT_RACE',
        };
      }
    },
    [cart, isAuthenticated, isBackoffice, playSound, refreshCatalog, refreshAdminData, showToast]
  );

  // ===== Notifications (Admin) =====
  const markNotificationRead = useCallback(async (id) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    setUnreadNotificationCount((c) => Math.max(0, c - 1));
    await adminApi.markNotificationRead(id).catch(() => {});
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnreadNotificationCount(0);
    await adminApi.markAllNotificationsRead().catch(() => {});
  }, []);

  const clearNotifications = useCallback(async () => {
    try {
      await adminApi.clearNotifications();
      setNotifications([]);
      setUnreadNotificationCount(0);
      showToast('تم مسح الإشعارات', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }, [showToast]);

  // ===== Reviews =====
  const addReviewImage = useCallback(
    async (review) => {
      const res = await reviewsApi.createGallery(review);
      if (res?.data) {
        setReviews((prev) => [...prev, res.data]);
        showToast('تمت إضافة صورة التقييم', 'success');
      }
      return res?.data;
    },
    [showToast]
  );

  const updateReviewImage = useCallback(
    async (id, updates) => {
      const res = await reviewsApi.updateGallery(id, updates);
      if (res?.data) {
        setReviews((prev) => prev.map((item) => (item.id === id ? res.data : item)));
        showToast('تم تحديث التقييم', 'success');
      }
    },
    [showToast]
  );

  const deleteReviewImage = useCallback(
    async (id) => {
      await reviewsApi.remove(id);
      setReviews((prev) => prev.filter((item) => item.id !== id));
      showToast('تم حذف صورة التقييم', 'info');
    },
    [showToast]
  );

  const moveReviewImage = useCallback(
    async (id, direction) => {
      const next = [...reviews].sort((a, b) => Number(a.order || 0) - Number(b.order || 0));
      const index = next.findIndex((item) => item.id === id);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= next.length) return;
      [next[index], next[target]] = [next[target], next[index]];
      const reordered = next.map((item, i) => ({ ...item, order: i + 1 }));
      setReviews(reordered);
      await Promise.all([
        reviewsApi.updateGallery(reordered[index].id, { order: reordered[index].order }),
        reviewsApi.updateGallery(reordered[target].id, { order: reordered[target].order }),
      ]).catch(() => {});
    },
    [reviews]
  );

  // ===== Settings & Catalog Transfer =====
  const updateStoreSettings = useCallback(
    async (updates) => {
      try {
        const res = await adminApi.updateSettings(updates);
        if (res?.data) {
          setStoreSettings((prev) => ({ ...prev, ...res.data }));
          if (Array.isArray(res.data.orderStatuses)) setOrderStatuses(res.data.orderStatuses);
        }
        showToast('تم حفظ إعدادات المتجر في قاعدة البيانات', 'success');
        return true;
      } catch (err) {
        showToast(err.message, 'error');
        return false;
      }
    },
    [showToast]
  );

  const importCatalogData = useCallback(
    async (parsed) => {
      try {
        await adminApi.importCatalog(parsed);
        await refreshAdminData();
        showToast('تم استيراد بيانات الكتالوج إلى قاعدة البيانات بنجاح', 'success');
        return { ok: true };
      } catch (err) {
        showToast(err.message, 'error');
        return { ok: false };
      }
    },
    [refreshAdminData, showToast]
  );

  const exportCatalogData = useCallback(async () => {
    const res = await adminApi.exportCatalog();
    return res?.data || { exportedAt: new Date().toISOString(), categories, products };
  }, [categories, products]);

  // ===== Admin Product CRUD =====
  const addProduct = useCallback(
    async (payload) => {
      try {
        const res = await productsApi.create(payload);
        if (res?.data) {
          setProducts((prev) => [res.data, ...prev]);
          showToast('تمت إضافة المنتج بنجاح', 'success');
          return res.data;
        }
      } catch (err) {
        showToast(err.message, 'error');
      }
      return null;
    },
    [showToast]
  );

  const updateProduct = useCallback(
    async (id, updates) => {
      try {
        const res = await productsApi.update(id, updates);
        if (res?.data) {
          setProducts((prev) => prev.map((p) => (p.id === id ? res.data : p)));
          showToast('تم تحديث بيانات المنتج', 'success');
          return true;
        }
      } catch (err) {
        showToast(err.message, 'error');
      }
      return false;
    },
    [showToast]
  );

  const deleteProduct = useCallback(
    async (id, archive = false) => {
      try {
        await productsApi.remove(id, archive);
        if (archive) {
          setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, archived: true, visible: false } : p)));
        } else {
          setProducts((prev) => prev.filter((p) => p.id !== id));
        }
        setWishlist((prev) => prev.filter((w) => w !== id));
        showToast(archive ? 'تم أرشفة المنتج' : 'تم حذف المنتج', 'info');
      } catch (err) {
        showToast(err.message, 'error');
      }
    },
    [showToast]
  );

  const duplicateProduct = useCallback(
    async (id) => {
      try {
        const res = await productsApi.duplicate(id);
        if (res?.data) {
          setProducts((prev) => [res.data, ...prev]);
          showToast('تم نسخ المنتج كمسودة مخفية', 'success');
          return res.data;
        }
      } catch (err) {
        showToast(err.message, 'error');
      }
      return null;
    },
    [showToast]
  );

  // ===== Admin Category CRUD =====
  const addCategory = useCallback(
    async (payload) => {
      try {
        const res = await categoriesApi.create(payload);
        if (res?.data) {
          setCategories((prev) => [...prev, res.data]);
          showToast('تمت إضافة التصنيف بنجاح', 'success');
          return res.data;
        }
      } catch (err) {
        showToast(err.message, 'error');
      }
      return null;
    },
    [showToast]
  );

  const updateCategory = useCallback(
    async (id, updates) => {
      try {
        const res = await categoriesApi.update(id, updates);
        if (res?.data) {
          setCategories((prev) => prev.map((c) => (c.id === id ? res.data : c)));
          showToast('تم تحديث التصنيف', 'success');
        }
      } catch (err) {
        showToast(err.message, 'error');
      }
    },
    [showToast]
  );

  const deleteCategory = useCallback(
    async (id) => {
      try {
        await categoriesApi.remove(id);
        setCategories((prev) => prev.filter((c) => c.id !== id));
        showToast('تم حذف التصنيف', 'info');
      } catch (err) {
        showToast(err.message, 'error');
      }
    },
    [showToast]
  );

  // ===== Admin Coupon CRUD =====
  const addCoupon = useCallback(
    async (payload) => {
      try {
        const res = await adminApi.createCoupon(payload);
        setCoupons((prev) => [res.data, ...prev]);
        showToast(`تم إنشاء الكوبون ${res.data.code} بنجاح`, 'success');
        return { ok: true, coupon: res.data };
      } catch (err) {
        showToast(err.message, 'error');
        return { ok: false, error: err.message };
      }
    },
    [showToast]
  );

  const updateCoupon = useCallback(
    async (id, updates) => {
      try {
        const res = await adminApi.updateCoupon(id, updates);
        setCoupons((prev) => prev.map((c) => (c.id === id ? res.data : c)));
        showToast('تم تحديث بيانات الكوبون', 'success');
        return { ok: true };
      } catch (err) {
        showToast(err.message, 'error');
        return { ok: false, error: err.message };
      }
    },
    [showToast]
  );

  const toggleCouponActive = useCallback(
    async (id) => {
      try {
        const res = await adminApi.toggleCoupon(id);
        setCoupons((prev) => prev.map((c) => (c.id === id ? res.data : c)));
        showToast('تم تحديث حالة تفعيل الكوبون', 'info');
      } catch (err) {
        showToast(err.message, 'error');
      }
    },
    [showToast]
  );

  const resetCouponUsage = useCallback(
    async (couponId) => {
      try {
        const res = await adminApi.resetCouponUsage(couponId);
        setCoupons((prev) => prev.map((c) => (c.id === couponId ? res.data : c)));
        showToast('تمت إعادة تعيين عدّاد استخدام الكوبون', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    },
    [showToast]
  );

  const deleteCoupon = useCallback(
    async (id) => {
      try {
        await adminApi.deleteCoupon(id);
        setCoupons((prev) => prev.filter((c) => c.id !== id));
        showToast('تم حذف الكوبون', 'info');
      } catch (err) {
        showToast(err.message, 'error');
      }
    },
    [showToast]
  );

  // ===== Admin Order updates =====
  const updateOrderStatus = useCallback(
    async (orderId, statusId, extra = {}) => {
      try {
        const res = await ordersApi.updateStatus(orderId, { status: statusId, ...extra });
        const updated = res?.data?.order;
        if (updated) {
          setAdminOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
          setMyOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
        }
        if (res?.data?.stockRestored) {
          refreshCatalog();
        }
        if (hasPermission('dashboard:view')) {
          adminApi.dashboard().then((r) => setDashboardStats(r?.data || null)).catch(() => {});
        }
        showToast(
          res?.data?.stockRestored
            ? `تم تحديث الحالة إلى "${res.data.statusLabel}" وإرجاع الكمية للمخزون`
            : `تم تحديث حالة الطلب إلى "${res?.data?.statusLabel || statusId}"`,
          'success'
        );
        return res?.data;
      } catch (err) {
        showToast(err.message, 'error');
        return null;
      }
    },
    [hasPermission, refreshCatalog, showToast]
  );

  const updateOrderNotes = useCallback(
    async (orderId, notes) => {
      try {
        const res = await ordersApi.updateNotes(orderId, { notes });
        if (res?.data) {
          setAdminOrders((prev) => prev.map((o) => (o.id === orderId ? res.data : o)));
        }
        showToast('تم حفظ الملاحظات الداخلية للطلب', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    },
    [showToast]
  );

  const restoreCouponUsage = useCallback(
    async (orderId) => {
      try {
        const res = await ordersApi.restoreCoupon(orderId);
        if (res?.data?.order) {
          setAdminOrders((prev) => prev.map((o) => (o.id === orderId ? res.data.order : o)));
        }
        if (hasPermission('coupons:read')) {
          adminApi.listCoupons().then((r) => setCoupons(Array.isArray(r?.data) ? r.data : [])).catch(() => {});
        }
        showToast(res?.message || 'تم تحديث استخدام الكوبون', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    },
    [hasPermission, showToast]
  );

  const logWhatsAppStatusNotify = useCallback(async (orderId, prevStatus, newStatus, openedWhatsApp) => {
    await ordersApi.logWhatsApp(orderId, { prevStatus, newStatus, openedWhatsApp }).catch(() => {});
  }, []);

  const addOrderStatus = useCallback(
    async ({ arabicLabel, label, color = 'sky' }) => {
      const id =
        label.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '') || `status_${Date.now()}`;
      const next = [...orderStatuses, { id, label, arabicLabel, color }];
      const ok = await updateStoreSettings({ orderStatuses: next });
      if (ok) setOrderStatuses(next);
    },
    [orderStatuses, updateStoreSettings]
  );

  const updateOrderStatusName = useCallback(
    async (id, arabicLabel) => {
      const next = orderStatuses.map((s) => (s.id === id ? { ...s, arabicLabel } : s));
      const ok = await updateStoreSettings({ orderStatuses: next });
      if (ok) setOrderStatuses(next);
    },
    [orderStatuses, updateStoreSettings]
  );

  // ===== Admin Customer management =====
  const updateCustomer = useCallback(
    async (id, updates) => {
      try {
        const res = await adminApi.updateCustomer(id, updates);
        setCustomers((prev) => prev.map((c) => (c.id === id ? { ...c, ...res.data } : c)));
        showToast('تم تحديث بيانات العميل', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    },
    [showToast]
  );

  const mergeCustomers = useCallback(
    async (primaryId, duplicateId) => {
      try {
        await adminApi.mergeCustomers(primaryId, duplicateId);
        await refreshAdminData();
        showToast('تم دمج ملفات العملاء بنجاح', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    },
    [refreshAdminData, showToast]
  );

  const deleteCustomer = useCallback(
    async (id) => {
      try {
        await adminApi.deleteCustomer(id);
        setCustomers((prev) => prev.filter((c) => c.id !== id));
        showToast('تم حذف ملف العميل (الطلبات التاريخية محفوظة)', 'info');
      } catch (err) {
        showToast(err.message, 'error');
      }
    },
    [showToast]
  );

  // ===== Real Backend Admin Auth =====
  const adminLogin = useCallback(
    async (username, password) => {
      try {
        const loggedUser = await login(username, password);
        if (!loggedUser || !['admin', 'staff'].includes(loggedUser.role)) {
          await logout();
          return { ok: false, error: 'هذا الحساب لا يملك صلاحية الدخول إلى لوحة الإدارة.' };
        }
        showToast('أهلاً بك في لوحة تحكم بامبينو', 'success');
        return { ok: true, user: loggedUser };
      } catch (err) {
        return { ok: false, error: err.message || 'بيانات الدخول غير صحيحة.' };
      }
    },
    [login, logout, showToast]
  );

  const adminLogout = useCallback(async () => {
    await logout();
    setAdminOrders([]);
    setCustomers([]);
    setNotifications([]);
    setUnreadNotificationCount(0);
    setCoupons([]);
    setDashboardStats(null);
    showToast('تم تسجيل الخروج من لوحة الإدارة', 'info');
  }, [logout, showToast]);

  const value = {
    catalogLoading,
    catalogError,
    refreshCatalog,
    refreshMyOrders,
    refreshAdminData,
    products,
    visibleProducts,
    categories,
    visibleCategories,
    cart,
    cartSummary,
    wishlist,
    orders,
    myOrders,
    myOrderIds,
    orderStatuses,
    customers,
    notifications,
    unreadNotificationCount,
    reviews,
    storeSettings,
    coupons,
    appliedCouponCode,
    couponEvaluation,
    dashboardStats,
    adminSession,
    // Actions
    updateStoreSettings,
    exportCatalogData,
    importCatalogData,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    applyCoupon,
    removeCoupon,
    isInWishlist,
    toggleWishlist,
    createOrder,
    addReviewImage,
    updateReviewImage,
    deleteReviewImage,
    moveReviewImage,
    addProduct,
    updateProduct,
    deleteProduct,
    duplicateProduct,
    addCoupon,
    updateCoupon,
    toggleCouponActive,
    resetCouponUsage,
    restoreCouponUsage,
    logWhatsAppStatusNotify,
    deleteCoupon,
    addCategory,
    updateCategory,
    deleteCategory,
    updateOrderStatus,
    updateOrderNotes,
    addOrderStatus,
    updateOrderStatusName,
    updateCustomer,
    mergeCustomers,
    deleteCustomer,
    markNotificationRead,
    markAllNotificationsRead,
    clearNotifications,
    adminLogin,
    adminLogout,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
