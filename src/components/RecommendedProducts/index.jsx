import React, { useEffect, useState } from 'react';
import ProductsSlider from '../ProductsSlider';
import { useAuth } from '../../context/AuthContext.jsx';

// RecommendedProducts
// Props:
// - productId: id of the current product to base recommendations on
// - limit: number of recommended items to fetch
const RecommendedProducts = ({ productId, limit = 6 }) => {
  const [products, setProducts] = useState([]);

  const { user, token } = useAuth() || {};

  useEffect(() => {
    let mounted = true;

    (async () => {
      try {
        const API_BASE = import.meta.env.VITE_API_URL || '';
        if (!API_BASE) return;
        let res;

        // Build request options - include credentials/auth when user is logged in.
        const reqOpts = {
          credentials: user ? 'include' : 'same-origin',
          headers: {},
        };
        if (token) {
          reqOpts.headers.Authorization = `Bearer ${token}`;
        }

        // If we have a productId, try the recommendations endpoint first (server can use user context
        // to return personalized co-purchase/similar-item recommendations when Authorization is present).
        if (productId) {
          const url = `${API_BASE}/api/product/recommendations?productId=${encodeURIComponent(productId)}&limit=${limit}&_=${Date.now()}`;
          res = await fetch(url, reqOpts);
          if (mounted && res && res.ok) {
            const body = await res.json().catch(() => null);
            if (body && Array.isArray(body.data) && body.data.length) {
              const mapped = body.data.map((p) => ({
                id: p._id || p.id,
                name: p.name,
                category: p.catName || p.category || '',
                images: p.images || (p.image ? [p.image] : []),
                price: p.price || 0,
                rating: (() => {
                  if (!Array.isArray(p.reviews) || p.reviews.length === 0) return 0;
                  return p.reviews.reduce((s, r) => s + (r.rating || 0), 0) / p.reviews.length;
                })(),
                ratingCount: Array.isArray(p.reviews) ? p.reviews.length : 0,
                inStock: typeof p.stock === 'number' ? p.stock > 0 : true,
                stock: p.stock,
              }));
              setProducts(mapped);
              // track impression for recommendations when using product-specific recommendations
              try {
                const context = 'product_details';
                const ids = mapped.map(m => m.id);
                const trackUrl = `${API_BASE}/api/analytics/recommendations/impression`;
                const body = { context, productId: productId || null, recommendedIds: ids, timestamp: Date.now() };
                const headers = { 'Content-Type': 'application/json' };
                if (token) headers['Authorization'] = `Bearer ${token}`;
                fetch(trackUrl, { method: 'POST', headers, credentials: token ? 'include' : 'same-origin', body: JSON.stringify(body), keepalive: true }).catch(() => {});
              } catch (e) {
                /* ignore */
              }
              return;
            }
          }
        }

        // If no productId or recommendations empty, fetch top products as a general recommendation list
        const topRes = await fetch(`${API_BASE}/api/product/top?metric=orders&limit=${limit}`, { credentials: 'include' });
        if (!mounted) return;
        if (!topRes.ok) return;
        const topBody = await topRes.json().catch(() => null);
        if (topBody && Array.isArray(topBody.data)) {
          const mapped = topBody.data.map((p) => ({
            id: p._id || p.id,
            name: p.name,
            category: p.catName || p.category || '',
            images: p.images || (p.image ? [p.image] : []),
            price: p.price || 0,
            rating: (() => {
              if (!Array.isArray(p.reviews) || p.reviews.length === 0) return 0;
              return p.reviews.reduce((s, r) => s + (r.rating || 0), 0) / p.reviews.length;
            })(),
            ratingCount: Array.isArray(p.reviews) ? p.reviews.length : 0,
            inStock: typeof p.stock === 'number' ? p.stock > 0 : true,
            stock: p.stock,
          }));
          setProducts(mapped);
          // track impression for recommendations (send once)
          try {
            const context = productId ? 'product_details' : 'home';
            const ids = mapped.map(m => m.id);
            const trackUrl = `${API_BASE}/api/analytics/recommendations/impression`;
            const body = { context, productId: productId || null, recommendedIds: ids, timestamp: Date.now() };
            // include token when available so server can tie to user
            const headers = { 'Content-Type': 'application/json' };
            if (token) headers['Authorization'] = `Bearer ${token}`;
            // use keepalive so navigation won't cancel the request
            fetch(trackUrl, { method: 'POST', headers, credentials: token ? 'include' : 'same-origin', body: JSON.stringify(body), keepalive: true }).catch(() => {});
          } catch (e) {
            // ignore tracking errors
          }
        }
      } catch (err) {
        // ignore; no recommendations available
        console.debug('RecommendedProducts: fetch error', err);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [productId, limit]);

  if (!products || products.length === 0) return null;

  // click handler to track item clicks (use keepalive so navigation isn't blocked)
  const handleProductClick = ({ id: clickedId, product: clickedProduct } = {}) => {
    try {
      const API_BASE = import.meta.env.VITE_API_URL || '';
      if (!API_BASE || !clickedId) return;
      const context = productId ? 'product_details' : 'home';
      const trackUrl = `${API_BASE}/api/analytics/recommendations/click`;
      const payload = { context, productId: productId || null, itemId: clickedId, timestamp: Date.now() };
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      // use keepalive to improve chance the request is sent during navigation
      fetch(trackUrl, { method: 'POST', headers, credentials: token ? 'include' : 'same-origin', body: JSON.stringify(payload), keepalive: true }).catch(() => {});
    } catch (e) {
      // ignore
    }
  };

  return (
    <div className="mt-6">
      <h4 className="text-lg font-semibold mb-3">You might also like</h4>
      <ProductsSlider items={4} products={products} onProductClick={handleProductClick} />
    </div>
  );
};

export default RecommendedProducts;
