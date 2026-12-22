import { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import {
  ADMIN_DEMO_CREDENTIALS,
  BRAND,
  DEFAULT_ORDER_STATUSES,
  STORAGE_KEYS,
} from '../utils/constants';
import { readStorage, writeStorage, removeStorage } from '../services/storageService';
import { INITIAL_CATEGORIES } from '../data/categories';
import { INITIAL_PRODUCTS } from '../data/products';
import { INITIAL_COUPONS } from '../data/coupons';
import {
  INITIAL_CUSTOMERS,
  INITIAL_NOTIFICATIONS,
  INITIAL_ORDERS,
  INITIAL_REVIEWS,
} from '../data/seedOrders';
import {
  normalizeCouponCode,
  validateAndCalculateCoupon,
} from '../services/couponService';
import { generateOrderId, getEffectivePrice, normalizePhone } from '../utils/formatters';
import { useSound } from './SoundContext';
import { useToast } from './ToastContext';

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  const { playSound } = useSound();
  const { showToast } = useToast();

  // Persisted frontend simulation state
  const [products, setProducts] = useState(() => readStorage(STORAGE_KEYS.PRODUCTS, INITIAL_PRODUCTS));
  const [categories, setCategories] = useState(() => readStorage(STORAGE_KEYS.CATEGORIES, INITIAL_CATEGORIES));
  const [cart, setCart] = useState(() => readStorage(STORAGE_KEYS.CART, []));
  const [wishlist, setWishlist] = useState(() => readStorage(STORAGE_KEYS.WISHLIST, []));
  const [orders, setOrders] = useState(() => readStorage(STORAGE_KEYS.ORDERS, INITIAL_ORDERS));
  const [myOrderIds, setMyOrderIds] = useState(() => readStorage(STORAGE_KEYS.MY_ORDER_IDS, []));
  const [orderStatuses, setOrderStatuses] = useState(() =>
    readStorage(STORAGE_KEYS.STATUSES, DEFAULT_ORDER_STATUSES)
  );
  const [customers, setCustomers] = useState(() => readStorage(STORAGE_KEYS.CUSTOMERS, INITIAL_CUSTOMERS));
  const [notifications, setNotifications] = useState(() =>
    readStorage(STORAGE_KEYS.NOTIFICATIONS, INITIAL_NOTIFICATIONS)
  );
  const [reviews, setReviews] = useState(() => readStorage(STORAGE_KEYS.REVIEWS, INITIAL_REVIEWS));
  const [storeSettings, setStoreSettings] = useState(() =>
    readStorage(STORAGE_KEYS.STORE_SETTINGS, {
      storeName: BRAND.name,
      whatsappIntl: BRAND.whatsappIntl,
      facebookGroupUrl: BRAND.facebookGroupUrl,
      showroomHours: BRAND.showroomHours,
      showroomLocation: BRAND.showroomLocation,
    })
  );
  const [coupons, setCoupons] = useState(() => readStorage(STORAGE_KEYS.COUPONS, INITIAL_COUPONS));
  const [appliedCouponCode, setAppliedCouponCode] = useState(() =>
    readStorage(STORAGE_KEYS.APPLIED_COUPON, '')
  );
  const [adminSession, setAdminSession] = useState(() => readStorage(STORAGE_KEYS.ADMIN_SESSION, null));

  // Sync to LocalStorage
  useEffect(() => { writeStorage(STORAGE_KEYS.PRODUCTS, products); }, [products]);
  useEffect(() => { writeStorage(STORAGE_KEYS.CATEGORIES, categories); }, [categories]);
  useEffect(() => { writeStorage(STORAGE_KEYS.CART, cart); }, [cart]);
  useEffect(() => { writeStorage(STORAGE_KEYS.WISHLIST, wishlist); }, [wishlist]);
  useEffect(() => { writeStorage(STORAGE_KEYS.ORDERS, orders); }, [orders]);
  useEffect(() => { writeStorage(STORAGE_KEYS.MY_ORDER_IDS, myOrderIds); }, [myOrderIds]);
  useEffect(() => { writeStorage(STORAGE_KEYS.STATUSES, orderStatuses); }, [orderStatuses]);
  useEffect(() => { writeStorage(STORAGE_KEYS.CUSTOMERS, customers); }, [customers]);
  useEffect(() => { writeStorage(STORAGE_KEYS.NOTIFICATIONS, notifications); }, [notifications]);
  useEffect(() => { writeStorage(STORAGE_KEYS.REVIEWS, reviews); }, [reviews]);
  useEffect(() => { writeStorage(STORAGE_KEYS.STORE_SETTINGS, storeSettings); }, [storeSettings]);
  useEffect(() => { writeStorage(STORAGE_KEYS.COUPONS, coupons); }, [coupons]);
  useEffect(() => { writeStorage(STORAGE_KEYS.APPLIED_COUPON, appliedCouponCode); }, [appliedCouponCode]);

  // Cross-tab LocalStorage synchronization (admin tab <-> customer tab on same browser)
  useEffect(() => {
    const handleStorageSync = (e) => {
      if (!e.key || e.newValue == null) return;
      try {
        const parsed = JSON.parse(e.newValue);
        if (e.key === STORAGE_KEYS.ORDERS && Array.isArray(parsed)) setOrders(parsed);
        else if (e.key === STORAGE_KEYS.MY_ORDER_IDS && Array.isArray(parsed)) setMyOrderIds(parsed);
        else if (e.key === STORAGE_KEYS.PRODUCTS && Array.isArray(parsed)) setProducts(parsed);
        else if (e.key === STORAGE_KEYS.CATEGORIES && Array.isArray(parsed)) setCategories(parsed);
        else if (e.key === STORAGE_KEYS.STATUSES && Array.isArray(parsed)) setOrderStatuses(parsed);
        else if (e.key === STORAGE_KEYS.COUPONS && Array.isArray(parsed)) setCoupons(parsed);
        else if (e.key === STORAGE_KEYS.STORE_SETTINGS && parsed && typeof parsed === 'object') setStoreSettings(parsed);
        else if (e.key === STORAGE_KEYS.REVIEWS && Array.isArray(parsed)) setReviews(parsed);
      } catch {
        // Ignore malformed external storage payloads
      }
    };
    window.addEventListener('storage', handleStorageSync);
    return () => window.removeEventListener('storage', handleStorageSync);
  }, []);

  // Derived customer-facing lists
  const visibleCategories = useMemo(
    () => categories.filter((c) => c.visible !== false).sort((a, b) => (a.order || 0) - (b.order || 0)),
    [categories]
  );

  const visibleProducts = useMemo(
    () => products.filter((p) => p.visible !== false && p.archived !== true),
    [products]
  );

  // Cart helpers
  const addToCart = useCallback(
    (product, quantity = 1, selectedVariant = null) => {
      if (!product) return false;
      const availableStock = selectedVariant ? Number(selectedVariant.stock ?? product.stock) : Number(product.stock);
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
            variantKey,
            variantId: selectedVariant?.id || null,
            variantLabel: selectedVariant?.label || null,
            name: product.name,
            image: selectedVariant?.image || product.images?.[0] || '',
            originalPrice: Number(product.originalPrice || unitPrice),
            unitPrice,
            costPrice: Number(product.costPrice || Math.round(unitPrice * 0.68)),
            quantity: Math.min(quantity, availableStock),
            maxStock: availableStock,
          },
        ];
      });

      playSound('cart');
      showToast(`تمت إضافة "${product.name}" إلى السلة بنجاح`, 'cart');
      return true;
    },
    [playSound, showToast]
  );

  const updateCartQuantity = useCallback((productId, variantKey, nextQty) => {
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((i) => !(i.productId === productId && i.variantKey === variantKey)));
      return;
    }
    setCart((prev) =>
      prev.map((i) =>
        i.productId === productId && i.variantKey === variantKey
          ? { ...i, quantity: Math.min(nextQty, i.maxStock || 99) }
          : i
      )
    );
  }, []);

  const removeFromCart = useCallback(
    (productId, variantKey) => {
      setCart((prev) => prev.filter((i) => !(i.productId === productId && i.variantKey === variantKey)));
      showToast('تم حذف المنتج من السلة', 'info');
    },
    [showToast]
  );

  const clearCart = useCallback(() => {
    setCart([]);
    setAppliedCouponCode('');
  }, []);

  // Dynamically validate & calculate applied coupon whenever cart/coupons change
  const couponEvaluation = useMemo(() => {
    if (!appliedCouponCode || cart.length === 0) {
      return { valid: false, error: null, coupon: null, discountAmount: 0, eligibleSubtotal: 0 };
    }
    return validateAndCalculateCoupon({
      code: appliedCouponCode,
      coupons,
      cart,
      products,
      orders,
    });
  }, [appliedCouponCode, coupons, cart, products, orders]);

  // Auto-invalidate coupon if cart changes make it ineligible
  useEffect(() => {
    if (appliedCouponCode && cart.length > 0 && !couponEvaluation.valid && couponEvaluation.error) {
      setAppliedCouponCode('');
      showToast(`تمت إزالة الكوبون: ${couponEvaluation.error}`, 'info');
    }
  }, [appliedCouponCode, cart.length, couponEvaluation.valid, couponEvaluation.error, showToast]);

  const applyCoupon = useCallback(
    (code, customerPhone = '') => {
      const result = validateAndCalculateCoupon({
        code,
        coupons,
        cart,
        products,
        orders,
        customerPhone,
      });
      if (!result.valid) {
        return { ok: false, error: result.error };
      }
      setAppliedCouponCode(normalizeCouponCode(result.coupon.code));
      playSound('wishlist');
      showToast(`تم تطبيق الكوبون ${result.coupon.code} بنجاح!`, 'success');
      return { ok: true, result };
    },
    [coupons, cart, products, orders, playSound, showToast]
  );

  const removeCoupon = useCallback(
    (silent = false) => {
      setAppliedCouponCode('');
      if (!silent) showToast('تمت إزالة الكوبون من الطلب', 'info');
    },
    [showToast]
  );

  const cartSummary = useMemo(() => {
    const itemCount = cart.reduce((sum, i) => sum + i.quantity, 0);
    const subtotal = cart.reduce((sum, i) => sum + Math.max(i.originalPrice, i.unitPrice) * i.quantity, 0);
    const itemsTotalAfterProductDiscount = cart.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
    const productDiscountTotal = Math.max(0, subtotal - itemsTotalAfterProductDiscount);
    const couponDiscount = couponEvaluation.valid ? couponEvaluation.discountAmount : 0;
    const total = Math.max(0, itemsTotalAfterProductDiscount - couponDiscount);
    const discountTotal = productDiscountTotal + couponDiscount;
    const costTotal = cart.reduce((sum, i) => sum + (i.costPrice || 0) * i.quantity, 0);
    return {
      itemCount,
      subtotal,
      itemsSubtotal: itemsTotalAfterProductDiscount,
      productDiscountTotal,
      couponDiscount,
      appliedCoupon: couponEvaluation.valid ? couponEvaluation.coupon : null,
      discountTotal,
      total,
      costTotal,
    };
  }, [cart, couponEvaluation]);

  // Wishlist helpers
  const isInWishlist = useCallback(
    (productId) => wishlist.includes(productId),
    [wishlist]
  );

  const toggleWishlist = useCallback(
    (product) => {
      if (!product) return;
      const exists = wishlist.includes(product.id);
      if (exists) {
        setWishlist((prev) => prev.filter((id) => id !== product.id));
        showToast('تمت إزالة المنتج من المفضلة', 'info');
      } else {
        setWishlist((prev) => [product.id, ...prev]);
        playSound('wishlist');
        showToast(`تمت إضافة "${product.name}" إلى المفضلة`, 'wishlist');
      }
    },
    [wishlist, playSound, showToast]
  );

  // Notifications
  const pushNotification = useCallback(
    ({ type = 'new_order', priority = 'high', title, message, orderId = null }) => {
      const id = `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const entry = {
        id,
        type,
        priority,
        title,
        message,
        orderId,
        read: false,
        createdAt: new Date().toISOString(),
      };
      setNotifications((prev) => [entry, ...prev]);
      playSound('notification');
      return entry;
    },
    [playSound]
  );

  const markNotificationRead = useCallback((id) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const clearNotifications = useCallback(() => setNotifications([]), []);

  const unreadNotificationCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  // Guest checkout -> save order BEFORE WhatsApp
  // Supports: (a) direct single-product buy, (b) selective cart items checkout, (c) full cart checkout
  const createOrder = useCallback(
    ({
      customerName,
      customerPhone,
      customerGovernorate = '',
      customerArea = '',
      customerAddress = '',
      notes = '',
      couponCode = '',
      shippingFee = 0,
      paymentMethod = 'الدفع عند الاستلام (بعد التأكيد عبر واتساب)',
      itemsOverride = null,
      isDirectBuy = false,
      removePurchasedFromCart = false,
    }) => {
      const sourceItems = Array.isArray(itemsOverride) && itemsOverride.length > 0 ? itemsOverride : cart;
      if (sourceItems.length === 0) return null;
      const orderId = generateOrderId();
      const cleanedPhone = normalizePhone(customerPhone);

      // Re-validate stock against latest product state
      for (const item of sourceItems) {
        const latestProd = products.find((p) => p.id === item.productId);
        if (!latestProd || latestProd.visible === false || latestProd.archived === true) {
          return { error: `المنتج "${item.name}" لم يعد متاحاً.`, stockInvalid: true };
        }
        const latestVariant = item.variantId
          ? (latestProd.variants || []).find((v) => v.id === item.variantId)
          : null;
        const avail = latestVariant ? Number(latestVariant.stock ?? latestProd.stock) : Number(latestProd.stock);
        if (avail < Number(item.quantity || 1)) {
          return { error: `الكمية المطلوبة من "${item.name}" غير متوفرة حالياً (المتاح: ${Math.max(0, avail)}).`, stockInvalid: true };
        }
      }

      // Historical snapshot of prices & purchase costs at checkout time
      const normalizedItems = sourceItems.map((i) => {
        const latestProd = products.find((p) => p.id === i.productId);
        const unitPrice = Number(i.unitPrice) || 0;
        const originalPrice = Number(i.originalPrice || unitPrice);
        const costPrice = Number(
          latestProd?.costPrice != null && latestProd.costPrice !== ''
            ? latestProd.costPrice
            : i.costPrice || Math.round(unitPrice * 0.68)
        );
        return {
          productId: i.productId,
          categoryId: latestProd?.categoryId || i.categoryId || null,
          variantKey: i.variantKey || i.variantId || 'default',
          variantId: i.variantId || null,
          name: i.name,
          image: i.image,
          variantLabel: i.variantLabel || null,
          quantity: Math.max(1, Number(i.quantity) || 1),
          unitPrice,
          originalPrice,
          costPrice,
        };
      });

      const exactSubtotal = normalizedItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
      const exactCost = normalizedItems.reduce((sum, i) => sum + i.costPrice * i.quantity, 0);
      const productDiscountTotal = normalizedItems.reduce(
        (sum, i) => sum + Math.max(0, i.originalPrice - i.unitPrice) * i.quantity,
        0
      );

      // Atomic coupon validation & calculation (never negative total)
      let appliedCoupon = null;
      let couponDiscount = 0;
      const candidateCode = normalizeCouponCode(couponCode || '');
      if (candidateCode) {
        const evalRes = validateAndCalculateCoupon({
          code: candidateCode,
          coupons,
          cart: normalizedItems,
          products,
          orders,
          customerPhone: cleanedPhone,
          hasOtherDiscounts: productDiscountTotal > 0,
        });
        if (!evalRes.valid) {
          return { error: evalRes.error || 'الكوبون غير صحيح', couponInvalid: true };
        }
        appliedCoupon = evalRes.coupon;
        couponDiscount = evalRes.discountAmount;
      }

      const safeShippingFee = Math.max(0, Number(shippingFee) || 0);
      const finalTotal = Math.max(0, exactSubtotal - couponDiscount + safeShippingFee);
      const fullAddress = [customerGovernorate, customerArea, customerAddress]
        .map((s) => String(s || '').trim())
        .filter(Boolean)
        .join(' — ');

      // Find or create customer profile (Admin-only simulation)
      let customerId;
      const existing = customers.find((c) => normalizePhone(c.phone) === cleanedPhone);
      if (existing) {
        customerId = existing.id;
      } else {
        customerId = `cust-${Date.now()}`;
        setCustomers((prev) => [
          {
            id: customerId,
            name: customerName.trim(),
            phone: cleanedPhone,
            governorate: String(customerGovernorate || '').trim(),
            area: String(customerArea || '').trim(),
            address: fullAddress,
            notes: '',
            createdAt: new Date().toISOString(),
          },
          ...prev,
        ]);
      }

      const createdAt = new Date().toISOString();
      const newOrder = {
        id: orderId,
        customerId,
        customerName: customerName.trim(),
        customerPhone: cleanedPhone,
        customerGovernorate: String(customerGovernorate || '').trim(),
        customerArea: String(customerArea || '').trim(),
        customerAddress: fullAddress,
        rawAddress: String(customerAddress || '').trim(),
        paymentMethod,
        status: 'pending_whatsapp',
        stockDeducted: true,
        couponUsageRestored: false,
        statusHistory: [
          { status: 'pending_whatsapp', at: createdAt, by: 'customer' },
        ],
        statusNotifications: [],
        createdAt,
        notes: String(notes || '').trim(),
        items: normalizedItems,
        subtotal: exactSubtotal,
        itemsSubtotal: exactSubtotal,
        productDiscountTotal,
        couponCode: appliedCoupon ? normalizeCouponCode(appliedCoupon.code) : null,
        couponName: appliedCoupon?.name || null,
        couponDiscount,
        discountTotal: productDiscountTotal + couponDiscount,
        shippingFee: safeShippingFee,
        total: finalTotal,
        costTotal: exactCost,
      };

      setOrders((prev) => [newOrder, ...prev]);
      setMyOrderIds((prev) => (prev.includes(newOrder.id) ? prev : [newOrder.id, ...prev]));

      // Track coupon usage ONCE upon successful order creation (deduped by orderId)
      if (appliedCoupon && couponDiscount > 0) {
        const couponKey = normalizeCouponCode(appliedCoupon.code);
        setCoupons((prev) =>
          prev.map((c) => {
            if (normalizeCouponCode(c.code) !== couponKey) return c;
            const history = Array.isArray(c.usageHistory) ? c.usageHistory : [];
            if (history.some((h) => h.orderId === orderId)) return c;
            const prevCustomerUsage = { ...(c.customerUsage || {}) };
            prevCustomerUsage[cleanedPhone] = Number(prevCustomerUsage[cleanedPhone] || 0) + 1;
            return {
              ...c,
              usageCount: Number(c.usageCount || 0) + 1,
              customerUsage: prevCustomerUsage,
              usageHistory: [
                {
                  orderId,
                  customerPhone: cleanedPhone,
                  customerName: customerName.trim(),
                  usedAt: createdAt,
                  discountAmount: couponDiscount,
                  orderTotal: finalTotal,
                  restored: false,
                },
                ...history,
              ],
            };
          })
        );
      }

      // Deduct stock safely ONCE upon order creation (never go negative)
      setProducts((prev) =>
        prev.map((p) => {
          const orderedForProd = newOrder.items.filter((i) => i.productId === p.id);
          if (!orderedForProd.length) return p;
          const qtySum = orderedForProd.reduce((s, i) => s + Number(i.quantity || 0), 0);
          const nextVariants = Array.isArray(p.variants)
            ? p.variants.map((v) => {
                const match = orderedForProd.find((i) => i.variantId === v.id);
                if (!match) return v;
                return { ...v, stock: Math.max(0, Number(v.stock || 0) - Number(match.quantity || 0)) };
              })
            : p.variants;
          return {
            ...p,
            stock: Math.max(0, Number(p.stock || 0) - qtySum),
            variants: nextVariants,
          };
        })
      );

      // Notify Admin Dashboard with distinct sound
      pushNotification({
        type: 'new_order',
        priority: 'high',
        title: 'طلب جديد عبر المتجر',
        message: `${newOrder.customerName} أنشأ الطلب ${newOrder.id} بقيمة ${newOrder.total.toLocaleString('en-US')} جنيه.`,
        orderId: newOrder.id,
      });

      // Clear applied coupon code after successful checkout
      if (appliedCoupon) setAppliedCouponCode('');

      // Remove ONLY purchased items if coming from Cart; NEVER touch Cart on Direct Buy!
      if (!isDirectBuy) {
        if (removePurchasedFromCart && Array.isArray(itemsOverride)) {
          const purchasedKeys = new Set(
            normalizedItems.map((i) => `${i.productId}::${i.variantKey}`)
          );
          setCart((prev) =>
            prev.filter((ci) => !purchasedKeys.has(`${ci.productId}::${ci.variantKey || ci.variantId || 'default'}`))
          );
        } else {
          clearCart();
        }
      }

      playSound('order');
      showToast(`تم تسجيل الطلب ${newOrder.id} بنجاح!`, 'success');
      return newOrder;
    },
    [
      cart,
      products,
      coupons,
      orders,
      customers,
      clearCart,
      playSound,
      pushNotification,
      showToast,
    ]
  );

  // Demo simulated incoming order for Admin testing
  const simulateIncomingOrder = useCallback(() => {
    const sampleNames = ['منى حسن', 'دينا سمير', 'هدى عبد الرحمن', 'آية فؤاد', 'ريم مصطفى'];
    const randomName = sampleNames[Math.floor(Math.random() * sampleNames.length)];
    const randomPhone = `010${Math.floor(10000000 + Math.random() * 89999999)}`;
    const pick = products.filter((p) => p.stock > 0)[Math.floor(Math.random() * Math.max(1, products.filter((p) => p.stock > 0).length))] || products[0];
    if (!pick) return null;
    const unitPrice = getEffectivePrice(pick);
    const orderId = generateOrderId();

    const simulatedOrder = {
      id: orderId,
      customerId: `cust-sim-${Date.now()}`,
      customerName: randomName,
      customerPhone: randomPhone,
      status: 'pending_whatsapp',
      createdAt: new Date().toISOString(),
      notes: 'طلب تجريبي لاختبار نظام الإشعارات.',
      items: [
        {
          productId: pick.id,
          name: pick.name,
          image: pick.images?.[0] || '',
          variantLabel: pick.variants?.[0]?.label || null,
          quantity: 1,
          originalPrice: Number(pick.originalPrice),
          unitPrice,
          costPrice: Number(pick.costPrice || Math.round(unitPrice * 0.7)),
        },
      ],
      subtotal: Number(pick.originalPrice),
      discountTotal: Math.max(0, Number(pick.originalPrice) - unitPrice),
      total: unitPrice,
      costTotal: Number(pick.costPrice || Math.round(unitPrice * 0.7)),
    };

    setOrders((prev) => [simulatedOrder, ...prev]);
    setCustomers((prev) => [
      {
        id: simulatedOrder.customerId,
        name: randomName,
        phone: randomPhone,
        address: '',
        notes: 'تم إنشاؤه عبر محاكاة طلب وارد.',
        createdAt: simulatedOrder.createdAt,
      },
      ...prev,
    ]);
    pushNotification({
      type: 'new_order',
      priority: 'high',
      title: 'طلب جديد وارد الآن (محاكاة)',
      message: `${randomName} أنشأت الطلب ${orderId} بقيمة ${unitPrice.toLocaleString('en-US')} جنيه.`,
      orderId,
    });
    showToast(`وصل طلب تجريبي جديد: ${orderId}`, 'info');
    return simulatedOrder;
  }, [products, pushNotification, showToast]);

  // Reviews
  const addReview = useCallback(
    ({ productId, author, rating, comment }) => {
      const rev = {
        id: `rev-${Date.now()}`,
        productId,
        author: author.trim(),
        rating: Number(rating) || 5,
        comment: comment.trim(),
        createdAt: new Date().toISOString(),
      };
      setReviews((prev) => [rev, ...prev]);
      showToast('شكراً لمشاركة تقييمك! تم نشر رأيك بنجاح.', 'success');
      return rev;
    },
    [showToast]
  );

  const addReviewImage = useCallback((review) => {
    const entry = {
      id: `review-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      image: review.image,
      title: String(review.title || '').trim(),
      active: review.active !== false,
      order: reviews.length + 1,
      createdAt: new Date().toISOString(),
    };
    // Persist synchronously so the admin form can report quota errors accurately.
    const nextReviews = [...reviews, entry];
    if (!writeStorage(STORAGE_KEYS.REVIEWS, nextReviews)) {
      throw new Error('Review image could not be saved to LocalStorage.');
    }
    setReviews(nextReviews);
    showToast('تمت إضافة صورة التقييم', 'success');
    return entry;
  }, [reviews, showToast]);

  const updateReviewImage = useCallback((id, updates) => {
    setReviews((prev) => prev.map((item) => item.id === id ? { ...item, ...updates } : item));
    showToast('تم تحديث التقييم', 'success');
  }, [showToast]);

  const deleteReviewImage = useCallback((id) => {
    setReviews((prev) => prev.filter((item) => item.id !== id));
    showToast('تم حذف صورة التقييم', 'info');
  }, [showToast]);

  const moveReviewImage = useCallback((id, direction) => {
    setReviews((prev) => {
      const next = [...prev].sort((a, b) => Number(a.order || 0) - Number(b.order || 0));
      const index = next.findIndex((item) => item.id === id);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next.map((item, i) => ({ ...item, order: i + 1 }));
    });
  }, []);

  const updateStoreSettings = useCallback(
    (updates) => {
      setStoreSettings((prev) => ({ ...prev, ...updates }));
      showToast('تم حفظ إعدادات المتجر محلياً', 'success');
    },
    [showToast]
  );

  // Import validated product catalog JSON (manual device transfer)
  const importCatalogData = useCallback(
    (parsed) => {
      if (!parsed || (!Array.isArray(parsed.products) && !Array.isArray(parsed.categories))) {
        showToast('ملف JSON غير صالح. يجب أن يحتوي على قائمة products أو categories.', 'error');
        return { ok: false };
      }
      if (Array.isArray(parsed.categories)) setCategories(parsed.categories);
      if (Array.isArray(parsed.products)) setProducts(parsed.products);
      showToast('تم استيراد بيانات الكتالوج بنجاح', 'success');
      return { ok: true };
    },
    [showToast]
  );

  const exportCatalogData = useCallback(() => {
    return {
      exportedAt: new Date().toISOString(),
      version: '1.0',
      categories,
      products,
    };
  }, [categories, products]);

  // Admin Product CRUD
  const addProduct = useCallback(
    (payload) => {
      const newProd = {
        ...payload,
        id: `prod-${Date.now()}`,
        rating: 5.0,
        reviewCount: 0,
        createdAt: new Date().toISOString(),
      };
      const nextProducts = [newProd, ...products];
      if (!writeStorage(STORAGE_KEYS.PRODUCTS, nextProducts)) {
        showToast('تعذر حفظ المنتج محلياً. مساحة LocalStorage غير كافية؛ قلل حجم الصور أو صدّر نسخة احتياطية.', 'error');
        return null;
      }
      setProducts(nextProducts);
      showToast('تمت إضافة المنتج بنجاح', 'success');
      return newProd;
    },
    [products, showToast]
  );

  const updateProduct = useCallback(
    (id, updates) => {
      const nextProducts = products.map((p) => (p.id === id ? { ...p, ...updates } : p));
      if (!writeStorage(STORAGE_KEYS.PRODUCTS, nextProducts)) {
        showToast('تعذر حفظ التعديلات محلياً. مساحة LocalStorage غير كافية.', 'error');
        return false;
      }
      setProducts(nextProducts);
      showToast('تم تحديث بيانات المنتج', 'success');
      return true;
    },
    [products, showToast]
  );

  const deleteProduct = useCallback(
    (id) => {
      setProducts((prev) => prev.filter((p) => p.id !== id));
      setWishlist((prev) => prev.filter((w) => w !== id));
      showToast('تم حذف المنتج', 'info');
    },
    [showToast]
  );

  const duplicateProduct = useCallback(
    (id) => {
      const target = products.find((p) => p.id === id);
      if (!target) return null;
      const copy = {
        ...target,
        id: `prod-${Date.now()}`,
        name: `${target.name} (نسخة)`,
        nameEn: target.nameEn ? `${target.nameEn} (Copy)` : '',
        visible: false,
        archived: false,
        createdAt: new Date().toISOString(),
      };
      setProducts((prev) => [copy, ...prev]);
      showToast('تم نسخ المنتج كمسودة مخفية', 'success');
      return copy;
    },
    [products, showToast]
  );

  // Admin Coupon CRUD
  const addCoupon = useCallback(
    (payload) => {
      const normalizedCode = normalizeCouponCode(payload.code);
      if (coupons.some((c) => normalizeCouponCode(c.code) === normalizedCode)) {
        showToast('يوجد كوبون آخر بنفس الكود بالفعل.', 'error');
        return { ok: false, error: 'يوجد كوبون آخر بنفس الكود بالفعل.' };
      }
      const newCoupon = {
        visibility: 'hidden',
        combinable: true,
        allowedCustomers: [],
        ...payload,
        id: `cpn-${Date.now()}`,
        code: normalizedCode,
        usageCount: 0,
        customerUsage: {},
        usageHistory: [],
        createdAt: new Date().toISOString(),
      };
      setCoupons((prev) => [newCoupon, ...prev]);
      showToast(`تم إنشاء الكوبون ${normalizedCode} بنجاح`, 'success');
      return { ok: true, coupon: newCoupon };
    },
    [coupons, showToast]
  );

  const updateCoupon = useCallback(
    (id, updates) => {
      if (updates.code) {
        const normalizedCode = normalizeCouponCode(updates.code);
        if (coupons.some((c) => c.id !== id && normalizeCouponCode(c.code) === normalizedCode)) {
          showToast('يوجد كوبون آخر بنفس الكود بالفعل.', 'error');
          return { ok: false, error: 'يوجد كوبون آخر بنفس الكود بالفعل.' };
        }
        updates = { ...updates, code: normalizedCode };
      }
      setCoupons((prev) => prev.map((c) => (c.id === id ? { ...c, ...updates } : c)));
      showToast('تم تحديث بيانات الكوبون', 'success');
      return { ok: true };
    },
    [coupons, showToast]
  );

  const toggleCouponActive = useCallback(
    (id) => {
      setCoupons((prev) =>
        prev.map((c) => (c.id === id ? { ...c, active: !c.active } : c))
      );
      showToast('تم تحديث حالة تفعيل الكوبون', 'info');
    },
    [showToast]
  );

  const resetCouponUsage = useCallback(
    (couponId) => {
      setCoupons((prev) =>
        prev.map((c) =>
          c.id === couponId
            ? { ...c, usageCount: 0, customerUsage: {}, usageHistory: [] }
            : c
        )
      );
      showToast('تمت إعادة تعيين عدّاد استخدام الكوبون', 'success');
    },
    [showToast]
  );

  const restoreCouponUsage = useCallback(
    (orderId) => {
      const target = orders.find((o) => o.id === orderId);
      if (!target || !target.couponCode || target.couponUsageRestored) return;
      const codeKey = normalizeCouponCode(target.couponCode);
      const phoneKey = normalizePhone(target.customerPhone);

      setCoupons((prev) =>
        prev.map((c) => {
          if (normalizeCouponCode(c.code) !== codeKey) return c;
          const nextUsage = { ...(c.customerUsage || {}) };
          if (phoneKey && nextUsage[phoneKey] > 0) {
            nextUsage[phoneKey] = Math.max(0, Number(nextUsage[phoneKey]) - 1);
          }
          const nextHistory = (c.usageHistory || []).map((h) =>
            h.orderId === orderId ? { ...h, restored: true } : h
          );
          return {
            ...c,
            usageCount: Math.max(0, Number(c.usageCount || 0) - 1),
            customerUsage: nextUsage,
            usageHistory: nextHistory,
          };
        })
      );
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, couponUsageRestored: true } : o))
      );
      showToast(`تم إرجاع استخدام الكوبون ${codeKey} للعميل`, 'success');
    },
    [orders, showToast]
  );

  const logWhatsAppStatusNotify = useCallback((orderId, prevStatus, newStatus, openedWhatsApp) => {
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              statusNotifications: [
                {
                  orderId,
                  prevStatus,
                  newStatus,
                  at: new Date().toISOString(),
                  openedWhatsApp: !!openedWhatsApp,
                },
                ...(o.statusNotifications || []),
              ],
            }
          : o
      )
    );
  }, []);

  const deleteCoupon = useCallback(
    (id) => {
      const target = coupons.find((c) => c.id === id);
      setCoupons((prev) => prev.filter((c) => c.id !== id));
      if (target && normalizeCouponCode(appliedCouponCode) === normalizeCouponCode(target.code)) {
        setAppliedCouponCode('');
      }
      showToast('تم حذف الكوبون', 'info');
    },
    [coupons, appliedCouponCode, showToast]
  );

  // Admin Category CRUD
  const addCategory = useCallback(
    (payload) => {
      const cat = { ...payload, id: `cat-${Date.now()}`, order: categories.length + 1 };
      setCategories((prev) => [...prev, cat]);
      showToast('تمت إضافة التصنيف بنجاح', 'success');
      return cat;
    },
    [categories.length, showToast]
  );

  const updateCategory = useCallback(
    (id, updates) => {
      setCategories((prev) => prev.map((c) => (c.id === id ? { ...c, ...updates } : c)));
      showToast('تم تحديث التصنيف', 'success');
    },
    [showToast]
  );

  const deleteCategory = useCallback(
    (id) => {
      setCategories((prev) => prev.filter((c) => c.id !== id));
      showToast('تم حذف التصنيف', 'info');
    },
    [showToast]
  );

  // Admin Order updates (with single-time stock restoration on cancel/return + history log)
  const updateOrderStatus = useCallback(
    (orderId, statusId) => {
      const target = orders.find((o) => o.id === orderId);
      if (!target || target.status === statusId) return;

      const shouldRestoreStock =
        (statusId === 'cancelled' || statusId === 'returned') && target.stockDeducted === true;

      if (shouldRestoreStock) {
        setProducts((prev) =>
          prev.map((p) => {
            const orderedForProd = (target.items || []).filter((i) => i.productId === p.id);
            if (!orderedForProd.length) return p;
            const qtySum = orderedForProd.reduce((s, i) => s + Number(i.quantity || 0), 0);
            const nextVariants = Array.isArray(p.variants)
              ? p.variants.map((v) => {
                  const match = orderedForProd.find((i) => i.variantId === v.id);
                  if (!match) return v;
                  return { ...v, stock: Math.max(0, Number(v.stock || 0) + Number(match.quantity || 0)) };
                })
              : p.variants;
            return {
              ...p,
              stock: Math.max(0, Number(p.stock || 0) + qtySum),
              variants: nextVariants,
            };
          })
        );
      }

      const nowIso = new Date().toISOString();
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: statusId,
                completedAt:
                  statusId === 'completed'
                    ? o.completedAt || nowIso
                    : null,
                stockDeducted: shouldRestoreStock ? false : o.stockDeducted,
                statusHistory: [
                  ...(o.statusHistory || []),
                  { status: statusId, at: nowIso, by: 'admin' },
                ],
              }
            : o
        )
      );
      const st = orderStatuses.find((s) => s.id === statusId);
      showToast(
        shouldRestoreStock
          ? `تم تحديث الحالة إلى "${st?.arabicLabel || statusId}" وإرجاع الكمية للمخزون`
          : `تم تحديث حالة الطلب إلى "${st?.arabicLabel || statusId}"`,
        'success'
      );
    },
    [orders, orderStatuses, showToast]
  );

  const updateOrderNotes = useCallback(
    (orderId, notes) => {
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, notes } : o)));
      showToast('تم حفظ الملاحظات الداخلية للطلب', 'success');
    },
    [showToast]
  );

  const addOrderStatus = useCallback(
    ({ arabicLabel, label, color = 'sky' }) => {
      const id = label.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '') || `status_${Date.now()}`;
      setOrderStatuses((prev) => [...prev, { id, label, arabicLabel, color }]);
      showToast('تمت إضافة حالة جديدة', 'success');
    },
    [showToast]
  );

  const updateOrderStatusName = useCallback(
    (id, arabicLabel) => {
      setOrderStatuses((prev) => prev.map((s) => (s.id === id ? { ...s, arabicLabel } : s)));
      showToast('تم تحديث اسم الحالة', 'success');
    },
    [showToast]
  );

  // Admin Customer management
  const updateCustomer = useCallback(
    (id, updates) => {
      setCustomers((prev) => prev.map((c) => (c.id === id ? { ...c, ...updates } : c)));
      showToast('تم تحديث بيانات العميل', 'success');
    },
    [showToast]
  );

  const mergeCustomers = useCallback(
    (primaryId, duplicateId) => {
      if (primaryId === duplicateId) return;
      const primary = customers.find((c) => c.id === primaryId);
      const dup = customers.find((c) => c.id === duplicateId);
      if (!primary || !dup) return;

      setOrders((prev) =>
        prev.map((o) =>
          o.customerId === duplicateId
            ? { ...o, customerId: primaryId, customerName: primary.name, customerPhone: primary.phone }
            : o
        )
      );
      setCustomers((prev) =>
        prev
          .filter((c) => c.id !== duplicateId)
          .map((c) =>
            c.id === primaryId && dup.notes
              ? { ...c, notes: [c.notes, `[مدمج من ${dup.name}]: ${dup.notes}`].filter(Boolean).join('\n') }
              : c
          )
      );
      showToast(`تم دمج ملف "${dup.name}" في ملف "${primary.name}"`, 'success');
    },
    [customers, showToast]
  );

  const deleteCustomer = useCallback(
    (id) => {
      setCustomers((prev) => prev.filter((c) => c.id !== id));
      showToast('تم حذف ملف العميل (الطلبات التاريخية محفوظة)', 'info');
    },
    [showToast]
  );

  // Demo Admin Auth (Frontend Simulation Only)
  const adminLogin = useCallback(
    (username, password) => {
      if (
        username.trim().toLowerCase() === ADMIN_DEMO_CREDENTIALS.username &&
        password === ADMIN_DEMO_CREDENTIALS.passwordHint
      ) {
        const session = {
          username: ADMIN_DEMO_CREDENTIALS.username,
          displayName: ADMIN_DEMO_CREDENTIALS.displayName,
          loggedInAt: new Date().toISOString(),
          demoMode: true,
        };
        setAdminSession(session);
        writeStorage(STORAGE_KEYS.ADMIN_SESSION, session);
        showToast('أهلاً بك في لوحة تحكم بامبينو', 'success');
        return { ok: true };
      }
      return { ok: false, error: 'اسم المستخدم أو كلمة المرور غير صحيحة.' };
    },
    [showToast]
  );

  const adminLogout = useCallback(() => {
    setAdminSession(null);
    removeStorage(STORAGE_KEYS.ADMIN_SESSION);
    showToast('تم تسجيل الخروج من لوحة الإدارة', 'info');
  }, [showToast]);

  const value = {
    products,
    visibleProducts,
    categories,
    visibleCategories,
    cart,
    cartSummary,
    wishlist,
    orders,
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
    simulateIncomingOrder,
    addReview,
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
    pushNotification,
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
