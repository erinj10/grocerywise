import React, { useMemo, useState, useEffect } from "react";

import "../ProductItem/style.css";
import { Link } from "react-router-dom";
import { Button, Rating, Tooltip, Dialog, DialogContent, IconButton } from "@mui/material";
import RemoveIcon from '@mui/icons-material/Remove';
import AddIcon from '@mui/icons-material/Add';
import ShoppingCartIcon from '@mui/icons-material/ShoppingCart';
// Custom magnifier used to show a fixed-base lens magnifier

const Magnifier = ({ src, zoom = 2, lensSize = 220, alt }) => {
  const [visible, setVisible] = useState(false);
  const [pos, setPos] = useState({ x: 50, y: 50 });
  const containerRef = React.useRef(null);

  const onMove = (e) => {
    try {
      const rect = containerRef.current.getBoundingClientRect();
      const clientX = e.touches && e.touches[0] ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches && e.touches[0] ? e.touches[0].clientY : e.clientY;
      const x = ((clientX - rect.left) / rect.width) * 100;
      const y = ((clientY - rect.top) / rect.height) * 100;
      setPos({ x: Math.min(100, Math.max(0, x)), y: Math.min(100, Math.max(0, y)) });
    } catch (err) {
      // ignore
    }
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full bg-white overflow-hidden"
      onMouseEnter={() => setVisible(true)}
      onMouseMove={onMove}
      onMouseLeave={() => setVisible(false)}
      onTouchStart={() => setVisible(true)}
      onTouchMove={onMove}
      onTouchEnd={() => setVisible(false)}
    >
      <img src={src} alt={alt} className="w-full h-full object-contain block" />
      {visible && (
        <div
          className="pointer-events-none absolute rounded-full border-2 border-white shadow-lg"
          style={{
            width: lensSize,
            height: lensSize,
            left: `calc(${pos.x}% - ${lensSize / 2}px)`,
            top: `calc(${pos.y}% - ${lensSize / 2}px)`,
            backgroundImage: `url(${src})`,
            backgroundRepeat: 'no-repeat',
            backgroundSize: `${zoom * 100}%`,
            backgroundPosition: `${pos.x}% ${pos.y}%`,
          }}
        />
      )}
    </div>
  );
};
import { FaRegHeart, FaHeart } from "react-icons/fa";
import { IoGitCompareOutline } from "react-icons/io5";
import { MdZoomOutMap, MdClose } from "react-icons/md";
import { useSettings } from "../../context/SettingsContext.jsx";
import { useNotifications } from '../../context/NotificationsContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLoginModal } from '../../context/LoginModalContext.jsx';

/**
 * ProductItem
 * - Data-driven card with quick actions
 * - Props:
 *   - product: {
 *       id, name, category, images: [primary, secondary], price, oldPrice,
 *       rating, ratingCount, inStock, isNew, isBestSeller, isWished, description
 *     }
 *   - onAddToCart({ id, product, qty })
 *   - onToggleWishlist({ id, wished, product })
 *   - onCompare({ id, product })
 *   - onQuickView({ id, product })
 */
