import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

const CART_KEY = 'app.cart';
const SAVED_KEY = 'app.saved';

const CartContext = createContext({});

export const CartProvider = ({ children }) => {
  const [items, setItems] = useState(() => {
    try { return JSON.parse(localStorage.getItem(CART_KEY)) || []; } catch { return []; }
  });
  const [saved, setSaved] = useState(() => {
    try { return JSON.parse(localStorage.getItem(SAVED_KEY)) || []; } catch { return []; }
  });

  useEffect(() => { localStorage.setItem(CART_KEY, JSON.stringify(items)); }, [items]);
  useEffect(() => { localStorage.setItem(SAVED_KEY, JSON.stringify(saved)); }, [saved]);

  const addItem = (product) => {
    // support callers that pass a wrapper: { id, product, qty }
    // unwrap to the actual product object when needed
    // normalize if caller passed a raw id (string) instead of object
    const rawProduct = (product && product.product) ? { ...(product.product || {}), id: product.id ?? product.product.id, qty: product.qty ?? product.product.qty } : (typeof product === 'string' || typeof product === 'number' ? { id: product } : product);
    // always add locally (support guest carts)
    // maintain full cart view in UI
    // normalize common fields so the cart UI has name/title and image available
    const productId = rawProduct?.productId || rawProduct?.id || rawProduct?.pid || null;
    const name = rawProduct?.name || rawProduct?.title || rawProduct?.label || '';
    const price = rawProduct?.price || rawProduct?.unitPrice || rawProduct?.amount || 0;
    const qty = rawProduct?.qty || rawProduct?.quantity || 1;
    // image may be a string, an object, or stored as images[0]
    let img = rawProduct?.img || rawProduct?.image || null;
    if (!img && Array.isArray(rawProduct?.images) && rawProduct.images.length > 0) {
      const first = rawProduct.images[0];
      img = typeof first === 'string' ? first : (first.url || first.src || first.path || null);
    }
    // also try nested productId images (when callers pass a product wrapper)
    if (!img && rawProduct?.productId && rawProduct.productId.images && rawProduct.productId.images.length > 0) {
      const first = rawProduct.productId.images[0];
      img = typeof first === 'string' ? first : (first.url || first.src || first.path || null);
    }
    // resolve relative image paths against API base so Avatar/img tags can fetch them
    const resolveSrc = (src) => {
      if (!src) return null;
      if (typeof src !== 'string') return null;
      if (src.startsWith('http://') || src.startsWith('https://') || src.startsWith('data:')) return src;
      const API_BASE = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE || '';
      if (!API_BASE) return src.startsWith('/') ? src : `/${src}`;
      return `${API_BASE.replace(/\/$/, '')}/${src.replace(/^\//, '')}`;
    };
    img = resolveSrc(img);

    // Log the addItem action with metadata including image
    const logData = {
      action: 'addItem',
      id: productId,
      title: name,
      qty,
      img,
      timestamp: new Date().toISOString(),
    };
    console.log(`[${logData.timestamp}] ${logData.action}: Adding ${logData.qty} × ${logData.title} (id: ${logData.id}, img: ${logData.img || 'none'}) to cart`);

    const mapped = {
      // use a stable id for the preview (prefer provided id or productId)
      id: rawProduct?.id || rawProduct?._id || productId || `preview-${Date.now()}`,
      productId,
      name,
      title: name, // some callers expect title
      price,
      qty,
      image: img,
      img,
    };

    setItems((cur) => {
      // Check if product already exists in cart
      const existingIndex = cur.findIndex(i => i.productId === mapped.productId);
      if (existingIndex >= 0) {
        // Increment quantity of existing item
        const updated = [...cur];
        updated[existingIndex] = { ...updated[existingIndex], qty: updated[existingIndex].qty + qty };
        return updated;
      } else {
        // Add new item
        return [...cur, mapped];
      }
    });

    // if user is authenticated, attempt to persist to server and then refresh canonical server cart
    (async () => {
      try {
        const user = JSON.parse(localStorage.getItem('app.user') || 'null');
        if (!user) return; // guest
        const base = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
        const productIdToSend = rawProduct?.productId || rawProduct?.id || rawProduct?._id;
        if (!productIdToSend) return;

        // debug: log payload before sending so we can inspect in devtools
        const payload = { productId: productIdToSend };
        console.debug('cart.add: sending payload', payload);

        const resp = await fetch(`${base}/api/cart/add`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }).catch((err) => {
          console.warn('cart.add: network error', err);
          return null;
        });
        if (!resp) return;
        if (!resp.ok) {
          // attempt to read JSON error body for debugging
          let body = null;
          try { body = await resp.json(); } catch (e) { body = await resp.text().catch(() => null); }
          console.warn('cart.add: server returned non-ok', resp.status, body);
        }
        // do not immediately refresh the full server cart to avoid showing past items
        // server will still receive the add request and the canonical cart can be
        // fetched later (e.g. on page load or explicit refresh)
      } catch (e) {
        // ignore network errors
      }
    })();

    // If we don't have an image but we do have a productId, try fetching product details
    // (non-blocking) so the cart preview can show an image.
    (async () => {
      try {
        if (!mapped.img && mapped.productId) {
          const base = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
          const pid = mapped.productId;
          try {
            const r = await fetch(`${base}/api/product/${encodeURIComponent(pid)}`);
            if (r.ok) {
              const jd = await r.json();
              const prod = jd && jd.product ? jd.product : null;
              if (prod) {
                const first = (prod.images && prod.images[0]) || prod.image || null;
                const imgUrl = first && typeof first === 'object' ? (first.url || first.src || first.path || null) : first;
                if (imgUrl) {
                  const resolved = (function resolveSrc(src) {
                    if (!src) return null; if (typeof src !== 'string') return null;
                    if (src.startsWith('http://') || src.startsWith('https://') || src.startsWith('data:')) return src;
                    const API_BASE = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE || '';
                    if (!API_BASE) return src.startsWith('/') ? src : `/${src}`;
                    return `${API_BASE.replace(/\/$/, '')}/${src.replace(/^\//, '')}`;
                  }(imgUrl));
                  const updated = { ...mapped, img: resolved, image: resolved };
                  setItems((prev) => prev.map((it) => (it.id === mapped.id ? { ...it, img: resolved, image: resolved } : it)));
                }
              }
            }
          } catch (e) { /* ignore product lookup errors */ }
        }
      } catch (e) { /* ignore */ }
    })();
  };

  const removeItem = (id) => {
    setItems((cur) => cur.filter((i) => i.id !== id));

    // If this was a preview-only item (client-generated id like 'preview-...'), skip server delete
    try {
      if (String(id).startsWith('preview-')) return;
    } catch (e) {}

    // attempt server-side removal if user is authenticated
    (async () => {
      try {
        const user = JSON.parse(localStorage.getItem('app.user') || 'null');
        if (!user) return; // nothing to do for guests
        const base = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
        // server accepts id as cartItemId or productId; send as query param
        try {
          const resp = await fetch(`${base}/api/cart/delete-cart-item?id=${encodeURIComponent(id)}`, {
            method: 'DELETE',
            credentials: 'include',
          });
          if (!resp.ok) {
            let body = null;
            try { body = await resp.json(); } catch (e) { body = await resp.text().catch(() => null); }
            console.warn('removeItem: server returned non-ok', resp.status, body);
            // Don't treat 404 as a fatal error - item might have been removed already
            if (resp.status === 404) {
              console.log('removeItem: item not found, assuming already removed');
            }
          }
        } catch (err) { console.warn('removeItem: delete request failed', err); }
      } catch (e) {
        // ignore
      }
    })();
  };

  const changeQty = (id, qty) => {
    const normalized = Math.max(1, Number(qty) || 1);
    setItems((cur) => cur.map((i) => i.id === id ? { ...i, qty: normalized } : i));

    // attempt to update server quantity if user is signed in
    (async () => {
      try {
        const user = JSON.parse(localStorage.getItem('app.user') || 'null');
        if (!user) return;
        const base = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
        // server expects cartItemId (the _id) and qty
        await fetch(`${base}/api/cart/update-qty`, {
          method: 'PUT',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ cartItemId: id, qty: normalized }),
        }).catch(() => {});
      } catch (e) {}
    })();
  };

  const clearCart = () => setItems([]);

  // fetch cart items from server and replace local cart state
  const fetchCartFromServer = async () => {
    try {
      const base = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
      // if there are guest items in localStorage, try to merge them into server cart first
      try {
        const guest = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
        const user = JSON.parse(localStorage.getItem('app.user') || 'null');
        if (Array.isArray(guest) && guest.length > 0 && user) {
          for (const g of guest) {
            try {
              const productId = g.productId || g.id;
              if (!productId) continue;
              // fire-and-forget add; server will ignore duplicates
              // eslint-disable-next-line no-await-in-loop
              await fetch(`${base}/api/cart/add`, {
                method: 'POST',
                credentials: 'include',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ productId }),
              }).catch(() => {});
            } catch (e) { /* ignore per-item errors */ }
          }
        }
      } catch (e) {
        // continue even if merging fails
      }

      const res = await fetch(`${base}/api/cart/get`, { credentials: 'include' });
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.data) {
        // map server cart items to client shape; normalize `img` and also keep `image` for compatibility
        const mapped = (data.data || []).map((ci) => {
          const rawImg = (ci.productId && ci.productId.images && ci.productId.images[0]) || ci.productId?.image || null;
          // rawImg may be a string URL or an object; try common fields
          const img = rawImg && typeof rawImg === 'object' ? (rawImg.url || rawImg.src || rawImg.path || null) : rawImg;
          return {
            id: ci._id,
            productId: ci.productId?._id || ci.productId,
            name: ci.productId?.name || ci.productId?.title || (ci.productId && ci.productId.name) || '',
            price: ci.price || ci.productId?.price || 0,
            qty: ci.quantity || 1,
            image: rawImg || null,
            img,
          };
        });
        setItems(mapped);
      }
    } catch (e) {
      // ignore fetch errors
    }
  };

  const saveForLater = (id) => {
    setItems((cur) => {
      const found = cur.find((i) => i.id === id);
      if (!found) return cur;
      setSaved((s) => [...s, found]);
      return cur.filter((i) => i.id !== id);
    });
  };

  const moveToCart = (id) => {
    setSaved((cur) => {
      const found = cur.find((i) => i.id === id);
      if (!found) return cur;
      setItems((s) => [...s, { ...found, qty: found.qty || 1 }]);
      return cur.filter((i) => i.id !== id);
    });
  };

  const value = useMemo(() => ({
    items,
    saved,
    addItem,
    removeItem,
    changeQty,
    clearCart,
    fetchCartFromServer,
    saveForLater,
    moveToCart,
  }), [items, saved]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};

export const useCart = () => useContext(CartContext);

export default CartContext;
