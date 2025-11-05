import React, { useState, useEffect, useRef } from "react";
import { io as socketClient } from 'socket.io-client';
import { FiSearch, FiEdit, FiTrash2, FiPlus, FiDownload } from "react-icons/fi";
import ImagePreview from "../../Components/ImagePreview";
import BulkEditModal from "../../Components/BulkEditModal";
import CategoryManager from "../../Components/CategoryManager";
import * as api from '../../utils/api';
import CsvImporter from "../../Components/CsvImporter";
import ProductHistory from "../../Components/ProductHistory";
import BarcodeGenerator from "../../Components/BarcodeGenerator";
import Toasts from "../../Components/Toasts";

const initialProducts = [];

export default function ManageProducts() {
  // localStorage keys used for client-side shipping/reviews (mirrors storefront keys)
  const STORAGE_KEYS = {
    shipping: (id) => `shipping_${id}`,
    reviews: (id) => `reviews_${id}`,
    reports: (id) => `reports_${id}`,
  };

  const [products, setProducts] = useState(initialProducts);
  const [activeTab, setActiveTab] = useState("all");
  const [tabCounts, setTabCounts] = useState({ all: 0, out: 0, low: 0, normal: 0 });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [formData, setFormData] = useState({
    name: "", sku: "", barcode: "", price: "", oldPrice: "", stock: "", quantity: "", sales: "", dateAdded: "",
    categoryId: "", category: "", subCategoryId: "", subCategory: "", description: "", status: "active",
    isFeatured: false, rating: 0, discount: 0, images: [], imageFiles: [], threshold: 5,
    imageZones: [{ file: null, preview: null }],
    shipping: 'free shipping and return now',
    returns: 'returns accepted within 30 days',
    dispatch: 'same day dispatch',
    secureCheckout: 'Secure checkout',
    showShippingBadge: false,
    showReturnsBadge: false,
    showDispatchBadge: false,
    showSecureCheckoutBadge: false
  });

  const [formErrors, setFormErrors] = useState({});
  const [searchTerm, setSearchTerm] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [priceMin, setPriceMin] = useState("");
  const [priceMax, setPriceMax] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  // Sync filters to URL query params so links are shareable
  const updateQueryParams = () => {
    const params = new URLSearchParams();
    if (searchTerm) params.set('q', searchTerm);
    if (filterCategory) params.set('category', filterCategory);
    if (priceMin) params.set('priceMin', priceMin);
    if (priceMax) params.set('priceMax', priceMax);
    if (dateFrom) params.set('dateFrom', dateFrom);
    if (dateTo) params.set('dateTo', dateTo);
    if (statusFilter) params.set('status', statusFilter);
    const url = `${window.location.pathname}?${params.toString()}`;
    window.history.replaceState({}, '', url);
  };

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('q')) setSearchTerm(params.get('q'));
    if (params.get('category')) setFilterCategory(params.get('category'));
    if (params.get('priceMin')) setPriceMin(params.get('priceMin'));
    if (params.get('priceMax')) setPriceMax(params.get('priceMax'));
    if (params.get('dateFrom')) setDateFrom(params.get('dateFrom'));
    if (params.get('dateTo')) setDateTo(params.get('dateTo'));
    if (params.get('status')) setStatusFilter(params.get('status'));
    // If the dashboard or other pages asked to open the add-product modal via ?openAdd=1
    if (params.get('openAdd')) {
      openModal(null);
      // remove the param from URL without reloading
      params.delete('openAdd');
      const newUrl = `${window.location.pathname}${params.toString() ? '?' + params.toString() : ''}`;
      window.history.replaceState({}, '', newUrl);
    }

    // If asked to open the edit modal for a specific product via ?openEdit=<id>
    if (params.get('openEdit')) {
      try {
        const id = params.get('openEdit');
        // remember requested id and remove from URL; actual open will happen after products are loaded
        setPendingOpenEditId(id);
      } catch (e) {
        console.error('Failed to parse openEdit param', e);
      }
      params.delete('openEdit');
      const newUrl2 = `${window.location.pathname}${params.toString() ? '?' + params.toString() : ''}`;
      window.history.replaceState({}, '', newUrl2);
    }
  }, []);

  // If a request to open edit for a specific product id arrived via query param, open it once products are loaded
  const [pendingOpenEditId, setPendingOpenEditId] = useState(null);

  // keep URL in sync when filters change
  React.useEffect(() => {
    updateQueryParams();
  }, [searchTerm, filterCategory, priceMin, priceMax, dateFrom, dateTo, statusFilter]);
  const [viewMode, setViewMode] = useState("table");
  const [selectedProducts, setSelectedProducts] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 6;

  const [categories, setCategories] = useState([]);

  // fetch categories from server so admin UI stays authoritative
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const res = await api.getCategories();
        if (!mounted) return;
        if (res && res.data) {
          // res.data is rootCategories (nested). Flatten to simple list of { _id, name, parentId }
          const flat = [];
          const walk = (nodes, parent = null) => {
            nodes.forEach(n => {
              flat.push({ _id: n._id || n.id, name: n.name, parentId: parent?._id ?? null });
              if (Array.isArray(n.children) && n.children.length) walk(n.children, n);
            });
          };
          walk(res.data || []);
          setCategories(flat);
        }
      } catch (e) {
        console.error('Failed to load categories', e);
      }
    })();
    return () => { mounted = false; };
  }, []);

  // helper: generate a numeric barcode (12 digits) — simple deterministic/random mix
  const generateBarcode = () => {
    // Use timestamp + random to reduce collisions; then pad/truncate to 12 digits
    const t = Date.now().toString().slice(-8); // last 8 digits of timestamp
    const r = Math.floor(Math.random() * 1e4).toString().padStart(4, '0');
    const code = (t + r).slice(-12);
    return code;
  };

  // helper: generate a short SKU (8 chars) — alphanumeric uppercase
  const generateSKU = (len = 8) => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let out = '';
    for (let i = 0; i < len; i++) out += chars.charAt(Math.floor(Math.random() * chars.length));
    return out;
  };

  // fetch products from server on mount
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        // Admin UI: include inactive products when loading the management view
        const res = await api.getProducts(1, 1000, true);
        if (!mounted) return;
        if (res && res.data) {
          setProducts((res.data || []).map(p => ({
            id: p._id,
            name: p.name,
            price: p.price,
            oldPrice: p.oldPrice,
            stock: p.stock,
            quantity: p.quantity,
            barcode: p.barcode,
            sales: p.sales || 0,
            rating: p.rating || 0,
            discount: p.discount || 0,
            dateAdded: p.dateCreated || p.createdAt || '',
            category: p.catName || (p.catId && p.catId.name) || '',
            categoryId: p.catId && (p.catId._id || p.catId),
            description: p.description || '',
            // preserve explicit status if provided; fallback to isFeatured flag for legacy
            status: p.status || (p.isFeatured ? 'active' : 'inactive'),
            isFeatured: !!p.isFeatured,
            images: Array.isArray(p.images) ? p.images : [],
          image: Array.isArray(p.images) && p.images.length ? p.images[0] : '/placeholder.jpg',
          imageFiles: [],
            threshold: 5,
          })));
        }
      } catch (e) {
        console.error('Failed to load products', e);
      }
    })();
          // if another page requested to open the edit modal, try to open it now
          if (pendingOpenEditId) {
            const found = (res.data || []).find(x => String(x._id) === String(pendingOpenEditId) || String(x.id) === String(pendingOpenEditId));
            if (found) {
              // map server product shape into the local product form shape expected by openModal
              const mapped = {
                id: found._id,
                name: found.name,
                price: found.price,
                oldPrice: found.oldPrice,
                stock: found.stock,
                quantity: found.quantity,
                barcode: found.barcode,
                sales: found.sales || 0,
                rating: found.rating || 0,
                discount: found.discount || 0,
                dateAdded: found.dateCreated || found.createdAt || '',
                category: found.catName || (found.catId && found.catId.name) || '',
                categoryId: found.catId && (found.catId._id || found.catId),
                description: found.description || '',
                status: found.status || (found.isFeatured ? 'active' : 'inactive'),
                isFeatured: !!found.isFeatured,
                images: Array.isArray(found.images) ? found.images : [],
                image: Array.isArray(found.images) && found.images.length ? found.images[0] : '/placeholder.jpg',
                threshold: found.threshold !== undefined ? found.threshold : 5,
              };
              openModal(mapped);
              setPendingOpenEditId(null);
            } else {
              // fallback: try to fetch single product by id from server
              (async () => {
                try {
                  const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';
                  const resSingle = await fetch(`${API_BASE}/api/product/${pendingOpenEditId}`, { credentials: 'include' });
                  if (resSingle.ok) {
                    const d = await resSingle.json();
                    const p = d && (d.product || d.data || d);
                    if (p) {
                      const mapped2 = {
                        id: p._id || p.id,
                        name: p.name,
                        price: p.price,
                        oldPrice: p.oldPrice,
                        stock: p.stock,
                        quantity: p.quantity,
                        barcode: p.barcode,
                        sales: p.sales || 0,
                        rating: p.rating || 0,
                        discount: p.discount || 0,
                        dateAdded: p.dateCreated || p.createdAt || '',
                        category: p.catName || (p.catId && p.catId.name) || '',
                        categoryId: p.catId && (p.catId._id || p.catId),
                        description: p.description || '',
                        status: p.status || (p.isFeatured ? 'active' : 'inactive'),
                        isFeatured: !!p.isFeatured,
                        images: Array.isArray(p.images) ? p.images : [],
                        image: Array.isArray(p.images) && p.images.length ? p.images[0] : '/placeholder.jpg',
                        threshold: p.threshold !== undefined ? p.threshold : 5,
                      };
                      openModal(mapped2);
                    }
                  }
                } catch (e) {
                  console.warn('Failed to fetch single product for openEdit', e);
                } finally {
                  setPendingOpenEditId(null);
                }
              })();
            }
          }
    return () => { mounted = false; };
  }, []);

  // Recompute tab counts whenever products change
  useEffect(() => {
    try {
      const all = (products || []).length;
      let out = 0, low = 0, normal = 0;
      (products || []).forEach(p => {
        const thresh = (p.threshold !== undefined && p.threshold !== null) ? Number(p.threshold) : 5;
        const stockNum = (p.stock === undefined || p.stock === null || p.stock === '') ? null : Number(p.stock);
        if (stockNum === null || isNaN(stockNum)) {
          // treat unknown stock as normal
          normal += 1;
        } else if (stockNum <= 0) {
          out += 1;
        } else if (stockNum > 0 && stockNum <= thresh) {
          low += 1;
        } else {
          normal += 1;
        }
      });
      setTabCounts({ all, out, low, normal });
    } catch (e) {
      // ignore
    }
  }, [products]);

  // Subscribe to product changes via socket to keep counts and list live
  useEffect(() => {
    try {
      const serverUrl = import.meta.env.VITE_API_BASE || import.meta.env.VITE_API_URL || 'http://localhost:8000';
      const token = (() => { try { return localStorage.getItem('admin.token'); } catch { return null; } })();
      const sockOpts = { transports: ['websocket'], withCredentials: true };
      if (token) sockOpts.auth = { token };
      const sock = socketClient(serverUrl, sockOpts);
      const debouncedRef = { t: null };
      const debouncedReload = () => {
        if (debouncedRef.t) clearTimeout(debouncedRef.t);
        debouncedRef.t = setTimeout(async () => {
          try {
            const res = await api.getProducts(1, 1000, true);
            if (res && res.data) {
              setProducts((res.data || []).map(p => ({
                id: p._id,
                name: p.name,
                price: p.price,
                oldPrice: p.oldPrice,
                stock: p.stock,
                quantity: p.quantity,
                barcode: p.barcode,
                sales: p.sales || 0,
                rating: p.rating || 0,
                discount: p.discount || 0,
                dateAdded: p.dateCreated || p.createdAt || '',
                category: p.catName || (p.catId && p.catId.name) || '',
                categoryId: p.catId && (p.catId._id || p.catId),
                description: p.description || '',
                status: p.status || (p.isFeatured ? 'active' : 'inactive'),
                isFeatured: !!p.isFeatured,
                images: Array.isArray(p.images) ? p.images : [],
                image: Array.isArray(p.images) && p.images.length ? p.images[0] : '/placeholder.jpg',
                imageFiles: [],
                threshold: p.threshold !== undefined ? p.threshold : 5,
              })));
            }
          } catch (e) {
            // ignore reload errors
          }
          debouncedRef.t = null;
        }, 500);
      };

      sock.on('products:changed', debouncedReload);
      sock.on('product:stockChanged', debouncedReload);
      sock.on('order:created', debouncedReload);
      sock.on('order:updated', debouncedReload);

      return () => {
        try {
          sock.off('products:changed', debouncedReload);
          sock.off('product:stockChanged', debouncedReload);
          sock.off('order:created', debouncedReload);
          sock.off('order:updated', debouncedReload);
          sock.close();
        } catch (e) {}
      };
    } catch (e) {
      // socket init failed; ignore
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // UI modal / transient state
  const [isBulkOpen, setIsBulkOpen] = useState(false);
  // If pendingOpenEditId is set after products are loaded, open modal for that product
  useEffect(() => {
    if (!pendingOpenEditId) return;
    if (!products || products.length === 0) return;
    const found = products.find(x => String(x.id) === String(pendingOpenEditId) || String(x._id) === String(pendingOpenEditId));
    if (found) {
      // map the stored product into the edit shape and open modal
      const mapped = {
        id: found.id || found._id,
        name: found.name,
        price: found.price,
        oldPrice: found.oldPrice,
        stock: found.stock,
        quantity: found.quantity,
        barcode: found.barcode,
        sales: found.sales || 0,
        rating: found.rating || 0,
        discount: found.discount || 0,
        dateAdded: found.dateAdded || found.dateCreated || found.createdAt || '',
        category: found.category || found.catName || '',
        categoryId: found.categoryId || (found.catId && (found.catId._id || found.catId)) || '',
        description: found.description || '',
        status: found.status || 'active',
        isFeatured: !!found.isFeatured,
        images: Array.isArray(found.images) ? found.images : (found.image ? [found.image] : []),
        image: Array.isArray(found.images) && found.images.length ? found.images[0] : (found.image || '/placeholder.jpg'),
        threshold: found.threshold !== undefined ? found.threshold : 5,
      };
      openModal(mapped);
      setPendingOpenEditId(null);
    }
  }, [pendingOpenEditId, products]);
  const [isCategoryOpen, setIsCategoryOpen] = useState(false);
  const [isCsvOpen, setIsCsvOpen] = useState(false);
  const [auditLog, setAuditLog] = useState([]);
  const [historyOpenFor, setHistoryOpenFor] = useState(null);
  const [reviewsOpenFor, setReviewsOpenFor] = useState(null);
  const [serverReviewsList, setServerReviewsList] = useState(null);
  const [serverReviewsLoading, setServerReviewsLoading] = useState(false);
  const [reviewsRefresh, setReviewsRefresh] = useState(0);
  const [clientReviewsList, setClientReviewsList] = useState(null);
  const [barcodeOpenFor, setBarcodeOpenFor] = useState(null);
  const [reportsOpenFor, setReportsOpenFor] = useState(null); // { productId, reviewId? }
  const [reportsList, setReportsList] = useState([]);
  const [reportsCount, setReportsCount] = useState(0);

  // Load reports when reportsOpenFor changes
  useEffect(() => {
    if (reportsOpenFor && reportsOpenFor.productId) {
      loadReports(reportsOpenFor.productId, reportsOpenFor.reviewId);
    }
  }, [reportsOpenFor]);

  // Load reports when reviewsOpenFor changes to set reportsCount for the button
  useEffect(() => {
    if (reviewsOpenFor) {
      loadServerReviews(reviewsOpenFor);
      loadClientReviews(reviewsOpenFor);
      loadReports(reviewsOpenFor); // Load reports to get count
    }
  }, [reviewsOpenFor]);

  // Sync barcode preview when form data changes
  React.useEffect(() => {
    if (isModalOpen && editingProduct && formData.barcode && barcodeOpenFor) {
      setBarcodeOpenFor({
        id: formData.barcode,
        name: formData.name || 'product'
      });
    }
  }, [formData.barcode, formData.name, isModalOpen, editingProduct]);
  const [toasts, setToasts] = useState([]);
  const imageInputRef = useRef(null);

  const openModal = (product = null) => {
    setEditingProduct(product);
    if (product) {
      setFormData({
        ...product,
        // load shipping/returns/dispatch/secureCheckout from server or localStorage
        shipping: (() => {
          try { return product.shipping !== undefined && product.shipping !== null && product.shipping !== '' ? product.shipping : 'free shipping and return now'; } catch { return 'free shipping and return now'; }
        })(),
        returns: product.returns || 'returns accepted within 30 days',
        dispatch: product.dispatch || 'same day dispatch',
        secureCheckout: product.secureCheckout !== undefined && product.secureCheckout !== null ? product.secureCheckout : 'Secure checkout',
        images: Array.isArray(product.images) ? product.images : (product.image ? [product.image] : []),
        imageFiles: [],
        imageZones: product.images && product.images.length > 0 ? product.images.map(img => ({ file: null, preview: img })) : [{ file: null, preview: null }],
  // badge visibility defaults (preserve server values when present)
  showShippingBadge: product.showShippingBadge === undefined ? true : Boolean(product.showShippingBadge),
  showReturnsBadge: product.showReturnsBadge === undefined ? true : Boolean(product.showReturnsBadge),
  showDispatchBadge: product.showDispatchBadge === undefined ? true : Boolean(product.showDispatchBadge),
  showSecureCheckoutBadge: product.showSecureCheckoutBadge === undefined ? true : Boolean(product.showSecureCheckoutBadge),
      });
    } else {
      setFormData({
        name: "", sku: generateSKU(), barcode: generateBarcode(), price: "", oldPrice: "", stock: "", quantity: "", sales: "",
        dateAdded: new Date().toISOString().split('T')[0], categoryId: "", category: "", subCategoryId: "", subCategory: "",
        description: "", status: "active", isFeatured: false, rating: 0, discount: 0, images: [], imageFiles: [],
        shipping: 'free shipping and return now', returns: 'returns accepted within 30 days', dispatch: 'same day dispatch',
        secureCheckout: 'Secure checkout', showShippingBadge: false, showReturnsBadge: false, showDispatchBadge: false,
        showSecureCheckoutBadge: false, threshold: 5, imageZones: [{ file: null, preview: null }]
      });
    }
    setFormErrors({});
    setIsModalOpen(true);
  };

  const removeImageAt = (index) => {
    setFormData(prev => {
      const images = Array.isArray(prev.images) ? [...prev.images] : [];
      const imageFiles = Array.isArray(prev.imageFiles) ? [...prev.imageFiles] : [];
      const imageZones = Array.isArray(prev.imageZones) ? [...prev.imageZones] : [];
      const removedIsFile = imageFiles && imageFiles.length > 0 && index < imageFiles.length;
      // remove from arrays
      images.splice(index, 1);
      if (removedIsFile) {
        imageFiles.splice(index, 1);
      }
      imageZones.splice(index, 1);
      const removedIndices = Array.isArray(prev.imagesRemoveIndices) ? [...prev.imagesRemoveIndices] : [];
      // if editing and we removed an existing image (not a newly selected file), mark it for removal by its original index
      if (editingProduct && !removedIsFile) {
        removedIndices.push(index);
      }
      return { ...prev, images, imageFiles, imageZones, imagesRemoveIndices: removedIndices };
    });
  };

  const handleImageUpload = (files, zoneIndex) => {
    if (files && files.length > 0) {
      const file = files[0];
      const preview = URL.createObjectURL(file);
      setFormData(prev => {
        const imageZones = [...(prev.imageZones || [])];
        const images = [...(prev.images || [])];
        const imageFiles = [...(prev.imageFiles || [])];

        imageZones[zoneIndex] = { file, preview };
        images[zoneIndex] = preview;
        imageFiles[zoneIndex] = file;

        // If this is the last zone and it's now filled, add a new empty zone
        if (zoneIndex === imageZones.length - 1) {
          imageZones.push({ file: null, preview: null });
        }

        return { ...prev, imageZones, images, imageFiles };
      });
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleDrop = (e, zoneIndex) => {
    e.preventDefault();
    const files = e.dataTransfer.files;
    handleImageUpload(files, zoneIndex);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingProduct(null);
    setFormErrors({});
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const errors = validateForm(formData);
    setFormErrors(errors);
    const firstError = Object.keys(errors)[0];
    if (firstError) {
      // focus the first invalid field
      const el = document.querySelector(`[name="${firstError}"]`);
      if (el) el.focus();
      return;
    }

    const thresholdVal = formData.threshold !== undefined ? parseInt(formData.threshold) : 5;

    (async () => {
      try {
  // build form data for server
  const payload = new FormData();
  payload.append('name', formData.name);
  if (formData.sku) payload.append('sku', formData.sku);
  if (formData.barcode) payload.append('barcode', formData.barcode);
  if (formData.price !== undefined) payload.append('price', String(formData.price));
  if (formData.oldPrice !== undefined) payload.append('oldPrice', String(formData.oldPrice));
  if (formData.stock !== undefined) payload.append('stock', String(formData.stock));
  if (formData.quantity !== undefined) payload.append('quantity', String(formData.quantity));
  if (formData.sales !== undefined) payload.append('sales', String(formData.sales || 0));
  // prefer categoryId, fall back to category name
  if (formData.categoryId) payload.append('categoryId', String(formData.categoryId));
  else if (formData.category) payload.append('category', formData.category);
  // include subcategory only when explicitly provided by the user
  if (formData.subCategoryId) {
    payload.append('subCatId', String(formData.subCategoryId));
  } else if (formData.subCategory) {
    payload.append('subCategory', formData.subCategory);
  }
  if (formData.description) payload.append('description', formData.description);
  // boolean flags and numeric extras
  if (formData.isFeatured !== undefined) payload.append('isFeatured', formData.isFeatured ? 'true' : 'false');
  if (formData.rating !== undefined) payload.append('rating', String(formData.rating));
  if (formData.discount !== undefined) payload.append('discount', String(formData.discount));
    // include shipping so server persists it (preferred over localStorage)
    if (formData.shipping !== undefined) payload.append('shipping', String(formData.shipping));
    // include badge visibility controls
    if (formData.showShippingBadge !== undefined) payload.append('showShippingBadge', formData.showShippingBadge ? 'true' : 'false');
    if (formData.showReturnsBadge !== undefined) payload.append('showReturnsBadge', formData.showReturnsBadge ? 'true' : 'false');
    if (formData.showDispatchBadge !== undefined) payload.append('showDispatchBadge', formData.showDispatchBadge ? 'true' : 'false');
    if (formData.showSecureCheckoutBadge !== undefined) payload.append('showSecureCheckoutBadge', formData.showSecureCheckoutBadge ? 'true' : 'false');
    if (formData.returns !== undefined) payload.append('returns', String(formData.returns));
    if (formData.dispatch !== undefined) payload.append('dispatch', String(formData.dispatch));
    if (formData.secureCheckout !== undefined) payload.append('secureCheckout', formData.secureCheckout ? 'true' : 'false');

        // image files (server expects 'images' array via multer)
        if (formData.imageFiles && Array.isArray(formData.imageFiles) && formData.imageFiles.length > 0) {
          formData.imageFiles.forEach(f => {
            payload.append('images', f);
          });
          // when editing an existing product and admin provides new files, replace existing images
          if (editingProduct) payload.append('imagesReplace', 'true');
        } else if (!editingProduct && Array.isArray(formData.images) && formData.images.length > 0) {
          // creating new product: if only preview URLs/strings are present, send as JSON string so server can parse
          payload.append('images', JSON.stringify(formData.images));
        }

        // If editing and user removed some of the existing images, send indices so server can remove them
        if (editingProduct && Array.isArray(formData.imagesRemoveIndices) && formData.imagesRemoveIndices.length > 0) {
          payload.append('imagesRemoveIndex', formData.imagesRemoveIndices.join(','));
        }

        if (editingProduct) {
          // call update endpoint
            try {
            const res = await api.updateProduct(editingProduct.id, payload);
            // persist shipping to storefront localStorage so storefront ProductDetails picks it up
            try {
              if (formData.shipping !== undefined) {
                localStorage.setItem(STORAGE_KEYS.shipping(editingProduct.id), formData.shipping || '');
              }
            } catch (e) { /* ignore localStorage errors */ }
            // refresh list (include inactive for admin)
            const reload = await api.getProducts(1, 1000, true);
            if (reload && reload.data) {
              setProducts((reload.data || []).map(p => ({
                id: p._id,
                name: p.name,
                price: p.price,
                oldPrice: p.oldPrice,
                stock: p.stock,
                quantity: p.quantity,
                barcode: p.barcode,
                sales: p.sales || 0,
                rating: p.rating || 0,
                discount: p.discount || 0,
                dateAdded: p.dateCreated || p.createdAt || '',
                category: p.catName || (p.catId && p.catId.name) || '',
                categoryId: p.catId && (p.catId._id || p.catId),
                description: p.description || '',
                status: p.status || (p.isFeatured ? 'active' : 'inactive'),
                isFeatured: !!p.isFeatured,
                images: Array.isArray(p.images) ? p.images : [],
              image: Array.isArray(p.images) && p.images.length ? p.images[0] : '/placeholder.jpg',
              imageFiles: [],
                threshold: 5,
              })));
            }
            recordAudit({ productId: editingProduct.id, action: 'updated', details: `Updated product ${formData.name}` });
            pushToast('Product updated', 'success');
          } catch (err) {
            console.error(err);
            pushToast(err.message || 'Failed to update product', 'error');
          }
        } else {
          // create
            try {
            const res = await api.createProduct(payload);
            // if create succeeded and we have an id, persist shipping for that product
            try {
              const newId = res && res.product && (res.product._id || res.product.id);
              if (newId && formData.shipping !== undefined) {
                localStorage.setItem(STORAGE_KEYS.shipping(newId), formData.shipping || '');
              }
            } catch (e) { /* ignore localStorage errors */ }
            // refresh list (include inactive for admin)
            const reload = await api.getProducts(1, 1000, true);
            if (reload && reload.data) {
              setProducts((reload.data || []).map(p => ({
                id: p._id,
                name: p.name,
                price: p.price,
                oldPrice: p.oldPrice,
                stock: p.stock,
                quantity: p.quantity,
                barcode: p.barcode,
                sales: p.sales || 0,
                rating: p.rating || 0,
                discount: p.discount || 0,
                dateAdded: p.dateCreated || p.createdAt || '',
                category: p.catName || (p.catId && p.catId.name) || '',
                categoryId: p.catId && (p.catId._id || p.catId),
                description: p.description || '',
                status: p.status || (p.isFeatured ? 'active' : 'inactive'),
                isFeatured: !!p.isFeatured,
                images: Array.isArray(p.images) ? p.images : [],
              image: Array.isArray(p.images) && p.images.length ? p.images[0] : '/placeholder.jpg',
              imageFiles: [],
                threshold: 5,
              })));
            }
            recordAudit({ productId: res && res.product ? res.product._id : Date.now(), action: 'created', details: `Created product ${formData.name}` });
            pushToast('Product created', 'success');
          } catch (err) {
            console.error(err);
            pushToast(err.message || 'Failed to create product', 'error');
          }
        }
      } catch (err) {
        console.error('Unexpected error while saving product', err);
        pushToast(err.message || 'Unexpected error', 'error');
      }
    })();
    setFormErrors({});
    closeModal();
  };

  const validateForm = (data) => {
    const errors = {};
    if (!data.name || data.name.trim().length < 2) errors.name = "Product name must be at least 2 characters.";
    const price = parseFloat(data.price);
    if (isNaN(price) || price < 0) errors.price = "Enter a valid non-negative price.";
    const stock = parseInt(data.stock);
    if (isNaN(stock) || stock < 0) errors.stock = "Enter a valid non-negative stock quantity.";
    // accept either categoryId (preferred) or category name
    if ((!data.categoryId || String(data.categoryId).trim() === '') && (!data.category || String(data.category).trim() === '')) errors.category = "Please select a category.";
    // subcategory is optional in the UI — server accepts products without subCatId
    if (!data.dateAdded) errors.dateAdded = "Please provide a date added.";
    return errors;
  };

  // derive parent categories and subcategories for the selected category
  const parentCategories = categories.filter(c => !c.parentId);
  const subcategoriesForSelected = categories.filter(c => String(c.parentId) === String(formData.categoryId));

  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [productToDelete, setProductToDelete] = useState(null);
  const [deleteConfirmationText, setDeleteConfirmationText] = useState("");

  const handleDeleteClick = (id) => {
    const product = products.find(p => p.id === id);
    setProductToDelete(product);
    setDeleteConfirmOpen(true);
  };

  const confirmDeleteProduct = async () => {
    if (!productToDelete || deleteConfirmationText !== "delete this product") return;

    try {
      await api.deleteProduct(productToDelete.id);
      // remove locally after server success
      setProducts(prev => prev.filter(p => p.id !== productToDelete.id));
      recordAudit({ productId: productToDelete.id, action: 'deleted', details: `Deleted product ${productToDelete.name}` });
      pushToast('Product deleted successfully', 'success');
      setDeleteConfirmOpen(false);
      setProductToDelete(null);
      setDeleteConfirmationText("");
    } catch (err) {
      console.error('Delete failed', err);
      pushToast(err.message || 'Failed to delete product', 'error');
    }
  };

  const cancelDelete = () => {
    setDeleteConfirmOpen(false);
    setProductToDelete(null);
    setDeleteConfirmationText("");
  };

  const toggleVisibility = (id, currentStatus) => {
    const next = currentStatus === 'active' ? 'inactive' : 'active';
    const confirmMsg = next === 'inactive' ? 'Hide this product from the storefront?' : 'Unhide this product and make it visible on the storefront?';
    if (!window.confirm(confirmMsg)) return;
    (async () => {
      try {
        await api.updateProduct(id, { status: next });
        setProducts(prev => prev.map(p => p.id === id ? { ...p, status: next } : p));
        recordAudit({ productId: id, action: next === 'inactive' ? 'hidden' : 'unhidden', details: `${next === 'inactive' ? 'Hidden' : 'Unhidden'} product id ${id}` });
        pushToast(`Product ${next === 'inactive' ? 'hidden' : 'unhidden'}`, 'success');
      } catch (err) {
        console.error('Failed to change product visibility', err);
        pushToast(err.message || 'Failed to change visibility', 'error');
      }
    })();
  };

  const bulkDelete = () => {
    if (selectedProducts.length === 0) return;
    if (window.confirm(`Are you sure you want to delete ${selectedProducts.length} products?`)) {
      setProducts(products.filter(p => !selectedProducts.includes(p.id)));
      setSelectedProducts([]);
    }
  };

  const exportToCSV = () => {
    const csv = [
      ["Name", "Price", "Stock", "Sales", "Category", "Status"],
      ...filteredProducts.map(p => [p.name, p.price, p.stock, p.sales, p.category, p.status])
    ].map(row => row.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "products.csv";
    a.click();
  };

  const getFilteredProducts = () => {
    let filtered = products;
    const normalizeStock = (p) => {
      const thresh = p && p.threshold !== undefined ? Number(p.threshold) : 5;
      const raw = p && (p.stock === undefined || p.stock === null || p.stock === '' ? null : p.stock);
      const stockNum = raw === null ? null : Number(raw);
      return { stockNum: (isNaN(stockNum) ? null : stockNum), thresh };
    };

    switch (activeTab) {
      case "out-of-stock":
        filtered = filtered.filter(p => {
          const { stockNum } = normalizeStock(p);
          return stockNum !== null && stockNum <= 0;
        });
        break;
      case "low-stock":
        filtered = filtered.filter(p => {
          const { stockNum, thresh } = normalizeStock(p);
          return stockNum !== null && stockNum > 0 && stockNum <= thresh;
        });
        break;
      case "normal-stock":
        filtered = filtered.filter(p => {
          const { stockNum, thresh } = normalizeStock(p);
          // treat unknown stock as normal
          return stockNum === null || stockNum > thresh;
        });
        break;
      default:
        // 'all' or unknown - no filtering
        break;
    }

    if (searchTerm) {
      filtered = filtered.filter(p => p.name.toLowerCase().includes(searchTerm.toLowerCase()));
    }

    if (filterCategory) {
      filtered = filtered.filter(p => p.category === filterCategory);
    }

    if (priceMin !== "") {
      const min = parseFloat(priceMin);
      if (!isNaN(min)) filtered = filtered.filter(p => p.price >= min);
    }
    if (priceMax !== "") {
      const max = parseFloat(priceMax);
      if (!isNaN(max)) filtered = filtered.filter(p => p.price <= max);
    }

    if (statusFilter) {
      filtered = filtered.filter(p => p.status === statusFilter);
    }

    if (dateFrom) {
      filtered = filtered.filter(p => new Date(p.dateAdded) >= new Date(dateFrom));
    }
    if (dateTo) {
      filtered = filtered.filter(p => new Date(p.dateAdded) <= new Date(dateTo));
    }

    return filtered;
  };

  const filteredProducts = getFilteredProducts();
  const totalPages = Math.ceil(filteredProducts.length / itemsPerPage);
  const paginatedProducts = filteredProducts.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const toggleSelectProduct = (id) => {
    setSelectedProducts(prev => prev.includes(id) ? prev.filter(pid => pid !== id) : [...prev, id]);
  };

  const selectAll = () => {
    setSelectedProducts(paginatedProducts.map(p => p.id));
  };

  const deselectAll = () => {
    setSelectedProducts([]);
  };

  const pushToast = (message, type = 'info', timeout = 6000) => {
    const id = Date.now() + Math.floor(Math.random() * 10000);
    setToasts(prev => [{ id, message, type }, ...prev]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, timeout);
  };

  const applyBulkChanges = (payload) => {
    // payload may include: category, priceChange (number to add), status
    setProducts(prev => {
      const updated = prev.map(p => selectedProducts.includes(p.id) ? {
        ...p,
        category: payload.category !== undefined && payload.category !== '' ? payload.category : p.category,
        price: payload.priceChange !== undefined && !isNaN(payload.priceChange) ? parseFloat((p.price + payload.priceChange).toFixed(2)) : p.price,
        status: payload.status !== undefined && payload.status !== '' ? payload.status : p.status,
      } : p);

      // notify for low-stock after bulk update
      setTimeout(() => {
        updated.forEach(p => {
          if (selectedProducts.includes(p.id)) {
            const threshold = p.threshold !== undefined ? p.threshold : 5;
            if (!isNaN(p.stock) && p.stock <= threshold) {
              pushToast(`${p.name} stock is low (${p.stock})`, 'warning');
            }
          }
        });
      }, 100);

      return updated;
    });
    setSelectedProducts([]);
    setIsBulkOpen(false);
  };

  const handleCsvImport = (newRows) => {
    // Accept an array of product-like objects; ensure types
    const normalized = newRows.map(r => ({
      ...r,
      price: parseFloat(r.price || 0),
      stock: parseInt(r.stock || 0),
      sales: parseInt(r.sales || 0) || 0,
      threshold: r.threshold !== undefined ? parseInt(r.threshold) : 5,
      id: r.id || Date.now() + Math.floor(Math.random() * 10000),
    }));
    setProducts(prev => [...prev, ...normalized]);
    // record audit entries for imports
    const entries = normalized.map(n => ({ productId: n.id, action: 'imported', details: `Imported via CSV: ${n.name}`, timestamp: Date.now(), user: 'admin' }));
    setAuditLog(prev => [...entries, ...prev]);
    // push notifications for low-stock imported items
    normalized.forEach(n => {
      const threshold = n.threshold !== undefined ? n.threshold : 5;
      if (!isNaN(n.stock) && n.stock <= threshold) {
        pushToast(`${n.name} imported with low stock (${n.stock})`, 'warning');
      }
    });
  };

  const recordAudit = ({ productId, action, details, user = 'admin' }) => {
    const entry = { productId, action, details, timestamp: Date.now(), user };
    setAuditLog(prev => [entry, ...prev]);
  };

  // Import reviews from storefront localStorage and push to server via import endpoint
  const importReviewsForProduct = async (productId) => {
    try {
      const key = STORAGE_KEYS.reviews(productId);
      const raw = localStorage.getItem(key) || '[]';
      const arr = JSON.parse(raw);
      if (!Array.isArray(arr) || arr.length === 0) {
        pushToast('No local reviews to import', 'info');
        return;
      }
      const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE}/api/product/${productId}/reviews/import`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        credentials: 'include',
        body: JSON.stringify({ reviews: arr, mode: 'merge' }),
      });
      const txt = await res.text();
      const body = txt ? JSON.parse(txt) : null;
      if (!res.ok) throw new Error((body && body.message) || 'Import failed');
      pushToast('Imported reviews to server', 'success');
      // refresh both lists
      if (reviewsOpenFor === productId) {
        loadServerReviews(productId);
        loadClientReviews(productId);
      }
    } catch (e) {
      console.error(e);
      pushToast('Import failed: ' + (e.message || String(e)), 'error');
    }
  };

  // Import reports from storefront localStorage and push to server via import endpoint
  const importReportsForProduct = async (productId) => {
    try {
      const key = STORAGE_KEYS.reports(productId);
      const raw = localStorage.getItem(key) || '[]';
      const arr = JSON.parse(raw);
      if (!Array.isArray(arr) || arr.length === 0) {
        pushToast('No local reports to import', 'info');
        return;
      }
      const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE}/api/product/${productId}/reports/import`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        credentials: 'include',
        body: JSON.stringify({ reports: arr, mode: 'merge' }),
      });
      const txt = await res.text();
      const body = txt ? JSON.parse(txt) : null;
      if (!res.ok) throw new Error((body && body.message) || 'Import failed');
      pushToast('Imported reports to server', 'success');
      // refresh reports list
      if (reportsOpenFor && String(reportsOpenFor.productId) === String(productId)) {
        loadReports(productId, reportsOpenFor.reviewId);
      }
    } catch (e) {
      console.error(e);
      pushToast('Import failed: ' + (e.message || String(e)), 'error');
    }
  };

  const loadServerReviews = async (productId) => {
    try {
      const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';
      setServerReviewsLoading(true);
      const res = await fetch(`${API_BASE}/api/product/${productId}/reviews`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch');
      const data = await res.json();
      const list = data && (data.reviews || data.data || data) ? (data.reviews || data.data || data) : [];
      setServerReviewsList(Array.isArray(list) ? list : []);
      setServerReviewsLoading(false);
    } catch (e) {
      console.error(e);
      setServerReviewsLoading(false);
      pushToast('Failed to load server reviews', 'error');
    }
  };

  const loadClientReviews = async (productId) => {
    try {
      const key = STORAGE_KEYS.reviews(productId);
      const raw = localStorage.getItem(key) || '[]';
      const list = JSON.parse(raw);
      setClientReviewsList(Array.isArray(list) ? list : []);
    } catch (e) {
      console.error('Failed to load client reviews', e);
      setClientReviewsList([]);
    }
  };

  const loadReports = async (productId, reviewId = null) => {
    try {
      // Try to load from server first
      const serverReports = await api.getReports(productId, reviewId ? { reviewId } : {});
      if (serverReports && Array.isArray(serverReports.reports)) {
        setReportsList(serverReports.reports);
        setReportsCount(serverReports.reports.length);
        return;
      }
    } catch (serverError) {
      // Failed to load server reports, falling back to localStorage
    }

    // Fallback to localStorage - combine both server and client reports
    try {
      const allReports = [];
      const reportsKey = STORAGE_KEYS.reports(productId);
      const reportsRaw = localStorage.getItem(reportsKey) || '[]';
      const reportsList = JSON.parse(reportsRaw);
      if (Array.isArray(reportsList)) {
        let filtered = reportsList;
        if (reviewId) {
          filtered = reportsList.filter(report => report.target && String(report.target.id) === String(reviewId));
        }
        allReports.push(...filtered);
      }

      setReportsList(allReports);
      setReportsCount(allReports.length);
    } catch (e) {
      console.error('Failed to load reports', e);
      setReportsList([]);
      setReportsCount(0);
    }
  };

  const deleteReportedReview = async (reviewId) => {
    try {
      // Try server delete first
      await api.deleteReview(reportsOpenFor, reviewId);
      pushToast('Review deleted', 'success');
      loadReports(reportsOpenFor);
    } catch (serverError) {
      try {
        // If server delete fails, try client-side delete
        const key = STORAGE_KEYS.reviews(reportsOpenFor);
        const raw = localStorage.getItem(key) || '[]';
        const arr = JSON.parse(raw);
        const updated = arr.filter(r => (r._id || r.id) !== reviewId);
        localStorage.setItem(key, JSON.stringify(updated));
        pushToast('Review deleted from client storage', 'success');
        loadReports(reportsOpenFor);
      } catch (clientError) {
        pushToast('Failed to delete review', 'error');
      }
    }
  };

  // approve a review on the server
  const approveReview = async (reviewId) => {
    try {
      const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE}/api/product/${reviewsOpenFor}/reviews/${reviewId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        credentials: 'include',
        body: JSON.stringify({ approved: true }),
      });
      if (!res.ok) throw new Error('Approve failed');
      pushToast('Review approved', 'success');
      // refresh both lists
      loadServerReviews(reviewsOpenFor);
      loadClientReviews(reviewsOpenFor);
    } catch (e) {
      console.error(e);
      pushToast('Failed to approve review', 'error');
    }
  };

  const deleteReview = async (reviewId) => {
    try {
      const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE}/api/product/${reviewsOpenFor}/reviews/${reviewId}`, {
        method: 'DELETE',
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Delete failed');
      pushToast('Review deleted', 'success');
      // refresh both lists
      loadServerReviews(reviewsOpenFor);
      loadClientReviews(reviewsOpenFor);
    } catch (e) {
      console.error(e);
      pushToast('Failed to delete review', 'error');
    }
  };

  return (
    <div className="p-4 md:p-6 lg:p-8 bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 min-h-screen">
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-10 gap-6">
        <div className="animate-fade-in">
          <h1 className="text-4xl md:text-5xl font-bold bg-gradient-to-r from-blue-600 via-purple-600 to-indigo-600 bg-clip-text text-transparent mb-2">Product Management</h1>
          <p className="text-slate-600 dark:text-slate-400 text-lg">Manage your product inventory efficiently</p>
        </div>
        <div className="flex flex-wrap gap-4 items-center animate-fade-in-delayed">
          <button
            onClick={exportToCSV}
            className="bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white px-6 py-3 rounded-2xl font-semibold transition-all duration-300 flex items-center gap-2 shadow-lg hover:shadow-xl transform hover:-translate-y-1 hover:scale-105"
          >
            <FiDownload className="text-lg" /> Export CSV
          </button>
          <button
            onClick={() => openModal()}
            className="bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white px-6 py-3 rounded-2xl font-semibold transition-all duration-300 flex items-center gap-2 shadow-lg hover:shadow-xl transform hover:-translate-y-1 hover:scale-105"
          >
            <FiPlus className="text-lg" /> Add Product
          </button>
          <button onClick={() => setIsCsvOpen(true)} className="px-4 py-2 rounded-2xl bg-white/90 text-slate-700 border">Import CSV</button>
    <div className="ml-2 flex items-center gap-2 bg-white/80 dark:bg-slate-800/80 rounded-xl p-1">
            <button
              onClick={() => setViewMode('table')}
              aria-pressed={viewMode === 'table'}
              className={`px-3 py-2 rounded-lg text-sm transition ${viewMode === 'table' ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'}`}
            >
              Table
            </button>
            <button
              onClick={() => setViewMode('grid')}
              aria-pressed={viewMode === 'grid'}
              className={`px-3 py-2 rounded-lg text-sm transition ${viewMode === 'grid' ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'}`}
            >
              Cards
            </button>
          </div>
          <button onClick={() => setIsCategoryOpen(true)} className="ml-2 px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-700 text-sm">Manage Categories</button>
        </div>
      </div>

      <div className="mb-8">
        <nav className="flex flex-wrap gap-2 bg-gradient-to-r from-slate-100 to-slate-200 dark:from-slate-700 dark:to-slate-600 p-2 rounded-2xl shadow-inner">
          {[
            { key: "all", label: `All Products (${tabCounts.all || 0})`, icon: "📦" },
            { key: "out-of-stock", label: `Out of Stock (${tabCounts.out || 0})`, icon: "🚫" },
            { key: "low-stock", label: `Low Stock (${tabCounts.low || 0})`, icon: "⚠️" },
            { key: "normal-stock", label: `Normal Stock (${tabCounts.normal || 0})`, icon: "✅" },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              aria-pressed={activeTab === tab.key}
              title={tab.label}
              className={`px-6 py-3 rounded-xl font-semibold transition-all duration-300 flex items-center gap-2 transform ${
                activeTab === tab.key
                  ? "bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-lg scale-105"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-white/50 dark:hover:bg-slate-600/50 hover:scale-102"
              }`}
            >
              <span className="text-lg">{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          ))}
        </nav>
      </div>

      <div className="bg-white/90 dark:bg-slate-800/90 backdrop-blur-lg rounded-3xl shadow-2xl border border-white/30 dark:border-slate-700/60 p-8 mb-10 animate-fade-in-up">
        <div className="flex flex-col lg:flex-row gap-6 mb-6">
          <div className="flex-1 relative group">
            <FiSearch className="absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400 dark:text-slate-500 group-focus-within:text-blue-500 transition-colors duration-200" />
            <input
              type="text"
              placeholder="Search products..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-12 pr-6 py-4 border border-slate-200 dark:border-slate-600 rounded-2xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 transition-all duration-300 shadow-sm hover:shadow-md focus:shadow-lg"
            />
          </div>
          <div className="flex gap-3 flex-wrap">
            <select
              value={filterCategory}
              onChange={(e) => { setFilterCategory(e.target.value); updateQueryParams(); }}
              className="px-4 py-3 border border-slate-200 dark:border-slate-600 rounded-2xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 transition-all duration-300 shadow-sm hover:shadow-md focus:shadow-lg min-w-[160px]"
            >
              <option value="">All Categories</option>
              {categories.map(cat => <option key={cat._id} value={cat.name}>{cat.name}</option>)}
            </select>

            <input type="number" step="0.01" placeholder="Min price" value={priceMin} onChange={(e) => { setPriceMin(e.target.value); updateQueryParams(); }} className="px-4 py-3 rounded-2xl border bg-white dark:bg-slate-700" />
            <input type="number" step="0.01" placeholder="Max price" value={priceMax} onChange={(e) => { setPriceMax(e.target.value); updateQueryParams(); }} className="px-4 py-3 rounded-2xl border bg-white dark:bg-slate-700" />

            <input type="date" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); updateQueryParams(); }} className="px-4 py-3 rounded-2xl border bg-white dark:bg-slate-700" />
            <input type="date" value={dateTo} onChange={(e) => { setDateTo(e.target.value); updateQueryParams(); }} className="px-4 py-3 rounded-2xl border bg-white dark:bg-slate-700" />

            <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); updateQueryParams(); }} className="px-4 py-3 rounded-2xl border bg-white dark:bg-slate-700">
              <option value="">Any status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>

        {/* responsive content: table for larger screens, card list for mobile/tablet when viewMode === 'grid' */}
        {viewMode === 'table' ? (
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
            <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-700">
            <thead className="bg-gradient-to-r from-slate-50 to-slate-100 dark:from-slate-800 dark:to-slate-700">
              <tr>
                <th className="px-6 py-4 text-left text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider">Select</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider">Product</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider hidden sm:table-cell">Price</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider">Stock</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider hidden md:table-cell">Sales</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider hidden lg:table-cell">Date Added</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-slate-800 divide-y divide-slate-100 dark:divide-slate-700">
              {paginatedProducts.map((product, index) => (
                <tr key={product.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-all duration-200 transform hover:scale-[1.01] hover:shadow-sm">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <input
                      type="checkbox"
                      checked={selectedProducts.includes(product.id)}
                      onChange={() => toggleSelectProduct(product.id)}
                      className="w-4 h-4 text-blue-600 bg-slate-100 border-slate-300 rounded focus:ring-blue-500 dark:focus:ring-blue-600 dark:ring-offset-slate-800 focus:ring-2 dark:bg-slate-700 dark:border-slate-600"
                    />
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div className="flex-shrink-0 h-12 w-12">
                        <img className="h-12 w-12 rounded-xl object-cover shadow-sm border-2 border-white dark:border-slate-600" src={product.image} alt="" />
                      </div>
                      <div className="ml-4">
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">{product.name}</div>
                        <div className="text-sm text-slate-500 dark:text-slate-400 flex items-center gap-1">
                          <span className="inline-block w-2 h-2 bg-blue-500 rounded-full"></span>
                          {product.category}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap hidden sm:table-cell">
                    <span className="text-lg font-bold text-emerald-600 dark:text-emerald-400">₱{product.price}</span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    {(() => {
                      const thresh = product.threshold !== undefined ? product.threshold : 5;
                      const isLow = !isNaN(product.stock) && product.stock <= thresh;
                      return (
                        <div className="flex items-center gap-2">
                          <span className={`px-3 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${
                            product.stock > 10
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300'
                              : product.stock > 0
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300'
                              : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'
                          }`}>
                            {product.stock > 10 ? '●' : product.stock > 0 ? '●' : '●'} {product.stock}
                          </span>
                          {isLow && <span className="text-xs text-red-600 dark:text-red-400 font-semibold">Low</span>}
                        </div>
                      );
                    })()}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap hidden md:table-cell">
                    <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{product.sales}</span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap hidden lg:table-cell">
                    <span className="text-sm text-slate-600 dark:text-slate-400">{product.dateAdded}</span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => openModal(product)}
                        className="text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 transition-colors duration-200 flex items-center gap-1 px-3 py-1 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-900/20"
                      >
                        <FiEdit size={16} /> Edit
                      </button>
                      <button onClick={() => setHistoryOpenFor(product.id)} className="text-slate-600 hover:text-slate-800 dark:text-slate-300 px-3 py-1 rounded-lg">History</button>
                      <button onClick={() => { setReviewsOpenFor(product.id); loadServerReviews(product.id); loadClientReviews(product.id); }} className="text-slate-600 hover:text-slate-800 dark:text-slate-300 px-3 py-1 rounded-lg">Reviews</button>
                      <button onClick={() => setBarcodeOpenFor({ id: product.barcode || 'N/A', name: product.name })} className="text-slate-600 hover:text-slate-800 dark:text-slate-300 px-3 py-1 rounded-lg">Barcode</button>
                      <button
                        onClick={() => toggleVisibility(product.id, product.status)}
                        className={`px-3 py-1 rounded-lg ${product.status === 'active' ? 'bg-yellow-50 text-amber-700 hover:bg-yellow-100' : 'bg-green-50 text-emerald-700 hover:bg-green-100'}`}
                      >
                        {product.status === 'active' ? 'Hide' : 'Unhide'}
                      </button>
                      <button
                        onClick={() => handleDeleteClick(product.id)}
                        className="text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300 transition-colors duration-200 flex items-center gap-1 px-3 py-1 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20"
                      >
                        <FiTrash2 size={16} /> Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {paginatedProducts.map(product => (
              <div key={product.id} className="bg-white dark:bg-slate-800 rounded-2xl p-4 shadow-md border border-slate-100 dark:border-slate-700 transition-transform transform hover:-translate-y-1 ui-card row-enter">
                <div className="flex items-start gap-4">
                  <img src={product.image} alt="" className="h-20 w-20 rounded-xl object-cover flex-shrink-0" />
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-lg font-bold text-slate-900 dark:text-slate-100">{product.name}</div>
                        <div className="text-sm text-slate-500 dark:text-slate-400">{product.category}</div>
                      </div>
                      <div className="text-emerald-600 font-bold">₱{product.price}</div>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <input type="checkbox" checked={selectedProducts.includes(product.id)} onChange={() => toggleSelectProduct(product.id)} className="w-5 h-5" aria-label={`Select ${product.name}`} />
                        {(() => {
                          const thresh = product.threshold !== undefined ? product.threshold : 5;
                          const isLow = !isNaN(product.stock) && product.stock <= thresh;
                          return (
                            <div className="flex items-center gap-2">
                              <div className={`px-2 py-1 text-xs rounded-full ${product.stock > 10 ? 'bg-emerald-100 text-emerald-800' : product.stock > 0 ? 'bg-amber-100 text-amber-800' : 'bg-red-100 text-red-800'}`}>{product.stock} in stock</div>
                              {isLow && <div className="text-xs text-red-600 font-semibold">Low</div>}
                            </div>
                          );
                        })()}
                      </div>
                      <div className="flex items-center gap-2">
                        <button onClick={() => openModal(product)} className="text-blue-600 hover:text-blue-800 dark:text-blue-300">Edit</button>
                        <button onClick={() => setHistoryOpenFor(product.id)} className="text-slate-600 hover:text-slate-800 dark:text-slate-300">History</button>
                        <button onClick={() => { setReviewsOpenFor(product.id); loadServerReviews(product.id); loadClientReviews(product.id); }} className="text-slate-600 hover:text-slate-800 dark:text-slate-300">Reviews</button>
                        <button onClick={() => setReportsOpenFor({ productId: product.id })} className="text-slate-600 hover:text-slate-800 dark:text-slate-300">Reports</button>
                        <button onClick={() => setBarcodeOpenFor({ id: product.barcode || 'N/A', name: product.name })} className="text-slate-600 hover:text-slate-800 dark:text-slate-300">Barcode</button>
                        <button onClick={() => toggleVisibility(product.id, product.status)} className={`px-3 py-1 rounded-lg ${product.status === 'active' ? 'bg-yellow-50 text-amber-700 hover:bg-yellow-100' : 'bg-green-50 text-emerald-700 hover:bg-green-100'}`}>{product.status === 'active' ? 'Hide' : 'Unhide'}</button>
                        <button onClick={() => handleDeleteClick(product.id)} className="text-red-600 hover:text-red-800 dark:text-red-300">Delete</button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-col sm:flex-row justify-between items-center mt-6 gap-4">
          <div className="flex flex-wrap gap-2">
            <button
              onClick={selectAll}
              className="px-4 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:hover:bg-blue-900/50 dark:text-blue-300 rounded-lg font-medium transition-colors duration-200 text-sm"
            >
              Select All
            </button>
            <button
              onClick={deselectAll}
              className="px-4 py-2 bg-slate-50 hover:bg-slate-100 text-slate-700 dark:bg-slate-700 dark:hover:bg-slate-600 dark:text-slate-300 rounded-lg font-medium transition-colors duration-200 text-sm"
            >
              Deselect All
            </button>
            {selectedProducts.length > 0 && (
              <button onClick={() => setIsBulkOpen(true)} className="px-4 py-2 bg-amber-50 hover:bg-amber-100 text-amber-700 dark:bg-amber-900/20 dark:text-amber-300 rounded-lg font-medium transition-colors duration-200 text-sm">
                Bulk Edit ({selectedProducts.length})
              </button>
            )}
            {selectedProducts.length > 0 && (
              <button
                onClick={bulkDelete}
                className="px-4 py-2 bg-red-50 hover:bg-red-100 text-red-700 dark:bg-red-900/30 dark:hover:bg-red-900/50 dark:text-red-300 rounded-lg font-medium transition-colors duration-200 text-sm flex items-center gap-1"
              >
                <FiTrash2 size={14} /> Delete Selected ({selectedProducts.length})
              </button>
            )}
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
              className="px-4 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 flex items-center gap-1"
            >
              ← Previous
            </button>
            <div className="px-4 py-2 bg-slate-100 dark:bg-slate-700 rounded-lg">
              <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                {currentPage} of {totalPages}
              </span>
            </div>
            <button
              onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
              disabled={currentPage === totalPages}
              className="px-4 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 flex items-center gap-1"
            >
              Next →
            </button>
          </div>
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm overflow-y-auto h-full w-full z-50 flex items-center justify-center p-4">
          <div className="relative bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-4xl max-h-[90vh] overflow-y-auto modal-enter">
            <div className="p-6 md:p-8">
              <div className="flex items-center justify-between mb-6 animate-scale-in">
                <h3 className="text-2xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-3">
                  <span className="text-3xl">{editingProduct ? "✏️" : "➕"}</span>
                  {editingProduct ? "Edit Product" : "Add New Product"}
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    onClick={closeModal}
                    className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors duration-200 p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg"
                  >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-6">
                {/* ARIA live region for validation errors */}
                {Object.keys(formErrors).length > 0 && (
                  <div role="alert" aria-live="assertive" className="text-sm text-red-600 dark:text-red-400">
                    Please fix the highlighted errors before submitting the form.
                  </div>
                )}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                      Product Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      name="name"
                      type="text"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className={`w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 transition-all duration-200 ${formErrors.name ? 'border-red-400 dark:border-red-600' : 'border-slate-300 dark:border-slate-600'}`}
                      placeholder="Enter product name"
                      aria-invalid={!!formErrors.name}
                      aria-describedby={formErrors.name ? 'error-name' : undefined}
                      required
                    />
                    {formErrors.name && <div id="error-name" className="text-xs text-red-600 dark:text-red-400 mt-1">{formErrors.name}</div>}
                  </div>

                  <div className="space-y-2">
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                      SKU
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        name="sku"
                        type="text"
                        value={formData.sku}
                        onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                        className="flex-1 px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 transition-all duration-200"
                        placeholder="Optional SKU or product code"
                      />
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, sku: generateSKU() })}
                        className="px-3 py-2 bg-slate-50 hover:bg-slate-100 dark:bg-slate-700 dark:hover:bg-slate-600 rounded-xl text-sm"
                      >
                        Regenerate
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                      Barcode
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        name="barcode"
                        type="text"
                        value={formData.barcode || ''}
                        onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
                        className="flex-1 px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 transition-all duration-200"
                        placeholder="Barcode / UPC"
                      />
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, barcode: generateBarcode() })}
                        className="px-3 py-2 bg-slate-50 hover:bg-slate-100 dark:bg-slate-700 dark:hover:bg-slate-600 rounded-xl text-sm"
                      >
                        Regenerate
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                      Price (₱) <span className="text-red-500">*</span>
                    </label>
                    <input
                      name="price"
                      type="number"
                      step="0.01"
                      value={formData.price}
                      onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                      className={`w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 transition-all duration-200 ${formErrors.price ? 'border-red-400 dark:border-red-600' : 'border-slate-300 dark:border-slate-600'}`}
                      placeholder="0.00"
                      aria-invalid={!!formErrors.price}
                      aria-describedby={formErrors.price ? 'error-price' : undefined}
                      required
                    />
                    {formErrors.price && <div id="error-price" className="text-xs text-red-600 dark:text-red-400 mt-1">{formErrors.price}</div>}
                  </div>

                  <div className="space-y-2">
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                      Old Price (optional)
                    </label>
                    <input
                      name="oldPrice"
                      type="number"
                      step="0.01"
                      value={formData.oldPrice || ''}
                      onChange={(e) => setFormData({ ...formData, oldPrice: e.target.value })}
                      className="w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 transition-all duration-200"
                      placeholder="Previous price"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                      Stock Quantity <span className="text-red-500">*</span>
                    </label>
                    <input
                      name="stock"
                      type="number"
                      value={formData.stock}
                      onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
                      className={`w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 transition-all duration-200 ${formErrors.stock ? 'border-red-400 dark:border-red-600' : 'border-slate-300 dark:border-slate-600'}`}
                      placeholder="0"
                      aria-invalid={!!formErrors.stock}
                      aria-describedby={formErrors.stock ? 'error-stock' : undefined}
                      required
                    />
                    {formErrors.stock && <div id="error-stock" className="text-xs text-red-600 dark:text-red-400 mt-1">{formErrors.stock}</div>}
                  </div>

                  <div className="space-y-2">
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                      Quantity (package / unit count)
                    </label>
                    <input
                      name="quantity"
                      type="number"
                      value={formData.quantity || ''}
                      onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                      className="w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 transition-all duration-200"
                      placeholder="Optional quantity"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                      Low-stock Threshold
                    </label>
                    <input
                      name="threshold"
                      type="number"
                      value={formData.threshold}
                      onChange={(e) => setFormData({ ...formData, threshold: e.target.value })}
                      className="w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 transition-all duration-200"
                      placeholder="5"
                    />
                    <div className="text-xs text-slate-500 dark:text-slate-400">Notify when stock is at or below this value.</div>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                      Sales Count
                    </label>
                    <input
                      type="number"
                      value={formData.sales}
                      onChange={(e) => setFormData({ ...formData, sales: e.target.value })}
                      className="w-full px-4 py-3 border border-slate-300 dark:border-slate-600 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 transition-all duration-200"
                      placeholder="0"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">Rating</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      max="5"
                      value={formData.rating || 0}
                      onChange={(e) => setFormData({ ...formData, rating: e.target.value })}
                      className="w-full px-4 py-3 border border-slate-300 dark:border-slate-600 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 transition-all duration-200"
                      placeholder="Average rating"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">Discount (%)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={formData.discount || 0}
                      onChange={(e) => setFormData({ ...formData, discount: e.target.value })}
                      className="w-full px-4 py-3 border border-slate-300 dark:border-slate-600 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 transition-all duration-200"
                      placeholder="Discount percentage"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                      Category <span className="text-red-500">*</span>
                    </label>
                      <select
                      name="category"
                      value={formData.categoryId || ''}
                      onChange={(e) => {
                        const id = e.target.value;
                        const cat = categories.find(c => String(c._id) === String(id));
                        setFormData({ ...formData, categoryId: id, category: cat ? cat.name : '', subCategoryId: '', subCategory: '' });
                      }}
                      className={`w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 transition-all duration-200 ${formErrors.category ? 'border-red-400 dark:border-red-600' : 'border-slate-300 dark:border-slate-600'}`}
                      aria-invalid={!!formErrors.category}
                      aria-describedby={formErrors.category ? 'error-category' : undefined}
                      required
                    >
                      <option value="">Select Category</option>
                      {parentCategories.map(cat => <option key={cat._id} value={cat._id}>{cat.name}</option>)}
                    </select>
                    {formErrors.category && <div id="error-category" className="text-xs text-red-600 dark:text-red-400 mt-1">{formErrors.category}</div>}
                  </div>

                  {/* Subcategory select (appears when parent has children) */}
                  {subcategoriesForSelected && subcategoriesForSelected.length > 0 && (
                    <div className="space-y-2">
                      <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">Subcategory <span className="text-sm font-normal text-slate-500 dark:text-slate-400">(optional)</span></label>
                      <select
                        name="subCategory"
                        value={formData.subCategoryId || ''}
                        onChange={(e) => {
                          const sid = e.target.value;
                          const sub = categories.find(c => String(c._id) === String(sid));
                          setFormData({ ...formData, subCategoryId: sid, subCategory: sub ? sub.name : '' });
                        }}
                        className="w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 transition-all duration-200"
                      >
                        <option value="">Select Subcategory</option>
                        {subcategoriesForSelected.map(s => <option key={s._id} value={s._id}>{s.name}</option>)}
                      </select>
                      {formErrors.subCategory && <div id="error-subcategory" className="text-xs text-red-600 dark:text-red-400 mt-1">{formErrors.subCategory}</div>}
                    </div>
                  )}

                  <div className="space-y-2">
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                      Date Added <span className="text-red-500">*</span>
                    </label>
                    <input
                      name="dateAdded"
                      type="date"
                      value={formData.dateAdded}
                      onChange={(e) => setFormData({ ...formData, dateAdded: e.target.value })}
                      className={`w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 transition-all duration-200 ${formErrors.dateAdded ? 'border-red-400 dark:border-red-600' : 'border-slate-300 dark:border-slate-600'}`}
                      aria-invalid={!!formErrors.dateAdded}
                      aria-describedby={formErrors.dateAdded ? 'error-dateAdded' : undefined}
                      required
                    />
                    {formErrors.dateAdded && <div id="error-dateAdded" className="text-xs text-red-600 dark:text-red-400 mt-1">{formErrors.dateAdded}</div>}
                  </div>

                  <div className="space-y-2">
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                      Status
                    </label>
                    <select
                      value={formData.status}
                      onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                      className="w-full px-4 py-3 border border-slate-300 dark:border-slate-600 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 transition-all duration-200"
                    >
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </div>

                  <div className="flex items-center gap-3">
                    <input
                      id="isFeatured"
                      name="isFeatured"
                      type="checkbox"
                      checked={!!formData.isFeatured}
                      onChange={(e) => setFormData({ ...formData, isFeatured: e.target.checked })}
                      className="w-5 h-5 text-blue-600 bg-white border rounded focus:ring-2 focus:ring-blue-500"
                    />
                    <label htmlFor="isFeatured" className="text-sm text-slate-700 dark:text-slate-300">Featured product (show in promos)</label>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                    Description
                  </label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className="w-full px-4 py-3 border border-slate-300 dark:border-slate-600 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 transition-all duration-200 resize-none"
                    rows="4"
                    placeholder="Enter product description..."
                  />
                </div>

                <div className="space-y-4">
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">Product Badges (admin editable — saved to server)</label>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="block text-sm font-medium text-slate-600 dark:text-slate-400">Shipping Text</label>
                      <input
                        type="text"
                        value={formData.shipping}
                        onChange={(e) => setFormData({ ...formData, shipping: e.target.value })}
                        className="w-full px-4 py-3 border border-slate-300 dark:border-slate-600 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 transition-all duration-200"
                        placeholder="free shipping and return now"
                      />
                      <div className="flex items-center gap-3">
                        <input
                          id="showShippingBadge"
                          type="checkbox"
                          checked={!!formData.showShippingBadge}
                          onChange={(e) => setFormData({ ...formData, showShippingBadge: e.target.checked })}
                          className="w-4 h-4 text-blue-600 bg-white border rounded focus:ring-2 focus:ring-blue-500"
                        />
                        <label htmlFor="showShippingBadge" className="text-sm text-slate-700 dark:text-slate-300">Show shipping badge</label>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="block text-sm font-medium text-slate-600 dark:text-slate-400">Returns Text</label>
                      <input
                        type="text"
                        value={formData.returns}
                        onChange={(e) => setFormData({ ...formData, returns: e.target.value })}
                        className="w-full px-4 py-3 border border-slate-300 dark:border-slate-600 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 transition-all duration-200"
                        placeholder="returns accepted within 30 days"
                      />
                      <div className="flex items-center gap-3">
                        <input
                          id="showReturnsBadge"
                          type="checkbox"
                          checked={!!formData.showReturnsBadge}
                          onChange={(e) => setFormData({ ...formData, showReturnsBadge: e.target.checked })}
                          className="w-4 h-4 text-blue-600 bg-white border rounded focus:ring-2 focus:ring-blue-500"
                        />
                        <label htmlFor="showReturnsBadge" className="text-sm text-slate-700 dark:text-slate-300">Show returns badge</label>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="block text-sm font-medium text-slate-600 dark:text-slate-400">Dispatch Text</label>
                      <input
                        type="text"
                        value={formData.dispatch}
                        onChange={(e) => setFormData({ ...formData, dispatch: e.target.value })}
                        className="w-full px-4 py-3 border border-slate-300 dark:border-slate-600 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 transition-all duration-200"
                        placeholder="same day dispatch"
                      />
                      <div className="flex items-center gap-3">
                        <input
                          id="showDispatchBadge"
                          type="checkbox"
                          checked={!!formData.showDispatchBadge}
                          onChange={(e) => setFormData({ ...formData, showDispatchBadge: e.target.checked })}
                          className="w-4 h-4 text-blue-600 bg-white border rounded focus:ring-2 focus:ring-blue-500"
                        />
                        <label htmlFor="showDispatchBadge" className="text-sm text-slate-700 dark:text-slate-300">Show dispatch badge</label>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="block text-sm font-medium text-slate-600 dark:text-slate-400">Secure Checkout Text</label>
                      <input
                        type="text"
                        value={formData.secureCheckout}
                        onChange={(e) => setFormData({ ...formData, secureCheckout: e.target.value })}
                        className="w-full px-4 py-3 border border-slate-300 dark:border-slate-600 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 transition-all duration-200"
                        placeholder="Secure checkout"
                      />
                      <div className="flex items-center gap-3">
                        <input
                          id="showSecureCheckoutBadge"
                          type="checkbox"
                          checked={!!formData.showSecureCheckoutBadge}
                          onChange={(e) => setFormData({ ...formData, showSecureCheckoutBadge: e.target.checked })}
                          className="w-4 h-4 text-blue-600 bg-white border rounded focus:ring-2 focus:ring-blue-500"
                        />
                        <label htmlFor="showSecureCheckoutBadge" className="text-sm text-slate-700 dark:text-slate-300">Show secure checkout badge</label>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                    Product Images
                  </label>
                  <div className="space-y-3">
                    {(formData.imageZones || []).map((zone, index) => (
                      <div
                        key={index}
                        className={`relative border-2 border-dashed rounded-xl p-6 transition-all duration-200 cursor-pointer ${
                          zone.preview
                            ? 'border-green-300 bg-green-50 dark:bg-green-900/10'
                            : 'border-slate-300 dark:border-slate-600 hover:border-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/10'
                        }`}
                        onDragOver={handleDragOver}
                        onDrop={(e) => handleDrop(e, index)}
                        onClick={() => document.getElementById(`image-input-${index}`).click()}
                      >
                        {zone.preview ? (
                          <div className="flex items-center gap-4">
                            <img
                              src={zone.preview}
                              alt={`Preview ${index + 1}`}
                              className="w-16 h-16 object-cover rounded-lg"
                            />
                            <div className="flex-1">
                              <p className="text-sm text-slate-700 dark:text-slate-300 font-medium">Image {index + 1}</p>
                              <p className="text-xs text-slate-500 dark:text-slate-400">Click to replace</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeImageAt(index)}
                              className="text-red-500 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 p-1"
                            >
                              <FiTrash2 size={16} />
                            </button>
                            <input
                              id={`image-input-${index}`}
                              type="file"
                              accept="image/*"
                              onChange={(e) => handleImageUpload(e.target.files, index)}
                              className="hidden"
                            />
                          </div>
                        ) : (
                          <div className="text-center">
                            <FiPlus className="mx-auto h-8 w-8 text-slate-400 dark:text-slate-500 mb-2" />
                            <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">
                              Drag & drop image here or{' '}
                              <span className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 underline">browse</span>
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">PNG, JPG, GIF up to 10MB</p>
                            <input
                              id={`image-input-${index}`}
                              type="file"
                              accept="image/*"
                              onChange={(e) => handleImageUpload(e.target.files, index)}
                              className="hidden"
                            />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-4 pt-6 border-t border-slate-200 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="px-6 py-3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-300 rounded-xl font-semibold transition-all duration-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBarcodeOpenFor({ id: formData.barcode || Date.now(), name: formData.name || 'product' });
                    }}
                    className="px-4 py-2 bg-slate-50 hover:bg-slate-100 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 rounded-xl font-medium transition-colors duration-200"
                  >
                    Preview Barcode
                  </button>
                  <button
                    type="submit"
                    className="px-6 py-3 bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white rounded-xl font-semibold transition-all duration-300 shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 flex items-center gap-2"
                  >
                    <span>{editingProduct ? "✏️" : "➕"}</span>
                    {editingProduct ? "Update Product" : "Add Product"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
  <BulkEditModal open={isBulkOpen} onClose={() => setIsBulkOpen(false)} selectedProducts={selectedProducts.map(id => products.find(p => p.id === id)).filter(Boolean)} categories={categories.map(c => c.name)} onApply={applyBulkChanges} />
  <CategoryManager open={isCategoryOpen} onClose={() => setIsCategoryOpen(false)} categories={categories} setCategories={setCategories} />
  <CsvImporter open={isCsvOpen} onClose={() => setIsCsvOpen(false)} categories={categories.map(c => c.name)} onImport={handleCsvImport} />
  <ProductHistory open={!!historyOpenFor} onClose={() => setHistoryOpenFor(null)} entries={auditLog} productId={historyOpenFor || 'all'} />
  <BarcodeGenerator open={!!barcodeOpenFor} onClose={() => setBarcodeOpenFor(null)} value={barcodeOpenFor ? String(barcodeOpenFor.id) : ''} label={barcodeOpenFor ? barcodeOpenFor.name : ''} />
  {/* Reviews moderation modal (reads/writes storefront localStorage reviews_{productId}) */}
  {reviewsOpenFor && (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl w-full max-w-4xl max-h-[90vh] overflow-auto">
        <div className="px-6 py-4 border-b flex items-center justify-between">
          <h3 className="font-semibold text-lg">Manage Reviews for Product</h3>
          <div className="flex items-center gap-2">
            <button onClick={() => setReportsOpenFor({ productId: reviewsOpenFor })} className="text-sm px-4 py-2 rounded-lg bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700 text-white font-medium transition-all duration-200 shadow-md">View All Reports</button>
            <button onClick={() => { importReviewsForProduct(reviewsOpenFor); loadClientReviews(reviewsOpenFor); }} className="text-sm px-4 py-2 rounded-lg bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white font-medium transition-all duration-200 shadow-md">Import from localStorage</button>
            <button onClick={() => { loadServerReviews(reviewsOpenFor); loadClientReviews(reviewsOpenFor); }} className="text-sm px-4 py-2 rounded-lg bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white font-medium transition-all duration-200 shadow-md">Load all reviews</button>

            <button onClick={() => setReviewsOpenFor(null)} className="text-sm px-4 py-2 rounded-lg bg-gradient-to-r from-gray-500 to-slate-600 hover:from-gray-600 hover:to-slate-700 text-white font-medium transition-all duration-200 shadow-md">Close</button>
          </div>
        </div>
        <div className="p-6 space-y-4">
          {(function renderReviews() {
            try {
              // combine server and client reviews
              const serverList = serverReviewsList || [];
              const clientList = clientReviewsList || [];
              const combinedList = [...serverList, ...clientList];
              if (!Array.isArray(combinedList) || combinedList.length === 0) return (<div className="p-6 text-center text-gray-600">No reviews found for this product.</div>);
              return (
                <div className="space-y-3">
                  {combinedList.map((r) => (
                    <div key={r.id || r._id} className="p-3 rounded-xl border bg-white dark:bg-slate-700 flex items-start gap-4">
                      <div className="flex-shrink-0">
                        <img src={r.avatar || '/placeholder-avatar.png'} alt={r.name} className="w-12 h-12 rounded-full object-cover" />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="font-semibold">{r.name}</div>
                            <div className="text-xs text-gray-500">{r.date ? new Date(r.date).toLocaleString() : ''}</div>
                            <div className="text-xs text-blue-600">{serverList.find(s => s._id === r._id) ? 'Server' : 'Client'}</div>
                          </div>
                          <div className="flex items-center gap-2 flex-wrap">
                            {serverList.find(s => s._id === r._id) ? (
                              // server-backed actions
                              <>
                                {!r.approved && <button onClick={() => { try { approveReview(r._id || r.id); } catch (e) { pushToast('Failed to approve', 'error'); } }} className="px-4 py-2 bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-600 hover:to-green-700 text-white rounded-lg font-medium text-sm transition-all duration-200 shadow-md">Approve</button>}
                                <button onClick={() => { try { deleteReview(r._id || r.id); } catch (e) { pushToast('Failed to delete', 'error'); } }} className="px-4 py-2 bg-gradient-to-r from-red-500 to-pink-600 hover:from-red-600 hover:to-pink-700 text-white rounded-lg font-medium text-sm transition-all duration-200 shadow-md">Delete</button>
                              </>
                            ) : (
                              // client actions (legacy localStorage)
                              <>
                                {!r.approved && <button onClick={() => { try { r.approved = true; const k = STORAGE_KEYS.reviews(reviewsOpenFor); const raw2 = localStorage.getItem(k) || '[]'; const arr = JSON.parse(raw2); const updated = arr.map(x => x.id === r.id ? { ...x, approved: true } : x); localStorage.setItem(k, JSON.stringify(updated)); pushToast('Review approved', 'success'); loadClientReviews(reviewsOpenFor); } catch (e) { pushToast('Failed to approve', 'error'); } }} className="px-4 py-2 bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-600 hover:to-green-700 text-white rounded-lg font-medium text-sm transition-all duration-200 shadow-md">Approve</button>}
                              </>
                            )}

                            <button onClick={() => setReportsOpenFor({ productId: reviewsOpenFor, reviewId: r._id || r.id })} className="px-4 py-2 bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700 text-white rounded-lg font-medium text-sm transition-all duration-200 shadow-md">View Reports</button>
                          </div>
                        </div>
                        <div className="mt-2 text-gray-800 dark:text-gray-200">{r.comment}</div>
                        {r.media && r.media.length > 0 && (
                          <div className="mt-2 flex gap-2">
                            {r.media.map((m, idx) => (
                              <div key={idx} className="w-28 h-20 bg-gray-100 rounded overflow-hidden">
                                {m.type === 'image' ? <img src={m.url} className="w-full h-full object-cover" /> : <video src={m.url} className="w-full h-full object-cover" controls />}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              );
            } catch (e) {
              return (<div className="p-6 text-red-600">Failed to load reviews</div>);
            }
          })()}
        </div>
      </div>
    </div>
  )}
  {/* Reports Modal */}
  {reportsOpenFor && (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl w-full max-w-4xl max-h-[90vh] overflow-auto">
        <div className="px-6 py-4 border-b flex items-center justify-between">
           <h3 className="font-semibold text-lg">{reportsOpenFor.reviewId ? 'Reports for Specific Review' : 'Reported Reviews for Product'}</h3>
           <div className="flex items-center gap-2">
             <button onClick={() => { if (reportsOpenFor?.productId) loadReports(reportsOpenFor.productId, reportsOpenFor.reviewId).then(() => pushToast('Reports refreshed', 'success')); }} className="text-sm px-4 py-2 rounded-lg bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white font-medium transition-all duration-200 shadow-md">Refresh Reports</button>
             <button onClick={() => setReportsOpenFor(null)} className="text-sm px-4 py-2 rounded-lg bg-gradient-to-r from-gray-500 to-slate-600 hover:from-gray-600 hover:to-slate-700 text-white font-medium transition-all duration-200 shadow-md">Close</button>
           </div>
         </div>
        <div className="p-6 space-y-4">
          {reportsList && reportsList.length > 0 ? (
            <div className="space-y-3">
              {reportsList.map((report, index) => (
                <div key={index} className="p-4 rounded-xl border bg-gradient-to-r from-red-50 to-pink-50 dark:from-red-900/20 dark:to-pink-900/20 border-red-200 dark:border-red-700">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <div className="text-sm font-medium text-red-700 dark:text-red-300">Report #{index + 1}</div>
                        <div className="text-xs text-gray-500">{new Date(report.date).toLocaleString()}</div>
                      </div>
                      <div className="mb-2">
                        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Reason:</span>
                        <span className="text-sm text-gray-800 dark:text-gray-200 ml-2">{report.reason}</span>
                      </div>
                      {report.details && (
                        <div className="mb-2">
                          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Details:</span>
                          <span className="text-sm text-gray-800 dark:text-gray-200 ml-2">{report.details}</span>
                        </div>
                      )}
                      {report.target && report.target.snippet && (
                        <div className="mb-2">
                          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Review Snippet:</span>
                          <span className="text-sm text-gray-800 dark:text-gray-200 ml-2 italic">"{report.target.snippet}"</span>
                        </div>
                      )}
                      {report.target && report.target.reviewer && (
                        <div className="mb-2">
                          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Reported By:</span>
                          <span className="text-sm text-gray-800 dark:text-gray-200 ml-2">{report.target.reviewer}</span>
                        </div>
                      )}
                    </div>
                    <div className="flex flex-col gap-2">
                      <button onClick={() => deleteReportedReview(report.target?.id)} className="px-4 py-2 bg-gradient-to-r from-red-500 to-pink-600 hover:from-red-600 hover:to-pink-700 text-white rounded-lg font-medium text-sm transition-all duration-200 shadow-md">Remove Review</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-6 text-center text-gray-600 dark:text-gray-400">
              No reports found for this product.
            </div>
          )}
        </div>
      </div>
    </div>
  )}
  <Toasts toasts={toasts} onClose={(id) => setToasts(prev => prev.filter(t => t.id !== id))} />

  {/* Delete Confirmation Modal */}
  {deleteConfirmOpen && productToDelete && (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 w-full max-w-md">
        <div className="p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-12 h-12 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
              <FiTrash2 size={24} className="text-red-600 dark:text-red-400" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Delete Product</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">This action cannot be undone</p>
            </div>
          </div>
          <div className="mb-4">
            <p className="text-sm text-slate-700 dark:text-slate-300 mb-2">
              Are you sure you want to delete <span className="font-semibold text-slate-900 dark:text-slate-100">"{productToDelete.name}"</span>?
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Type <span className="font-mono bg-slate-100 dark:bg-slate-700 px-2 py-1 rounded text-xs">"delete this product"</span> to confirm.
            </p>
          </div>
          <div className="space-y-3">
            <input
              type="text"
              value={deleteConfirmationText}
              onChange={(e) => setDeleteConfirmationText(e.target.value)}
              placeholder='Type "delete this product"'
              className="w-full px-4 py-3 border border-slate-300 dark:border-slate-600 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 transition-all duration-200"
              autoFocus
            />
            <div className="flex gap-3">
              <button
                onClick={cancelDelete}
                className="flex-1 px-4 py-3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-300 rounded-xl font-semibold transition-all duration-200"
              >
                Cancel
              </button>
              <button
                onClick={confirmDeleteProduct}
                disabled={deleteConfirmationText !== "delete this product"}
                className="flex-1 px-4 py-3 bg-red-600 hover:bg-red-700 disabled:bg-red-300 disabled:cursor-not-allowed text-white rounded-xl font-semibold transition-all duration-200"
              >
                Delete Product
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )}

    </div>
  );
}
