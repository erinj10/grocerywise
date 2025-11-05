import React, { useMemo, useState } from "react";
import { io as ioClient } from 'socket.io-client';
import SideBar from "../../components/SideBar";
import Typography from "@mui/material/Typography";
import Breadcrumbs from "@mui/material/Breadcrumbs";
import Link from "@mui/material/Link";
import ProductItem from "../../components/ProductItem";
import { useSettings } from "../../context/SettingsContext";
import {
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  IconButton,
  Tooltip,
  Chip,
  Switch,
  Pagination,
  Divider,
  Skeleton,
} from "@mui/material";
import { ViewModule, ViewComfy, GridOn, LocalOffer, ClearAll } from "@mui/icons-material";
import { useNavigate, useLocation } from 'react-router-dom';

import { useAuth } from '../../context/AuthContext.jsx';
import { useNotifications } from '../../context/NotificationsContext.jsx';
import { useCart } from '../../context/CartContext.jsx';
import { useLoginModal } from '../../context/LoginModalContext.jsx';
// Initially use local catalog as fallback; override with server data when available
import PRODUCT_CATALOG from '../../data/productCatalog';
import { useEffect } from 'react';

const ProductListing = () => {
  const { formatCurrency } = useSettings();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const { notify } = useNotifications();
  const { addItem } = useCart();
  const { openLogin } = useLoginModal();

  const PRODUCT_LIST_CACHE_KEY = 'product_list';
  // Try to read a lightweight cached product list so returning users see content instantly
  let _cachedList = null;
  try {
    const raw = localStorage.getItem(PRODUCT_LIST_CACHE_KEY);
    _cachedList = raw ? JSON.parse(raw) : null;
  } catch (e) {
    _cachedList = null;
  }

  const hasCache = Boolean(_cachedList && Array.isArray(_cachedList) && _cachedList.length > 0);

  // Products (server-backed only). Start with empty array and wait for server data.
  const [allProducts, setAllProducts] = React.useState(() => []);
  const [loading, setLoading] = useState(true);

  // Fetch products from API on mount - only show real products from server
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const API_BASE = import.meta.env.VITE_API_URL || '';
        if (!API_BASE) {
          console.warn('No API base URL configured, showing empty product list');
          setLoading(false);
          return;
        }
        const res = await fetch(`${API_BASE}/api/product/getProducts?page=1&perPage=1000`);
        if (!res.ok) {
          console.error('Failed to fetch products:', res.status, res.statusText);
          setLoading(false);
          return;
        }
        const body = await res.json();
        if (!mounted) return;
        if (body && body.data && Array.isArray(body.data)) {
          const mapped = body.data.map(p => ({
            id: p._id,
            name: p.name,
            title: p.name,
            price: p.price,
            oldPrice: p.oldPrice,
            rating: p.rating || 0,
            ratingCount: p.ratingCount || 0,
            // sales may be stored as `sales` or `salesCount` on some records; fall back to 0
            sales: p.sales || p.salesCount || 0,
            inStock: p.stock > 0,
            stock: p.stock,
            category: p.catName || (p.catId && p.catId.name) || '',
            description: p.description || '',
            images: Array.isArray(p.images) ? p.images : [],
            isBestSeller: p.isBestSeller || false, // sync from admin
          }));
          console.log(`Loaded ${mapped.length} real products from server`);
          setAllProducts(mapped);
          try { localStorage.setItem(PRODUCT_LIST_CACHE_KEY, JSON.stringify(mapped)); } catch (e) {}
        } else {
          console.warn('Invalid response format from products API');
        }
      } catch (e) {
        console.error('Failed to fetch products for listing:', e);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, []);

  const [selectedCategories, setSelectedCategories] = useState([]);
  const [priceRange, setPriceRange] = useState([0, 200]);
  const [rating, setRating] = useState(0);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [onSaleOnly, setOnSaleOnly] = useState(false);
  const [searchTerm, setSearchTerm] = useState(() => {
    const params = new URLSearchParams(location.search);
    return params.get('search') || "";
  });

  // Sync searchTerm with URL params on location change
  React.useEffect(() => {
    const params = new URLSearchParams(location.search);
    setSearchTerm(params.get('search') || "");
  }, [location.search]);

  const [sortBy, setSortBy] = useState("relevance");
  const [viewCols, setViewCols] = useState(4); // 2, 3, or 4
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);

  const minPrice = useMemo(() => allProducts.length > 0 ? Math.min(...allProducts.map((p) => p.price)) : 0, [allProducts]);
  const maxPrice = useMemo(() => allProducts.length > 0 ? Math.max(...allProducts.map((p) => p.price)) : 200, [allProducts]);

  // Initialize priceRange to min/max of dataset
  React.useEffect(() => {
    if (allProducts.length > 0) {
      setPriceRange([Math.floor(minPrice), Math.ceil(maxPrice)]);
    }
  }, [minPrice, maxPrice, allProducts.length]);

  // Reset page on filter change
  React.useEffect(() => {
    setPage(1);
  }, [selectedCategories, priceRange, rating, inStockOnly, onSaleOnly, searchTerm, sortBy]);

  const [categories, setCategories] = useState([]);

  // Try to load authoritative categories from server and compute counts from local products
  React.useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const API_BASE = import.meta.env.VITE_API_URL || '';
        if (!API_BASE) return;
        const res = await fetch(`${API_BASE}/api/category`);
        if (!res.ok) return;
        const body = await res.json();
        if (!mounted) return;
        if (body && body.data) {
          // Build a map from every category name to its top-level parent name.
          // This lets us aggregate counts under parent categories (show parents only).
          const nameToTopParent = {};
          const walk = (nodes, topParent = null) => {
            nodes.forEach((n) => {
              const currentTop = topParent || n.name;
              nameToTopParent[n.name] = currentTop;
              if (Array.isArray(n.children) && n.children.length) walk(n.children, currentTop);
            });
          };
          walk(body.data || []);

          // Identify unique top-level parent names
          const parentSet = new Set(Object.values(nameToTopParent));

          // compute counts for top-level parents by mapping each product's category to its top parent
          const map = new Map();
          parentSet.forEach((name) => map.set(name, 0));
          allProducts.forEach((p) => {
            const top = nameToTopParent[p.category] || p.category;
            map.set(top, (map.get(top) || 0) + 1);
          });
          const merged = Array.from(map.entries()).map(([name, count]) => ({ name, count }));
          setCategories(merged);
        }
      } catch (e) {
        console.error('Failed to fetch categories for listing', e);
      }
    })();
    return () => { mounted = false; };
  }, [allProducts]);

  // realtime subscription: refresh categories counts when server notifies changes
  React.useEffect(() => {
    const API_BASE = import.meta.env.VITE_API_URL || '';
    if (!API_BASE) return;
    const socket = ioClient(API_BASE);
    const handler = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/category`);
        if (!res.ok) return;
        const body = await res.json();
        if (body && body.data) {
          // Same aggregation as initial fetch: map every category to its top-level parent
          const nameToTopParent = {};
          const walk = (nodes, topParent = null) => {
            nodes.forEach((n) => {
              const currentTop = topParent || n.name;
              nameToTopParent[n.name] = currentTop;
              if (Array.isArray(n.children) && n.children.length) walk(n.children, currentTop);
            });
          };
          walk(body.data || []);

          const parentSet = new Set(Object.values(nameToTopParent));
          const map = new Map();
          parentSet.forEach((name) => map.set(name, 0));
          allProducts.forEach((p) => {
            const top = nameToTopParent[p.category] || p.category;
            map.set(top, (map.get(top) || 0) + 1);
          });
          const merged = Array.from(map.entries()).map(([name, count]) => ({ name, count }));
          setCategories(merged);
        }
      } catch (e) {
        console.error('Failed to refresh categories for listing after socket event', e);
      }
    };
    socket.on('categories:changed', handler);
    // when products change on server, re-fetch products & categories
    const productsHandler = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/product/getProducts?page=1&perPage=1000`);
        if (!res.ok) return;
        const body = await res.json();
        if (body && body.data) {
          const mapped = (body.data || []).map(p => {
            return {
              id: p._id,
              name: p.name,
              title: p.name,
              price: p.price,
              oldPrice: p.oldPrice,
              rating: p.rating || 0,
              ratingCount: p.ratingCount || 0,
              // sales may be stored as `sales` or `salesCount` on some records; fall back to 0
              sales: p.sales || p.salesCount || 0,
              inStock: p.stock > 0,
              stock: p.stock,
              category: p.catName || (p.catId && p.catId.name) || '',
              description: p.description || '',
              images: Array.isArray(p.images) ? p.images : [],
              isBestSeller: p.isBestSeller || false, // sync from admin
            };
          });
          setAllProducts(mapped);
          try { localStorage.setItem(PRODUCT_LIST_CACHE_KEY, JSON.stringify(mapped)); } catch (e) {}
        }
      } catch (e) {
        console.error('Failed to refresh products after socket event', e);
      }
    };
    socket.on('products:changed', productsHandler);
  return () => { try { socket.off('categories:changed', handler); socket.off('products:changed', productsHandler); socket.close(); } catch (e) {} };
  }, [allProducts]);

  const filtered = useMemo(() => {
    return allProducts
      .filter((p) => {
        if (!searchTerm) return true;
        const searchLower = searchTerm.toLowerCase();
        const searchableText = [
          p.name,
          p.category,
          p.brand || '',
          ...(p.description ? [p.description] : []),
          ...(p.keywords || [])
        ].join(' ').toLowerCase();
        return searchableText.includes(searchLower);
      })
      .filter((p) =>
        selectedCategories.length > 0 ? selectedCategories.includes(p.category) : true
      )
      .filter((p) => p.price >= priceRange[0] && p.price <= priceRange[1])
      .filter((p) => (rating ? p.rating >= rating : true))
      .filter((p) => (inStockOnly ? p.inStock : true))
      .filter((p) => (onSaleOnly ? p.oldPrice && p.oldPrice > p.price : true));
  }, [allProducts, searchTerm, selectedCategories, priceRange, rating, inStockOnly, onSaleOnly]);

  const sorted = useMemo(() => {
    const arr = [...filtered];
    switch (sortBy) {
      case "price_asc":
        return arr.sort((a, b) => a.price - b.price);
      case "price_desc":
        return arr.sort((a, b) => b.price - a.price);
      case "rating_desc":
        return arr.sort((a, b) => b.rating - a.rating);
      case "newest":
        return arr.sort((a, b) => (b.dateAdded || 0) - (a.dateAdded || 0));
      default:
        return arr; // relevance (no-op)
    }
  }, [filtered, sortBy]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const paged = useMemo(() => {
    const start = (page - 1) * pageSize;
    return sorted.slice(start, start + pageSize);
  }, [sorted, page, pageSize]);

  const toggleCategory = (name) => {
    setSelectedCategories((prev) =>
      prev.includes(name) ? prev.filter((c) => c !== name) : [...prev, name]
    );
  };

  const clearFilters = () => {
    setSelectedCategories([]);
    if (allProducts.length > 0) {
      setPriceRange([Math.floor(minPrice), Math.ceil(maxPrice)]);
    }
    setRating(0);
    setInStockOnly(false);
    setOnSaleOnly(false);
    setSearchTerm("");
  };

  const isDefaultPrice =
    allProducts.length === 0 || (priceRange[0] <= Math.floor(minPrice) && priceRange[1] >= Math.ceil(maxPrice));

  const gridColsClass = useMemo(() => {
    if (viewCols === 2) return "grid-cols-2 md:grid-cols-2 xl:grid-cols-2";
    if (viewCols === 3) return "grid-cols-2 md:grid-cols-3 xl:grid-cols-3";
    return "grid-cols-2 md:grid-cols-3 xl:grid-cols-4";
  }, [viewCols]);

  return (
    <section className="py-8">
      <div className="container mx-auto px-4 flex gap-6">
        {/* Sidebar Column */}
        <div className="sidebarWrapper w-full md:w-[28%] lg:w-[22%] flex flex-col gap-4">
          {/* Breadcrumbs */}
         <Breadcrumbs aria-label="breadcrumb">
           <Link underline="hover" color="inherit" href="/">
             Home
           </Link>
           <Link underline="hover" color="inherit" href="/productListing">
             Shop
           </Link>
           {searchTerm && (
             <Typography sx={{ color: "text.primary" }}>
               Search: "{searchTerm}"
             </Typography>
           )}
         </Breadcrumbs>

          {/* Sidebar */}
          <SideBar
            categories={categories}
            selectedCategories={selectedCategories}
            onToggleCategory={toggleCategory}
            minPrice={minPrice}
            maxPrice={maxPrice}
            priceRange={priceRange}
            onPriceChange={setPriceRange}
            rating={rating}
            onRatingChange={setRating}
            inStockOnly={inStockOnly}
            onInStockChange={setInStockOnly}
            searchTerm={searchTerm}
            onSearchTermChange={setSearchTerm}
            onClear={clearFilters}
          />
        </div>

        {/* Main Content Area */}
        <div className="mainContent w-full md:w-[72%] lg:w-[78%]">
          {/* Top toolbar */}
          <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-3 mb-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <span>
                  {searchTerm ? (
                    <>
                      Found <strong>{sorted.length}</strong> result{sorted.length !== 1 ? 's' : ''} for "<strong>{searchTerm}</strong>"
                    </>
                  ) : (
                    <>
                      Showing <strong>{paged.length}</strong> of <strong>{sorted.length}</strong> filtered
                      items ({allProducts.length} total)
                    </>
                  )}
                </span>
                <Divider orientation="vertical" flexItem className="hidden lg:block" />
                <Tooltip title="Show only products with a discount">
                  <div className="flex items-center gap-1">
                    <LocalOffer fontSize="small" className="text-gray-500" />
                    <Switch size="small" checked={onSaleOnly} onChange={(e) => setOnSaleOnly(e.target.checked)} />
                    <span className="text-sm text-gray-700">On sale</span>
                  </div>
                </Tooltip>
              </div>

              <div className="flex items-center gap-2">
                <FormControl size="small" sx={{ minWidth: 160 }}>
                  <InputLabel id="sort-label">Sort by</InputLabel>
                  <Select
                    labelId="sort-label"
                    value={sortBy}
                    label="Sort by"
                    onChange={(e) => setSortBy(e.target.value)}
                  >
                    <MenuItem value="relevance">Relevance</MenuItem>
                    <MenuItem value="price_asc">Price: Low to High</MenuItem>
                    <MenuItem value="price_desc">Price: High to Low</MenuItem>
                    <MenuItem value="rating_desc">Rating: High to Low</MenuItem>
                    <MenuItem value="newest">Newest</MenuItem>
                  </Select>
                </FormControl>

                <Divider orientation="vertical" flexItem />

                <Tooltip title="2 columns">
                  <IconButton onClick={() => setViewCols(2)} color={viewCols === 2 ? "primary" : "default"}>
                    <GridOn fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip title="3 columns">
                  <IconButton onClick={() => setViewCols(3)} color={viewCols === 3 ? "primary" : "default"}>
                    <ViewModule fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip title="4 columns">
                  <IconButton onClick={() => setViewCols(4)} color={viewCols === 4 ? "primary" : "default"}>
                    <ViewComfy fontSize="small" />
                  </IconButton>
                </Tooltip>
              </div>
            </div>

            {/* Active filters */}
            <div className="flex flex-wrap gap-2 mt-3">
              {searchTerm && (
                <Chip
                  label={`Search: "${searchTerm}"`}
                  onDelete={() => setSearchTerm("")}
                  size="small"
                />
              )}
              {selectedCategories.map((c) => (
                <Chip
                  key={c}
                  label={`Category: ${c}`}
                  onDelete={() => toggleCategory(c)}
                  size="small"
                />
              ))}
              {!isDefaultPrice && allProducts.length > 0 && (
                <Chip
                  label={`Price: ${priceRange[0]} - ${priceRange[1]}`}
                  onDelete={() => setPriceRange([Math.floor(minPrice), Math.ceil(maxPrice)])}
                  size="small"
                />
              )}
              {rating > 0 && (
                <Chip label={`Rating: ${rating}+`} onDelete={() => setRating(0)} size="small" />
              )}
              {inStockOnly && (
                <Chip label="In stock" onDelete={() => setInStockOnly(false)} size="small" />
              )}
              {onSaleOnly && (
                <Chip label="On sale" onDelete={() => setOnSaleOnly(false)} size="small" />
              )}

              {(searchTerm || selectedCategories.length || !isDefaultPrice || rating || inStockOnly || onSaleOnly) && (
                <Tooltip title="Clear all filters">
                  <IconButton onClick={clearFilters} size="small">
                    <ClearAll fontSize="small" />
                  </IconButton>
                </Tooltip>
              )}
            </div>
          </div>

          {/* Product grid */}
          <div className={`grid ${gridColsClass} gap-4`}>
            {loading ? (
              // show skeleton tiles while loading
              Array.from({ length: pageSize }).map((_, idx) => (
                <div key={idx} className="bg-white rounded-xl border border-gray-200 shadow-sm p-4">
                  <Skeleton variant="rectangular" width="100%" height={160} sx={{ borderRadius: 1 }} />
                  <div className="mt-3">
                    <Skeleton variant="text" width="60%" />
                    <Skeleton variant="text" width="40%" />
                  </div>
                </div>
              ))
            ) : allProducts.length === 0 ? (
              // show message when no products from server
              <div className="col-span-full text-center py-16">
                <div className="text-gray-600 mb-4">
                  <div className="text-6xl mb-4">📦</div>
                  <h3 className="text-xl font-semibold mb-2">No Products Available</h3>
                  <p>We're currently loading products from our server. Please check back soon!</p>
                </div>
              </div>
            ) : (
              paged.map((p) => (
                <div key={p.id} className="bg-white rounded-xl border border-gray-200 shadow-sm">
                  <ProductItem
                    product={p}
                    onAddToCart={({ id, product, qty = 1 }) => {
                      if (!user) {
                        notify('Please sign in to add items to cart', 'info');
                        openLogin();
                        return;
                      }
                      addItem({ id: product.id ?? id, title: product.title ?? product.name ?? product.id, price: product.price ?? product.price, qty });
                      notify(`Added ${qty} × ${product.title ?? product.name} to cart`, 'success');
                    }}
                  />
                  <div className="px-3 pb-3">
                    <div className="text-xs text-gray-500">Category: {p.category}</div>
                    <div className="text-xs text-gray-500">Price: {formatCurrency(p.price)}</div>
                    <div className="text-xs text-gray-500">Sold: {p.sales || 0}</div>
                  </div>
                </div>
              ))
            )}
          </div>

          {sorted.length === 0 && (
            <div className="text-center py-10">
              <div className="text-gray-600 mb-4">
                {searchTerm ? (
                  <>
                    No products found for "<strong>{searchTerm}</strong>".
                    <br />
                    Try different keywords or browse all products.
                  </>
                ) : (
                  "No products match your filters."
                )}
              </div>
              {searchTerm && (
                <button
                  onClick={() => {
                    setSearchTerm("");
                    navigate("/productListing");
                  }}
                  className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors"
                >
                  Clear search & show all products
                </button>
              )}
            </div>
          )}

          {/* Pagination */}
          {sorted.length > 0 && (
            <div className="flex items-center justify-between gap-4 mt-6">
              <div className="text-sm text-gray-600">
                Page size:
                <Select
                  size="small"
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(e.target.value);
                    setPage(1);
                  }}
                  sx={{ ml: 1, minWidth: 80 }}
                >
                  {[8, 12, 16, 24].map((n) => (
                    <MenuItem key={n} value={n}>
                      {n}
                    </MenuItem>
                  ))}
                </Select>
              </div>
              <Pagination
                count={totalPages}
                page={page}
                onChange={(_, value) => setPage(value)}
                color="primary"
                shape="rounded"
              />
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default ProductListing;