const ProductItem = ({
  product = {},
  onAddToCart = () => {},
  onToggleWishlist = () => {},
  onCompare = () => {},
  onQuickView = () => {},
  // optional click tracking callback: ({ id, product }) => void
  onProductClick = () => {},
}) => {
  const {
    id = "sample-1",
    name = "",
    category = "",
    images = [],
    price = 0,
    oldPrice = undefined,
    rating = 0,
    ratingCount = 0,
    sales = 0,
    inStock = true,
    isNew = false,
    isBestSeller = false,
    isWished: wishedDefault = false,
    description = "",
  } = product;
  const primaryImg = images?.[0];
  const secondaryImg = images?.[1] || images?.[0];

  // Inline SVG placeholder to avoid reliance on a public asset and prevent black boxes
  const DEFAULT_PLACEHOLDER = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='800' height='600'><rect fill='%23f3f4f6' width='100%25' height='100%25'/><text x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' fill='%239ca3af' font-size='24' font-family='Arial, Helvetica, sans-serif'>No%20Image</text></svg>";

  // Normalize image URL: if the stored path is relative, prefix with API base so the browser can fetch it.
  const resolveSrc = (src) => {
    if (!src) return DEFAULT_PLACEHOLDER;
    if (src.startsWith('http://') || src.startsWith('https://') || src.startsWith('data:')) return src;
    // treat as relative path; prefix with API base if available
    const API_BASE = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE || '';
    if (!API_BASE) {
      // if no API_BASE, try to return the src as-is (may be served from same origin)
      return src.startsWith('/') ? src : `/${src}`;
    }
    // avoid double-slashes
    return `${API_BASE.replace(/\/$/, '')}/${src.replace(/^\//, '')}`;
  };

  const primarySrc = resolveSrc(primaryImg);
  const secondarySrc = resolveSrc(secondaryImg);

  const [isWished, setIsWished] = useState(!!wishedDefault);
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickReviewAvg, setQuickReviewAvg] = useState(Number(rating) || 0);
  const [quickReviewCount, setQuickReviewCount] = useState(Number(ratingCount) || 0);
  const [quickQty, setQuickQty] = useState(1);
  const [selectedQuickImage, setSelectedQuickImage] = useState(primaryImg);
  const [mainQty, setMainQty] = useState(1);
  const [mainBump, setMainBump] = useState(false);
  const [quickBump, setQuickBump] = useState(false);
  const [notifyRequested, setNotifyRequested] = useState(false);

  const discountPercent = useMemo(() => {
    if (oldPrice && price && oldPrice > price) {
      return Math.round(((oldPrice - price) / oldPrice) * 100);
    }
    return null;
  }, [oldPrice, price]);

  const handleWishlist = async (e) => {
    e?.stopPropagation?.();
    setIsWished((prev) => {
      const next = !prev;
      onToggleWishlist({ id, wished: next, product: { ...product, isWished: next } });
      return next;
    });
    try {
      const raw = localStorage.getItem('wishlist_items') || '[]';
      const arr = Array.isArray(JSON.parse(raw)) ? JSON.parse(raw) : [];
      let nextArr;
  const exists = arr.some(p => String(p && (p.id || p.productId || p._id || (p.product && (p.product.id || p.product._id)) || '')) === String(id));
      const API_BASE = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE || '';
      const token = localStorage.getItem('token');

  if (exists) {
  // remove locally (normalize id comparison)
  nextArr = arr.filter((p) => String(p && (p.id || p.productId || p._id || (p.product && (p.product.id || p.product._id)) || '')) !== String(id));
        setIsWished(false);
        try { notify(`Removed ${name} from wishlist`, 'info'); } catch (e) {}
        // attempt server-side removal if user is signed in
        if (user && API_BASE) {
          try {
            const item = arr.find(p => String(p && (p.id || p.productId || p._id || (p.product && (p.product.id || p.product._id)) || '')) === String(id)) || {};
            const mylistId = item._mylistId || item._id || null;
            const body = mylistId ? { _id: mylistId } : { id };
            await fetch(`${API_BASE}/api/myList/delete`, {
              method: 'DELETE',
              headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
              credentials: 'include',
              body: JSON.stringify(body),
            });
          } catch (e) {
            // ignore server errors for best-effort sync
            console.warn('Failed to sync wishlist removal', e?.message || e);
          }
        }
        } else {
        // add full product locally
        // avoid adding duplicates (normalize)
        if (!arr.some(p => String(p && (p.id || p.productId || p._id || (p.product && (p.product.id || p.product._id)) || '')) === String(id))) {
          nextArr = [...arr, product];
        } else {
          nextArr = arr;
        }
        setIsWished(true);
        try { notify(`Added ${name} to wishlist`, 'success'); } catch (e) {}
        // attempt server-side add if user is signed in
        if (user && API_BASE) {
          try {
            const res = await fetch(`${API_BASE}/api/myList/add`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
              credentials: 'include',
              body: JSON.stringify({ productId: id })
            });
            const body = await res.json().catch(() => null);
            if (res.ok && body && body.data) {
              // merge the server _id into the stored product for future deletes
              const saved = body.data;
              nextArr = nextArr.map(p => (String(p && (p.id || p.productId || p._id || (p.product && (p.product.id || p.product._id)) || '')) === String(id)) ? ({ ...p, _mylistId: saved._id }) : p);
            }
          } catch (e) {
            console.warn('Failed to sync wishlist add', e?.message || e);
          }
        }
      }

      try { localStorage.setItem('wishlist_items', JSON.stringify(nextArr)); } catch (e) {}
      try { window.dispatchEvent(new CustomEvent('wishlist-update', { detail: { items: nextArr } })); } catch (e) {}
      // call external callback if provided
      onToggleWishlist({ id, wished: nextArr.some(p => p.id === id), product: { ...product, isWished: nextArr.some(p => p.id === id) } });
    } catch (err) {
      // fallback: toggle internal state and call callback
      setIsWished((prev) => {
        const next = !prev;
        onToggleWishlist({ id, wished: next, product: { ...product, isWished: next } });
        return next;
      });
    }
  };

  // Keep isWished in sync with the shared wishlist state (localStorage / server sync).
  useEffect(() => {
    let mounted = true;
    const syncFromStorage = () => {
      try {
        const raw = localStorage.getItem('wishlist_items') || '[]';
        const arr = Array.isArray(JSON.parse(raw)) ? JSON.parse(raw) : [];
        const exists = arr.some(p => {
          const pid = p && (p.id || p.productId || p._id || (p.product && (p.product.id || p.product._id)));
          return String(pid) === String(id);
        });
        if (mounted) setIsWished(Boolean(exists));
      } catch (e) {
        // ignore parse errors
      }
    };

    // initial sync
    syncFromStorage();

    const handler = (ev) => {
      try {
        // event.detail.items is the expected shape
        const items = (ev && ev.detail && Array.isArray(ev.detail.items)) ? ev.detail.items : null;
        if (items) {
          const exists = items.some(p => {
            const pid = p && (p.id || p.productId || p._id || (p.product && (p.product.id || p.product._id)));
            return String(pid) === String(id);
          });
          if (mounted) setIsWished(Boolean(exists));
        } else {
          // fallback to reading storage
          syncFromStorage();
        }
      } catch (e) {
        // ignore
      }
    };

    window.addEventListener('wishlist-update', handler);
    // also listen for storage events (other tabs)
    const onStorage = (ev) => {
      if (ev.key === 'wishlist_items') syncFromStorage();
    };
    window.addEventListener('storage', onStorage);

    return () => { mounted = false; window.removeEventListener('wishlist-update', handler); window.removeEventListener('storage', onStorage); };
  }, [id]);

  // handleAddToCart removed because the card uses quantity-aware add handlers

  const handleAddToCartQty = (qty, e) => {
    e?.stopPropagation?.();
    if (!inStock || qty < 1) return;
    if (!user) {
      notify('Please sign in to add items to cart', 'info');
      openLogin();
      return;
    }
    onAddToCart({ id, product, qty });
    notify(`Added ${qty} × ${name} to cart`, 'success');
  };

  const handleCompare = (e) => {
    e?.stopPropagation?.();
    onCompare({ id, product });
  };

  const openQuick = (e) => {
    e?.stopPropagation?.();
    setQuickOpen(true);
    onQuickView({ id, product });
  };
  const closeQuick = () => setQuickOpen(false);

  const maxStock = typeof product.stock === 'number' ? product.stock : (inStock ? 99 : 0);
  const incQuick = () => setQuickQty((q) => {
    const next = Math.min(maxStock, q + 1);
    setQuickBump(true);
    setTimeout(() => setQuickBump(false), 160);
    return next;
  });
  const decQuick = () => setQuickQty((q) => {
    const next = Math.max(1, q - 1);
    setQuickBump(true);
    setTimeout(() => setQuickBump(false), 160);
    return next;
  });
  const { notify } = useNotifications();
  const { user } = useAuth();
  const { openLogin } = useLoginModal();

  const quickAddToCart = () => {
    if (!inStock || quickQty < 1) return;
    if (!user) {
      notify('Please sign in to add items to cart', 'info');
      openLogin();
      return;
    }
    onAddToCart({ id, product, qty: quickQty });
    setQuickOpen(false);
    notify(`Added ${quickQty} × ${name} to cart`, 'success');
  };

  const lowStock = typeof product.stock === 'number' && product.stock > 0 && product.stock <= 5;

  const notifyMe = () => {
    try {
      const key = `notify_${id}`;
      const existing = JSON.parse(localStorage.getItem(key) || '[]');
      existing.push({ date: new Date().toISOString() });
      localStorage.setItem(key, JSON.stringify(existing));
      setNotifyRequested(true);
      notify(`We'll notify you when ${name} is back in stock.`, 'info');
    } catch {
      notify('Could not register notification request', 'error');
    }
  };

  const { formatCurrency, t } = useSettings();

  // When quick view opens, fetch review summary (average + count) from server
  useEffect(() => {
    let mounted = true;
    const fetchSummary = async () => {
      try {
        if (!quickOpen) return;
        const API_BASE = import.meta.env.VITE_API_URL || '';
        if (!API_BASE || !id) return;
        const res = await fetch(`${API_BASE}/api/product/${id}/reviews`);
        if (!mounted || !res.ok) return;
        const data = await res.json().catch(() => null);
        const list = data && (data.reviews || data.data || data) ? (data.reviews || data.data || data) : [];
        if (Array.isArray(list)) {
          const count = list.length;
          const avg = count ? (list.reduce((s, r) => s + (r.rating || 0), 0) / count) : 0;
          setQuickReviewCount(count);
          setQuickReviewAvg(avg);
        }
      } catch (e) {
        // ignore errors for quick view
      }
    };
    fetchSummary();
    return () => { mounted = false; };
  }, [quickOpen, id]);

  const handleDragStart = (e) => {
    try {
    const payload = JSON.stringify({ id, name, price, image: primaryImg });
      // Use text/plain for broad compatibility
      e.dataTransfer.setData('text/plain', payload);
      // also set application/json for stricter consumers
      try { e.dataTransfer.setData('application/json', payload); } catch (xx) { void xx; }
      e.dataTransfer.effectAllowed = 'copy';
    } catch (err) {
      void err;
    }
  };

  return (
    <div
      className="ProductItem relative rounded-2xl p-[1px] bg-gradient-to-r from-emerald-400/70 via-lime-300/70 to-emerald-500/70 shadow-[0_1px_0_rgba(16,185,129,.25),0_10px_24px_rgba(16,185,129,.18)] hover:shadow-[0_6px_28px_rgba(16,185,129,.35)] transition-shadow duration-300"
      draggable
      onDragStart={handleDragStart}
    >
      <div className="rounded-[15px] overflow-hidden bg-white">
        {/* Image */}
        <div className="group imgWrapper w-full overflow-hidden relative">
          <Link to={`/product/${id}`} className="block" onClick={(e) => { try { onProductClick && onProductClick({ id, product }); } catch (err) { /* ignore */ } }}>
            <div className="img h-[250px] overflow-hidden transform-gpu origin-center transition-transform duration-500 group-hover:scale-105">
              {/* Primary image (base layer) */}
              <img
                src={primarySrc}
                alt={name}
                className="w-full h-full object-cover absolute top-0 left-0 opacity-100 transition-opacity duration-300"
                loading="lazy"
                onError={(e) => { try { e.target.src = DEFAULT_PLACEHOLDER; e.target.style.backgroundColor = '#f3f4f6'; } catch (err) {} }}
              />
              {secondaryImg && (
                /* Secondary image overlays the primary and fades in on hover. Both images are positioned identically
                   and use object-cover so switching between them does not shift layout or size. */
                <img
                  src={secondarySrc}
                  alt={`${name} alternate`}
                  className="w-full h-full object-cover absolute top-0 left-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                  loading="lazy"
                  onError={(e) => { try { e.target.src = DEFAULT_PLACEHOLDER; e.target.style.backgroundColor = '#f3f4f6'; } catch (err) {} }}
                />
              )}

              {/* gradient overlay */}
              <div className="imgOverlay absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
            </div>
          </Link>

          {/* Badges - Only show Best Seller */}
          {lowStock && typeof product.stock === 'number' && (
            <span className="absolute top-[50px] left-[10px] px-3 py-1 rounded-full bg-amber-50 text-amber-700 text-xs font-medium z-10">Only {product.stock} left</span>
          )}
          {isNew && (
            <span className="absolute top-[10px] right-[10px] rounded-full bg-gradient-to-r from-sky-500 to-indigo-500 px-3 py-1 text-[12px] font-bold text-white shadow-lg z-10">
              New
            </span>
          )}
          {/* Best Seller badge */}
          {isBestSeller && (
            <span className="absolute top-[10px] right-[10px] rounded-full bg-gradient-to-r from-amber-500 to-orange-500 px-3 py-1 text-[12px] font-bold text-white shadow-lg z-10">
              Best Seller
            </span>
          )}

          {!inStock && (
            <div className="stockOverlay absolute inset-0 bg-black/30 text-white flex items-center justify-center text-sm font-semibold z-10">
              Out of stock
            </div>
          )}

          {/* Action buttons */}
          <div className="actions absolute -top-40 right-3 flex flex-col gap-2 z-10 items-center w-[50px] transition-all duration-300 group-hover:top-[15px] opacity-0 group-hover:opacity-100">
            <Tooltip title="Quick view" placement="left">
              <Button onClick={openQuick} className="!w-[40px] !h-[40px] !min-w-[40px] !rounded-full !text-emerald-700 !bg-white hover:!bg-emerald-500 hover:!text-white shadow-md">
                <MdZoomOutMap className="text-[20px]" />
              </Button>
            </Tooltip>

            <Tooltip title="Compare" placement="left">
              <Button onClick={handleCompare} className="!w-[40px] !h-[40px] !min-w-[40px] !rounded-full !text-emerald-700 !bg-white hover:!bg-emerald-500 hover:!text-white shadow-md">
                <IoGitCompareOutline className="text-[20px]" />
              </Button>
            </Tooltip>

            <Tooltip title={isWished ? "Remove from wishlist" : "Add to wishlist"} placement="left">
              <Button onClick={handleWishlist} className="!w-[40px] !h-[40px] !min-w-[40px] !rounded-full !text-emerald-700 !bg-white hover:!bg-emerald-500 hover:!text-white shadow-md">
                {isWished ? (
                  <FaHeart className="text-[20px] text-rose-500" />
                ) : (
                  <FaRegHeart className="text-[20px]" />
                )}
              </Button>
            </Tooltip>
          </div>
        </div>

        {/* Info */}
        <div className="info p-3 text-center py-4">
          <h6 className="text-[12px] font-semibold text-emerald-600 uppercase tracking-wide">
            <Link to={`/category/${String(category).toLowerCase() || ''}`} className="link hover:text-emerald-700">
              {category}
            </Link>
          </h6>

          <h3 className="title text-[15px] mt-1 mb-1 font-semibold text-gray-800">
            <Link to={`/product/${id}`} className="link transition-colors duration-200 hover:text-emerald-600 line-clamp-2" onClick={(e) => { try { onProductClick && onProductClick({ id, product }); } catch (err) { /* ignore */ } }}>
              {name}
            </Link>
          </h3>

          <div className="flex items-center justify-center gap-1 mt-1">
            <Rating name={`rating-${id}`} value={Number(rating) || 0} precision={0.5} size="small" readOnly />
            <span className="text-xs text-gray-500">({ratingCount})</span>
          </div>

          <div className="flex items-center justify-center mt-2">
            <span className="text-emerald-700 font-semibold text-[16px]">{formatCurrency(Number(price))}</span>
          </div>

          {/* Sold label */}
          <div className="flex items-center justify-center mt-1">
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-gray-500 text-white">
              ({sales || 0} Sold)
            </span>
          </div>

          {/* Stock count shown on card */}
          <div className="mt-2">
            {typeof product.stock === 'number' ? (
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-block w-3 h-3 rounded-full ${
                      product.stock > 10 ? 'bg-emerald-500' : product.stock > 5 ? 'bg-amber-500' : 'bg-red-500'
                    }`}
                  ></span>
                  <span className={`text-sm font-medium ${
                    product.stock > 10 ? 'text-emerald-700' : product.stock > 5 ? 'text-amber-700' : 'text-red-700'
                  }`}>
                    {product.stock > 99 ? '99+' : product.stock} available
                  </span>
                </div>
                {/* Stock level bar */}
                <div className="w-full bg-gray-200 rounded-full h-1.5">
                  <div
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      product.stock > 10 ? 'bg-emerald-500' : product.stock > 5 ? 'bg-amber-500' : 'bg-red-500'
                    }`}
                    style={{ width: `${Math.min((product.stock / 50) * 100, 100)}%` }}
                  ></div>
                </div>
              </div>
            ) : (
              <span className="text-sm">{inStock ? <span className="font-medium text-emerald-600">In stock</span> : <span className="font-medium text-red-600">Out of stock</span>}</span>
            )}
          </div>

          <div className="mt-3 flex items-center justify-center">
            <div className="flex items-center gap-3">
              <div className="inline-flex items-center border rounded-md bg-white" style={{ overflow: 'visible' }}>
                <IconButton
                  size="small"
                  onClick={() => { setMainQty(q => Math.max(1, q-1)); setMainBump(true); setTimeout(() => setMainBump(false), 160); }}
                  aria-label="Decrease"
                  className="w-8 h-8"
                >
                  <RemoveIcon fontSize="small" />
                </IconButton>
                <div
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') { setMainQty(q => Math.min(maxStock, q+1)); setMainBump(true); setTimeout(() => setMainBump(false), 160); }
                    if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') { setMainQty(q => Math.max(1, q-1)); setMainBump(true); setTimeout(() => setMainBump(false), 160); }
                  }}
                  className={`px-3 py-2 min-w-[2.25rem] text-center select-none text-sm ${mainBump ? 'transform scale-105 transition-transform duration-150' : ''}`}
                >{mainQty}</div>
                <IconButton
                  size="small"
                  onClick={() => { setMainQty(q => Math.min(maxStock, q+1)); setMainBump(true); setTimeout(() => setMainBump(false), 160); }}
                  aria-label="Increase"
                  className="w-8 h-8"
                >
                  <AddIcon fontSize="small" />
                </IconButton>
              </div>
              <Tooltip title={inStock ? t("add_to_cart") : t("unavailable")} placement="top">
                <span>
                  <IconButton
                    onClick={(e) => { handleAddToCartQty(mainQty, e); }}
                    disabled={!inStock}
                    aria-label={inStock ? t("add_to_cart") : t("unavailable")}
                    className="!rounded-full !px-4 !py-2 !text-sm bg-gradient-to-r from-emerald-500 to-lime-500 hover:from-emerald-600 hover:to-lime-600 shadow-md disabled:!bg-gray-300 disabled:!text-gray-600 text-white"
                    size="medium"
                  >
                    <ShoppingCartIcon />
                  </IconButton>
                </span>
              </Tooltip>
            </div>
          </div>
        </div>
      </div>

      {/* Quick View Dialog */}
      <Dialog open={quickOpen} onClose={closeQuick} maxWidth="md" fullWidth>
        <DialogContent className="relative p-0 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100">
          <IconButton
            aria-label="Close"
            onClick={closeQuick}
            className="!absolute !top-2 !right-2 !bg-white/80 hover:!bg-white dark:!bg-gray-700/80 dark:hover:!bg-gray-700"
            size="small"
          >
            <MdClose />
          </IconButton>

          <div className="md:flex gap-6 p-4">
              <div className="md:w-1/2 w-full">
                <div className="rounded-md overflow-hidden border bg-white dark:bg-gray-700 p-2">
                  <Magnifier src={selectedQuickImage} alt={name} zoom={3} lensSize={260} />

                  {/* Thumbnails carousel (scroll-snap) */}
                  <div className="mt-3 overflow-x-auto flex gap-2 snap-x snap-mandatory py-1">
                    {images.map((src, i) => (
                      <button
                        key={i}
                        onClick={() => setSelectedQuickImage(resolveSrc(src))}
                        className={`flex-shrink-0 w-20 h-16 rounded-md overflow-hidden border snap-start ${selectedQuickImage === resolveSrc(src) ? 'ring-2 ring-amber-300' : 'border-gray-200 hover:border-amber-300 dark:border-gray-600 dark:hover:border-amber-300'}`}
                      >
                        <img src={resolveSrc(src)} alt={`${name} ${i+1}`} className="w-full h-full object-cover" onError={(e) => { try { e.target.src = DEFAULT_PLACEHOLDER; e.target.style.backgroundColor = '#f3f4f6'; } catch (err) {} }} />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            <div className="md:w-1/2 w-full mt-4 md:mt-0">
              <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-100">{name}</h2>
              <div className="flex items-center gap-2 mt-1">
                <Rating value={Number(quickReviewAvg) || 0} precision={0.5} size="small" readOnly />
                <span className="text-xs text-gray-500 dark:text-gray-400">{quickReviewCount} reviews</span>
              </div>

              <div className="flex items-center justify-center mt-3">
                <span className="text-emerald-700 dark:text-emerald-400 font-semibold text-[18px]">{formatCurrency(Number(price))}</span>
              </div>

              {/* Sold label */}
              <div className="flex items-center gap-2 mt-2">
                <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-gray-500 text-white">
                  ({sales || 0} Sold)
                </span>
              </div>

              <p className="text-sm text-gray-600 dark:text-gray-300 mt-3">{description}</p>

              {/* Recommendations removed from quick view per request */}

              <div className="mt-4 flex gap-3">
                <div className="flex items-center gap-3">
                  <div className="inline-flex items-center border rounded-md bg-white dark:bg-gray-700" style={{ overflow: 'visible' }}>
                    <IconButton size="small" onClick={() => { decQuick(); }} aria-label="Decrease" className="w-8 h-8">
                      <RemoveIcon fontSize="small" />
                    </IconButton>
                    <div
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'ArrowUp' || e.key === 'ArrowRight') { incQuick(); }
                        if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') { decQuick(); }
                      }}
                      className={`px-3 py-2 min-w-[2.25rem] text-center select-none text-sm ${quickBump ? 'transform scale-105 transition-transform duration-150' : ''}`}
                    >{quickQty}</div>
                    <IconButton size="small" onClick={() => { incQuick(); }} aria-label="Increase" className="w-8 h-8">
                      <AddIcon fontSize="small" />
                    </IconButton>
                  </div>
                  <Tooltip title={inStock ? `Add ${quickQty} to cart` : t("unavailable")} placement="top">
                    <span>
                      <IconButton
                        onClick={quickAddToCart}
                        disabled={!inStock}
                        aria-label={inStock ? `Add ${quickQty} to cart` : t("unavailable")}
                        className="!rounded-full !px-3 !py-2 bg-gradient-to-r from-emerald-500 to-lime-500 hover:from-emerald-600 hover:to-lime-600 text-white"
                        size="medium"
                      >
                        <ShoppingCartIcon />
                      </IconButton>
                    </span>
                  </Tooltip>
                </div>
                <Button variant="outlined" onClick={handleWishlist} className="!normal-case !rounded-full !border-gray-300 dark:!border-gray-600 !text-gray-700 dark:!text-gray-300 hover:!bg-gray-50 dark:hover:!bg-gray-700">
                  {isWished ? "Wishlisted" : "Add to wishlist"}
                </Button>
              </div>

              <div className="mt-4 space-y-3">
                {/* Stock Display */}
                {typeof product.stock === 'number' ? (
                  <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-3">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-block w-3 h-3 rounded-full ${
                            product.stock > 10 ? 'bg-emerald-500' : product.stock > 5 ? 'bg-amber-500' : 'bg-red-500'
                          }`}
                        ></span>
                        <span className={`text-sm font-medium ${
                          product.stock > 10 ? 'text-emerald-700 dark:text-emerald-400' : product.stock > 5 ? 'text-amber-700 dark:text-amber-400' : 'text-red-700 dark:text-red-400'
                        }`}>
                          {product.stock} units available
                        </span>
                      </div>
                      {lowStock && (
                        <span className="px-2 py-1 rounded-full bg-amber-100 dark:bg-amber-900 text-amber-800 dark:text-amber-200 text-xs font-medium">Low stock</span>
                      )}
                    </div>
                    {/* Stock level bar */}
                    <div className="w-full bg-gray-200 dark:bg-gray-600 rounded-full h-2">
                      <div
                        className={`h-2 rounded-full transition-all duration-300 ${
                          product.stock > 10 ? 'bg-emerald-500' : product.stock > 5 ? 'bg-amber-500' : 'bg-red-500'
                        }`}
                        style={{ width: `${Math.min((product.stock / 50) * 100, 100)}%` }}
                      ></div>
                    </div>
                    <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400 mt-1">
                      <span>0</span>
                      <span>50+</span>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className={`inline-block w-3 h-3 rounded-full ${inStock ? 'bg-emerald-500' : 'bg-red-500'}`}></span>
                    <span className={`text-sm font-medium ${inStock ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'}`}>
                      {inStock ? 'In stock' : 'Out of stock'}
                    </span>
                  </div>
                )}

                {!inStock && (
                  <div className="flex justify-center">
                    <Button variant="outlined" onClick={notifyMe} className="!normal-case !rounded-full !text-sm !border-red-300 dark:!border-red-600 !text-red-600 dark:!text-red-400 hover:!bg-red-50 dark:hover:!bg-red-900">
                      {notifyRequested ? 'Notification requested' : 'Notify when available'}
                    </Button>
                  </div>
                )}
              </div>

              {/* Notifications are handled globally via NotificationsProvider */}

              <div className="mt-4 text-xs text-gray-500 dark:text-gray-400">
                <span>Category: </span>
                <Link to={`/category/${String(category).toLowerCase() || ''}`} className="underline hover:text-emerald-600 dark:hover:text-emerald-400">
                  {category}
                </Link>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ProductItem;
