import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from 'react-router-dom';
import { io as ioClient } from 'socket.io-client';
import { useAuth } from '../../context/AuthContext.jsx';
import { useNotifications } from '../../context/NotificationsContext.jsx';
import { useCart } from '../../context/CartContext.jsx';
import { useLoginModal } from '../../context/LoginModalContext.jsx';
import {
  Breadcrumbs,
  Link,
  Typography,
  Rating,
  Skeleton,
  Chip,
  Tooltip,
  IconButton,
  TextField,
  Button,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Box,
} from "@mui/material";
import FavoriteBorderOutlinedIcon from "@mui/icons-material/FavoriteBorderOutlined";
import FavoriteIcon from "@mui/icons-material/Favorite";
import ShareOutlinedIcon from "@mui/icons-material/ShareOutlined";
import FlagOutlinedIcon from "@mui/icons-material/FlagOutlined";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import MoreVertIcon from '@mui/icons-material/MoreVert';
import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";
import LocalShippingOutlinedIcon from "@mui/icons-material/LocalShippingOutlined";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import SecurityIcon from "@mui/icons-material/Security";
import RecommendedProducts from '../../components/RecommendedProducts';
// Using custom Magnifier component for fixed-base zoom lens

const STORAGE_KEYS = {
  cart: "cart_items",
  wishlist: "wishlist_items",
  shipping: (id) => `shipping_${id}`,
  product: (id) => `product_${id}`,
  reviews: (id) => `reviews_${id}`,
  helpfulVotes: (id) => `helpful_votes_${id}`,
};

const DEFAULT_PRODUCT = {
  id: "demo-product-1",
  title: "Organic Honey 500g - Raw & Unfiltered",
  brand: "GroceryWise Naturals",
  price: 14.99,
  oldPrice: 18.99,
  sku: "GW-HNY-500",
  stock: 24,
  category: "Pantry > Sweeteners",
  rating: 4.2,
  images: [
    {
      src: "https://i.ebayimg.com/00/s/MTUwM1gxMjAw/z/z3MAAOSwuZllF55U/$_1.JPG?set_id=880000500F",
      alt: "Organic honey jar on a wooden table",
    },
    {
      src: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT7GFnxbUhCVJ-95C0DijxzeBtuRMVkxOYJbw&s",
      alt: "Honey spoon dripping raw honey",
    },
    {
      src: "https://down-ph.img.susercontent.com/file/sg-11134201-22110-zh0l6yoposjv45_tn.webp",
      alt: "Bee on a honeycomb",
    },
    {
      src: "https://shopsuki.ph/cdn/shop/files/4800016633799_1000x.jpg?v=1752723570",
      alt: "Breakfast with bread and honey",
    },
    {
      src: "https://img06.weeecdn.com/item/image/410/738/223D56D94455DD93.jpg!c750x0.jpeg",
      alt: "Breakfast with bread and honey",
    },
  ],
  shortDescription:
    "Pure, raw, and unfiltered organic honey sourced from sustainable beekeepers. Perfect for tea, baking, and natural remedies.",
  description:
    "Experience the rich flavor of our Organic Raw Honey. Unfiltered to preserve natural enzymes and antioxidants. Sourced from sustainable apiaries, it is gently strained and never heated, maintaining its wholesome goodness. Ideal as a natural sweetener, for soothing sore throats, or as a nutritious addition to breakfasts and desserts.",
  features: [
    // default features removed per request — leave empty or populate per-product
  ],
  
  variants: {
    /*
    colors: [
      { id: "amber", label: "Amber", value: "#f59e0b", imageIndex: 0 },
      { id: "gold", label: "Golden", value: "#fbbf24", imageIndex: 1 },
      { id: "dark", label: "Dark", value: "#b45309", imageIndex: 2 },
      { id: "light", label: "Light", value: "#fde68a", imageIndex: 3 },
    ],
    sizes: [
      { id: "250g", label: "250g", priceDelta: -5 },
      { id: "500g", label: "500g", priceDelta: 0 },
      { id: "1kg", label: "1kg", priceDelta: 12 },
    ],
    */
  },
};

const numberFormat = (n) => {
  if (n === null || n === undefined || n === '') return "";
  try {
    // Format using Philippine peso currency symbol (₱)
    return new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(Number(n));
  } catch (e) {
    try { return Number(n).toFixed(2); } catch { return String(n); }
  }
};

// Format sales count into friendly string like 3K+ or 2.3M+
const formatSold = (n) => {
  if (n === null || n === undefined) return '';
  const num = Number(n) || 0;
  if (num <= 0) return '';
  if (num >= 1000000) {
    const m = Math.floor(num / 1000000);
    return `${m}M+`;
  }
  if (num >= 1000) {
    const k = Math.floor(num / 1000);
    return `${k}K+`;
  }
  return `${num.toLocaleString()}`;
};

const useLocalStorage = (key, initialValue) => {
  const [value, setValue] = useState(() => {
    try {
      const item = window.localStorage.getItem(key);
      return item ? JSON.parse(item) : initialValue;
    } catch {
      return initialValue;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // ignore
    }
  }, [key, value]);

  return [value, setValue];
};

const Magnifier = ({ src, zoom = 2, lensSize = 220, alt }) => {
  const [visible, setVisible] = useState(false);
  const [pos, setPos] = useState({ x: 50, y: 50 });
  const containerRef = React.useRef(null);

  const onMove = (e) => {
    const rect = containerRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setPos({ x: Math.min(100, Math.max(0, x)), y: Math.min(100, Math.max(0, y)) });
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full bg-white overflow-hidden"
      onMouseEnter={() => setVisible(true)}
      onMouseMove={onMove}
      onMouseLeave={() => setVisible(false)}
      onTouchStart={() => setVisible(true)}
      onTouchEnd={() => setVisible(false)}
    >
      <img src={src} alt={alt} className="w-full h-full object-contain block" />
      {/* Lens */}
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

const ImageGallery = ({ images, selectedIndex, onSelect }) => {
  const src = images[selectedIndex] && images[selectedIndex].src ? images[selectedIndex].src : '';
  return (
    <div className="flex flex-col gap-3">
      <div className="relative rounded-xl overflow-hidden border bg-gradient-to-br from-white to-gray-50 border-gray-200/80 shadow-sm hover:shadow-md transition-all duration-300">
        <div className="h-[420px] w-full group">
          <Magnifier src={src} alt={(images[selectedIndex] && images[selectedIndex].alt) || ''} zoom={3} lensSize={260} />
          <div className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-gradient-to-tr from-amber-50/40 to-transparent" />
          <div className="pointer-events-none absolute inset-0 ring-1 ring-black/5 rounded-xl" />
        </div>
      </div>
      <div className="grid grid-cols-4 gap-3">
        {images.map((img, idx) => (
          <button
            key={idx}
            aria-label={`Select image ${idx + 1}`}
            onClick={() => onSelect(idx)}
            className={`h-20 rounded-lg overflow-hidden border transition-all duration-200 bg-white relative group ${
              idx === selectedIndex
                ? "border-amber-500 ring-2 ring-amber-300 shadow-sm"
                : "border-gray-200 hover:border-amber-300 hover:ring-1 hover:ring-amber-200"
            }`}
          >
            <img src={img.src} alt={img.alt} className="w-full h-full object-cover" />
            <span className="absolute inset-0 bg-gradient-to-tr from-amber-50/0 to-amber-100/0 group-hover:from-amber-50/30 group-hover:to-amber-100/30 transition-colors" />
          </button>
        ))}
      </div>
    </div>
  );
};

const QuantitySelector = ({ value, min = 1, max = 99, onChange }) => {
  const dec = () => onChange(Math.max(min, value - 1));
  const inc = () => onChange(Math.min(max, value + 1));

  return (
    <div className="inline-flex items-center border border-gray-300 rounded-md overflow-hidden shadow-sm">
      <button
        onClick={dec}
        className="p-2 hover:bg-gray-100 active:scale-[0.98] transition"
        aria-label="Decrease quantity"
      >
        <RemoveIcon fontSize="small" />
      </button>
      <div className="px-4 py-2 min-w-[3rem] text-center select-none">{value}</div>
      <button
        onClick={inc}
        className="p-2 hover:bg-gray-100 active:scale-[0.98] transition"
        aria-label="Increase quantity"
      >
        <AddIcon fontSize="small" />
      </button>
    </div>
  );
};



// Simulate a logged-in user (replace with real user context in production)
const DEFAULT_AVATAR = '/placeholder-avatar.svg';
const mockUser = { name: "ERIN PICARDAL", avatar: DEFAULT_AVATAR };

const Reviews = ({ productId, isAdmin = false, onSummaryChange, onReport, onImageClick }) => {
  const { notify } = useNotifications();
  const API_BASE = import.meta.env.VITE_API_URL || '';
  const [reviews, setReviews] = useState([]);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [media, setMedia] = useState([]); // Array of { type, url, file }
  const [sortBy, setSortBy] = useState("newest");
  const [filter, setFilter] = useState("all"); // all, image, video
  const [voted, setVoted] = useLocalStorage(STORAGE_KEYS.helpfulVotes(productId), []);
  const [submitting, setSubmitting] = useState(false);

  // get auth and login modal so we can require login for review posting
  const { user } = useAuth();
  const { openLogin } = useLoginModal();

  const average = useMemo(() => {
    if (!reviews.length) return 0;
    return reviews.reduce((sum, r) => sum + (r.rating || 0), 0) / reviews.length;
  }, [reviews]);

  // fetch reviews from server
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        if (!API_BASE || !productId) return;
        const res = await fetch(`${API_BASE}/api/product/${productId}/reviews`);
        if (!mounted) return;
        if (!res.ok) return;
        const data = await res.json();
        const list = data && (data.reviews || data.data || data) ? (data.reviews || data.data || data) : [];
        if (Array.isArray(list)) {
          setReviews(list);
          // report summary to parent
          if (typeof onSummaryChange === 'function') {
            const avg = list.length ? (list.reduce((s, r) => s + (r.rating || 0), 0) / list.length) : 0;
            onSummaryChange({ count: list.length, average: avg });
          }
        }
      } catch (e) {
      }
    })();
    return () => { mounted = false; };
  }, [productId]);

  // media helpers (file input -> preview list)
  const handleMediaChange = (e) => {
    const files = Array.from(e.target.files || []);
    const newMedia = files.map((file) => {
      const url = URL.createObjectURL(file);
      return { type: file.type && file.type.startsWith("video") ? "video" : "image", url, file };
    });
    setMedia((prev) => [...prev, ...newMedia]);
  };

  const removeMedia = (idx) => setMedia((prev) => prev.filter((_, i) => i !== idx));

  // filtered + sorted reviews for display
  const sorted = useMemo(() => {
    let copy = Array.isArray(reviews) ? [...reviews] : [];
    // filter by media type
    if (filter === "image") {
      copy = copy.filter((r) => r.media && r.media.some((m) => m.type === "image"));
    } else if (filter === "video") {
      copy = copy.filter((r) => r.media && r.media.some((m) => m.type === "video"));
    }
    // sort
    if (sortBy === "helpful") {
      copy.sort((a, b) => (b.helpful || 0) - (a.helpful || 0));
    } else if (sortBy === "rating-high") {
      copy.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    } else if (sortBy === "rating-low") {
      copy.sort((a, b) => (a.rating || 0) - (b.rating || 0));
    } else {
      copy.sort((a, b) => new Date(b.date) - new Date(a.date));
    }
    return copy;
  }, [reviews, sortBy, filter]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!comment.trim() || !rating || submitting) return;
    if (!user) {
      notify && notify('Please sign in to submit a review', 'info');
      openLogin && openLogin();
      return;
    }
    setSubmitting(true);
    // Build payload but first upload any local files to the server so we store stable URLs
    try {
      if (!API_BASE || !productId) throw new Error('API base or product id missing');
      const token = localStorage.getItem('token');

      // If there are files selected, upload them to the server (Cloudinary) using the uploadImages endpoint
      let mediaPayload = [];
      if (media && media.length > 0) {
        const filesToUpload = media.map((m) => m.file).filter(Boolean);
        if (filesToUpload.length > 0) {
          const fd = new FormData();
          filesToUpload.forEach((f) => fd.append('images', f));

          const uploadRes = await fetch(`${API_BASE}/api/product/uploadImages`, {
            method: 'POST',
            headers: token ? { Authorization: `Bearer ${token}` } : undefined,
            credentials: 'include',
            body: fd,
          });
          const uploadBody = await uploadRes.json().catch(() => null);
          if (!uploadRes.ok) throw new Error((uploadBody && uploadBody.message) || 'Failed to upload media');
          const uploaded = Array.isArray(uploadBody.images) ? uploadBody.images : [];
          // Map uploaded URLs back into original media order: use uploaded URL for entries that had a file,
          // otherwise keep the existing URL (useful if user pasted a direct link)
          let upIndex = 0;
          mediaPayload = media.map((m) => {
            if (m.file) {
              const url = uploaded[upIndex++] || m.url;
              return { type: m.type, url };
            }
            return { type: m.type, url: m.url };
          });
          // Revoke temporary object URLs we created for previews
          media.forEach((m) => { try { if (m.file && m.url && m.url.startsWith('blob:')) URL.revokeObjectURL(m.url); } catch (e) {} });
        } else {
          // No actual File objects (maybe URLs were pasted) — send as-is
          mediaPayload = media.map((m) => ({ type: m.type, url: m.url }));
        }
      }

      const payload = {
        name: user.name || user.fullName || (user.email ? user.email.split('@')[0] : 'Anonymous'),
        avatar: user.avatar || user.photo || '',
        userId: user._id || user.id || null,
        rating,
        comment: comment.trim(),
        date: new Date().toISOString(),
        helpful: 0,
        media: mediaPayload,
        approved: true,
      };

      const res = await fetch(`${API_BASE}/api/product/${productId}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error((body && body.message) || 'Failed to submit review');
      const created = (body && (body.review || body.data || body)) || null;
      if (created) {
        const next = [created, ...reviews];
        setReviews(next);
        if (typeof onSummaryChange === 'function') {
          const avg = next.length ? (next.reduce((s, r) => s + (r.rating || 0), 0) / next.length) : 0;
          onSummaryChange({ count: next.length, average: avg });
        }
      } else {
        const synthetic = { id: crypto.randomUUID(), ...payload };
        const next = [synthetic, ...reviews];
        setReviews(next);
        if (typeof onSummaryChange === 'function') {
          const avg = next.length ? (next.reduce((s, r) => s + (r.rating || 0), 0) / next.length) : 0;
          onSummaryChange({ count: next.length, average: avg });
        }
      }
      setRating(0);
      setComment("");
      setMedia([]);
      notify && notify('Review submitted', 'success');
    } catch (err) {
      notify && notify(err.message || 'Failed to submit review', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const markHelpful = async (id) => {
    if (voted.includes(id)) return; // prevent multiple votes
    try {
      // Optimistic update
      setReviews((prev) => prev.map((r) => ((r._id || r.id) === id ? { ...r, helpful: (r.helpful || 0) + 1 } : r)));
      setVoted([...voted, r._id || r.id]);
      // send to server (best-effort)
      const API_BASE = import.meta.env.VITE_API_URL || '';
      if (!API_BASE) return;
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE}/api/product/${productId}/reviews/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        credentials: 'include',
        body: JSON.stringify({ helpfulIncrement: 1 }),
      });
      if (!res.ok) {
        // Revert optimistic update on failure
        setReviews((prev) => prev.map((r) => ((r._id || r.id) === id ? { ...r, helpful: (r.helpful || 0) - 1 } : r)));
        setVoted((prev) => prev.filter(v => v !== id));
      }
    } catch (e) {
      // Revert on error
      setReviews((prev) => prev.map((r) => ((r._id || r.id) === id ? { ...r, helpful: (r.helpful || 0) - 1 } : r)));
      setVoted((prev) => prev.filter(v => v !== id));
    }
  };

  // Admin functions to approve or delete reviews (server-backed)
  const approveReview = async (id) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE}/api/product/${productId}/reviews/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        credentials: 'include',
        body: JSON.stringify({ approved: true }),
      });
      if (!res.ok) throw new Error('Failed to approve');
      const next = reviews.map((r) => ((r._id || r.id) === id ? { ...r, approved: true } : r));
      setReviews(next);
      if (typeof onSummaryChange === 'function') {
        const avg = next.length ? (next.reduce((s, r) => s + (r.rating || 0), 0) / next.length) : 0;
        onSummaryChange({ count: next.length, average: avg });
      }
      notify && notify('Review approved', 'success');
    } catch (e) {
      notify && notify('Failed to approve review', 'error');
    }
  };

  const deleteReview = async (id) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE}/api/product/${productId}/reviews/${id}`, {
        method: 'DELETE',
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Failed to delete');
      const next = reviews.filter((r) => (r._id || r.id) !== id);
      setReviews(next);
      if (typeof onSummaryChange === 'function') {
        const avg = next.length ? (next.reduce((s, r) => s + (r.rating || 0), 0) / next.length) : 0;
        onSummaryChange({ count: next.length, average: avg });
      }
      notify && notify('Review deleted', 'success');
    } catch (e) {
      notify && notify('Failed to delete review', 'error');
    }
  };

  const deleteOwnReview = async (id) => {
    if (!user) {
      notify && notify('Please sign in to delete reviews', 'error');
      return;
    }
    // Check if the review belongs to the current user
    const review = reviews.find(r => (r._id || r.id) === id);
    if (!review) {
      notify && notify('Review not found', 'error');
      return;
    }
    if (review.userId && String(review.userId) !== String(user._id) && String(review.userId) !== String(user.id)) {
      notify && notify('You can only delete your own reviews', 'error');
      return;
    }
    await deleteReview(id);
  };

  return (
    <div className="space-y-8">
      {/* Header and Sort */}
      <div className="flex items-center gap-3 pb-2 border-b border-gray-200">
        <Rating readOnly precision={0.1} value={average} sx={{ fontSize: 28 }} />
        <span className="text-base text-gray-700 font-medium">{average.toFixed(1)} out of 5</span>
        <Chip label={`${reviews.length} review${reviews.length !== 1 ? "s" : ""}`} size="small" color="warning" />
        <Box sx={{ ml: 'auto', display: 'flex', gap: 2, alignItems: 'center' }}>
          <FormControl size="small" sx={{ minWidth: 160 }}>
            <InputLabel id="sort-select-label">Sort</InputLabel>
            <Select
              labelId="sort-select-label"
              id="sort-select"
              value={sortBy}
              label="Sort"
              onChange={(e) => setSortBy(e.target.value)}
            >
              <MenuItem value="newest">Newest</MenuItem>
              <MenuItem value="helpful">Most Helpful</MenuItem>
              <MenuItem value="rating-high">Highest Rating</MenuItem>
              <MenuItem value="rating-low">Lowest Rating</MenuItem>
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 160 }}>
            <InputLabel id="filter-select-label">Filter</InputLabel>
            <Select
              labelId="filter-select-label"
              id="filter-select"
              value={filter}
              label="Filter"
              onChange={(e) => setFilter(e.target.value)}
            >
              <MenuItem value="all">All</MenuItem>
              <MenuItem value="image">Images Only</MenuItem>
              <MenuItem value="video">Videos Only</MenuItem>
            </Select>
          </FormControl>
        </Box>
      </div>

      {/* Review Form: require login to post */}
      {!user ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-gradient-to-br from-amber-50/60 to-white p-6 rounded-2xl border border-amber-100 shadow-lg items-center">
          <div className="md:col-span-2 flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center border-2 border-amber-100">🔒</div>
            <div>
              <div className="font-semibold text-gray-800">Sign in to write a review</div>
              <div className="text-sm text-gray-600">You need to be signed in to submit reviews. Your profile (name & avatar) will be attached to the review.</div>
            </div>
          </div>
          <div className="md:col-span-2 flex justify-end">
            <Button onClick={() => { openLogin && openLogin(); notify && notify('Please sign in to continue', 'info'); }} variant="contained">Sign in</Button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-gradient-to-br from-amber-50/60 to-white p-6 rounded-2xl border border-amber-100 shadow-lg"
        >
          <div className="flex items-center gap-4 md:col-span-2 mb-2">
            <img src={(user && (user.avatar || user.photo)) || mockUser.avatar || DEFAULT_AVATAR} alt={(user && (user.name || user.fullName)) || mockUser.name} className="w-12 h-12 rounded-full border-2 border-amber-300 shadow" />
            <span className="font-semibold text-lg text-gray-800 tracking-wide">{(user && (user.name || user.fullName || (user.email ? user.email.split('@')[0] : ''))) || mockUser.name}</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-base text-gray-700 font-medium">Your rating</span>
            <Rating value={rating} onChange={(_, v) => setRating(v)} sx={{ fontSize: 28 }} />
          </div>
          <TextField
            label="Your review"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            multiline
            minRows={3}
            className="md:col-span-2"
            required
            sx={{ background: '#fff', borderRadius: 2 }}
          />
          <div className="md:col-span-2 flex flex-col gap-2">
            <label className="text-sm font-medium text-gray-700">Add image or video (optional)</label>
            <input
              type="file"
              accept="image/*,video/*"
              multiple
              onChange={handleMediaChange}
              className="block file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-amber-50 file:text-amber-700 hover:file:bg-amber-100"
            />
            <div className="flex flex-wrap gap-3 mt-2">
              {media.map((m, idx) => (
                <div key={idx} className="relative group">
                  {m.type === "image" ? (
                    <img src={m.url} alt="media" className="w-32 h-32 object-cover rounded-lg border-2 border-amber-200 shadow cursor-pointer hover:scale-105 transition-transform" />
                  ) : (
                    <video src={m.url} className="w-32 h-32 object-cover rounded-lg border-2 border-amber-200 shadow" controls />
                  )}
                  <button
                    type="button"
                    onClick={() => removeMedia(idx)}
                    className="absolute -top-2 -right-2 bg-white border border-gray-300 rounded-full w-7 h-7 flex items-center justify-center text-gray-600 hover:text-red-600 shadow-lg"
                    title="Remove"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </div>
          <div className="md:col-span-2 flex justify-end mt-2">
            <Button type="submit" variant="contained" size="large" disabled={submitting} sx={{ borderRadius: 8, px: 4, py: 1.5, fontWeight: 600, fontSize: 16, background: 'linear-gradient(90deg, #fbbf24, #f59e0b)' }}>
              {submitting ? 'Submitting...' : 'Submit Review'}
            </Button>
          </div>
        </form>
      )}

      {/* Reviews List */}
      <div className="space-y-6">
        {sorted.length === 0 ? (
          <div className="text-base text-gray-600 text-center py-8">No reviews yet. Be the first to review this product.</div>
        ) : (
          sorted.map((r) => (
            <div key={r._id || r.id || `${r.name || ''}-${r.date || ''}` } className="p-6 rounded-2xl border border-amber-100 bg-gradient-to-br from-white to-amber-50/40 shadow-lg flex flex-col md:flex-row gap-6 hover:shadow-amber-200 transition-shadow">
              <div className="flex flex-col items-center md:items-start gap-2 min-w-[100px]">
                <img src={r.avatar || mockUser.avatar || DEFAULT_AVATAR} alt={r.name} className="w-14 h-14 rounded-full border-2 border-amber-300 shadow" />
                <span className="font-semibold text-gray-800 text-center md:text-left">{r.name}</span>
                <span className="text-xs text-gray-500">{new Date(r.date).toLocaleString()}</span>
              </div>
              <div className="flex-1">
                <Rating readOnly value={r.rating} size="medium" className="mt-1" />
                <p className="text-base text-gray-800 mt-2 mb-2 leading-relaxed">
                  {r.comment}
                  {!r.approved && (
                    <span className="inline-block ml-2 px-2 py-1 text-xs bg-yellow-100 text-yellow-800 rounded-full">Pending approval</span>
                  )}
                </p>
                {r.media && r.media.length > 0 && (
                  <div className="flex flex-wrap gap-3 mb-2">
                    {r.media.map((m, idx) => (
                      <div key={idx} className="relative">
                        {m.type === "image" ? (
                          <img
                            src={m.url}
                            alt="media"
                            className="w-32 h-32 object-cover rounded-lg border-2 border-amber-200 shadow cursor-pointer hover:scale-105 transition-transform"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (onImageClick) {
                                onImageClick(m.url, 'Review image');
                              }
                            }}
                          />
                        ) : (
                          <video src={m.url} className="w-32 h-32 object-cover rounded-lg border-2 border-amber-200 shadow" controls />
                        )}
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex items-center gap-4 mt-3 text-sm">
                  <button
                    onClick={() => markHelpful(r._id || r.id)}
                    disabled={voted.includes(r._id || r.id)}
                    className={`px-3 py-1 rounded-full border font-medium shadow-sm transition-all duration-150 ${
                      voted.includes(r._id || r.id)
                        ? "border-emerald-500 text-emerald-700 bg-emerald-50"
                        : "border-gray-300 text-gray-700 hover:border-emerald-400 hover:bg-emerald-50"
                    }`}
                  >
                    Helpful • {r.helpful || 0}
                  </button>
                  {!(user && user._id && r.userId && String(r.userId) === String(user._id)) && (
                    <Button
                      onClick={() => onReport && onReport(r)}
                      variant="contained"
                      color="error"
                      size="small"
                      startIcon={<FlagOutlinedIcon />}
                      sx={{ textTransform: 'none', fontWeight: 600 }}
                    >
                      Report
                    </Button>
                  )}
                  {user && user._id && r.userId && String(r.userId) === String(user._id) && (
                    <Button
                      onClick={() => deleteOwnReview(r._id || r.id)}
                      variant="outlined"
                      color="error"
                      size="small"
                      startIcon={<DeleteOutlinedIcon />}
                      sx={{ textTransform: 'none', fontWeight: 600 }}
                    >
                      Delete
                    </Button>
                  )}
                  {isAdmin && (
                    <div className="flex items-center gap-2">
                      {!r.approved && (
                        <button onClick={() => approveReview(r._id || r.id)} className="px-3 py-1 rounded-md bg-emerald-600 text-white">Approve</button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

const ImageModal = ({ open, onClose, src, alt }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" onClick={onClose}>
      <div className="relative max-w-4xl max-h-full">
        <img src={src} alt={alt} className="max-w-full max-h-full object-contain" />
        <button
          onClick={onClose}
          className="absolute top-2 right-2 bg-black/50 text-white rounded-full w-8 h-8 flex items-center justify-center hover:bg-black/70"
        >
          ✕
        </button>
      </div>
    </div>
  );
};

const ReportModal = ({ open, onClose, onSubmit, subject = 'product', target = null }) => {
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!reason) return;
    onSubmit({ reason, details });
    setReason("");
    setDetails("");
  };

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-lg">
        <div className="px-5 py-4 border-b flex items-center justify-between">
          <h3 className="font-semibold text-lg">Report this {subject}</h3>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700">✕</button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {target && target.type === 'review' && (
            <div className="p-3 bg-gray-50 rounded-md border">
              <div className="text-sm text-gray-600">Reporting review by <span className="font-medium text-gray-800">{target.reviewer || 'Unknown'}</span></div>
              {target.snippet && <div className="mt-2 text-sm text-gray-700">"{target.snippet}"</div>}
            </div>
          )}
          <div>
            <label className="block text-sm font-medium mb-1">Reason</label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full border rounded-md p-2"
              required
              autoFocus
            >
              <option value="">Select a reason</option>
              <option value="Incorrect information">Incorrect information</option>
              <option value="Inappropriate content">Inappropriate content</option>
              <option value="Counterfeit or safety concern">Counterfeit or safety concern</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Details (optional)</label>
            <textarea
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              className="w-full border rounded-md p-2 min-h-[100px]"
              placeholder="Provide more context"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="contained" color="error">Submit Report</Button>
          </div>
        </form>
      </div>
    </div>
  );
};

const ProductDetails = () => {
  const { id } = useParams();
  // product will be loaded from server; avoid showing the DEFAULT_PRODUCT demo
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [selectedImage, setSelectedImage] = useState(0);
  const [qty, setQty] = useState(1);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState(null); // { type: 'product'|'review', id?: string }
  const [imageModal, setImageModal] = useState({ open: false, src: '', alt: '' });
  // use route id for localStorage keys so we don't reference demo product id
  const [reviews] = useLocalStorage(STORAGE_KEYS.reviews(id), []);
  const [wishlist, setWishlist] = useLocalStorage(STORAGE_KEYS.wishlist, []);
  const [copied, setCopied] = useState(false);

  const isWishlisted = wishlist.includes(id);





  // review summary from Reviews component (server-backed)
  const [reviewAverage, setReviewAverage] = useState(0);
  const [reviewCount, setReviewCount] = useState(0);

  // Prefetch reviews summary so the header shows correct values immediately on page load
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const API_BASE = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE || '';
        if (!API_BASE || !id) return;
        const res = await fetch(`${API_BASE}/api/product/${id}/reviews`);
        if (!mounted) return;
        if (!res.ok) return;
        const data = await res.json().catch(() => null);
        const list = data && (data.reviews || data.data || data) ? (data.reviews || data.data || data) : [];
        const count = Array.isArray(list) ? list.length : 0;
        const avg = count ? (list.reduce((s, r) => s + (r.rating || 0), 0) / count) : 0;
        setReviewCount(count);
        setReviewAverage(avg);
        // keep product.rating in sync if product already loaded
        setProduct((p) => (p ? ({ ...p, rating: avg }) : p));
      } catch (e) {
      }
    })();
    return () => { mounted = false; };
  }, [id]);

  const computedPrice = product ? product.price : 0;

  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = Boolean(user && (user.role === 'admin' || user.role === 'Product Manager' || user.isAdmin === true || (Array.isArray(user?.roles) && user.roles.includes('admin'))));
  const { notify } = useNotifications();
  const { addItem } = useCart();
  const { openLogin } = useLoginModal();

  // Admin editing states
  const [detailsEdit, setDetailsEdit] = useState(false);
  const [detailsDraft, setDetailsDraft] = useState("");
  const [shippingEdit, setShippingEdit] = useState(false);
  const [shippingDraft, setShippingDraft] = useState("");

  const addToCart = () => {
    if (!user) {
      notify('Please sign in to add items to cart', 'info');
      openLogin();
      return;
    }
    addItem({ id: product.id, title: product.title, price: computedPrice, qty });
    notify(`Added ${qty} × ${product.title} to cart`, 'success');
  };

  const buyNow = () => {
    if (!user) {
      notify('Please sign in to proceed to checkout', 'info');
      openLogin();
      return;
    }
    addItem({ id: product.id, title: product.title, price: computedPrice, qty });
    notify('Proceeding to checkout', 'info');
    navigate('/checkout');
  };

  const toggleWishlist = async () => {
    try {
      const set = new Set(wishlist || []);
      const adding = !set.has(product.id);
      if (adding) set.add(product.id); else set.delete(product.id);
      const nextIds = Array.from(set);
      setWishlist(nextIds);
      try { window.dispatchEvent(new CustomEvent('wishlist-update', { detail: { items: nextIds } })); } catch (e) {}

      // Sync with server if user is signed in
      const API_BASE = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE || '';
      const token = localStorage.getItem('token');
      if (user && API_BASE) {
        try {
          const raw = localStorage.getItem('wishlist_items') || '[]';
          const itemsArr = Array.isArray(JSON.parse(raw)) ? JSON.parse(raw) : [];
          if (adding) {
            // add to server
            const res = await fetch(`${API_BASE}/api/myList`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
              credentials: 'include',
              body: JSON.stringify({
                productId: product.id,
                productTitle: product.title,
                image: product.images && product.images.length > 0 ? product.images[0].src : '',
                price: product.price,
                description: product.shortDescription
              })
            });
            const body = await res.json().catch(() => null);
            if (res.ok && body && body.data) {
              const saved = body.data;
              // store a merged product object in wishlist_items so UI components that rely on it continue to work
              const productEntry = { ...(product || {}), id: product.id, _mylistId: saved._id };
              try { localStorage.setItem('wishlist_items', JSON.stringify([...itemsArr, productEntry])); } catch (e) {}
              try { window.dispatchEvent(new CustomEvent('wishlist-update', { detail: { items: [...itemsArr, productEntry] } })); } catch (e) {}
            }
          } else {
            // removing: try to delete by stored _mylistId first
            const stored = itemsArr.find(p => (p.id === product.id || p.productId === product.id));
            const mylistId = stored && (stored._mylistId || stored._id) ? (stored._mylistId || stored._id) : null;
            const body = mylistId ? { _id: mylistId } : { id: product.id };
            await fetch(`${API_BASE}/api/myList`, {
              method: 'DELETE',
              headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
              credentials: 'include',
              body: JSON.stringify(body),
            });
            // remove from local wishlist_items as well
            try {
              const remaining = itemsArr.filter(p => !(p.id === product.id || p.productId === product.id));
              localStorage.setItem('wishlist_items', JSON.stringify(remaining));
              try { window.dispatchEvent(new CustomEvent('wishlist-update', { detail: { items: remaining } })); } catch (e) {}
            } catch (e) {}
          }
        } catch (e) {
          console.warn('Failed to sync wishlist with server', e?.message || e);
        }
      }
    } catch (e) {
      // best-effort: just toggle the local id list
      try {
        const set = new Set(wishlist || []);
        if (set.has(product.id)) set.delete(product.id); else set.add(product.id);
        setWishlist(Array.from(set));
        try { window.dispatchEvent(new CustomEvent('wishlist-update', { detail: { items: Array.from(set) } })); } catch (ex) {}
      } catch (ex) {}
    }
  };

  const copyShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {}
  };

  const handleReportSubmit = async (payload, target = null) => {
    // Check if user is trying to report their own review
    if (target && target.type === 'review' && user && user._id && target.userId && String(target.userId) === String(user._id)) {
      notify && notify("Sorry, you can't send a report on your own reviews.", 'error');
      setReportOpen(false);
      setReportTarget(null);
      return;
    }

    try {
      const API_BASE = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE || '';
      const token = localStorage.getItem('token');

      // Send to server first
      if (API_BASE && id) {
        try {
          const res = await fetch(`${API_BASE}/api/product/${id}/reports`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(token ? { Authorization: `Bearer ${token}` } : {})
            },
            credentials: 'include',
            body: JSON.stringify({ ...payload, target: target || { type: 'product' } }),
          });

          if (res.ok) {
            notify && notify("Report submitted. Thank you.", 'success');
            setReportOpen(false);
            setReportTarget(null);
            return;
          }
        } catch (serverError) {
          // Failed to submit report to server
          notify && notify("Failed to submit report. Please try again.", 'error');
        }
      }
    } catch (e) {
      console.error('Failed to save report', e);
      notify && notify("Failed to submit report. Please try again.", 'error');
    }
    setReportOpen(false);
    setReportTarget(null);
  };

  const openReviewReport = (reviewId) => {
    // Accept either a review object or an id; prefer object so we can show reviewer/snippet
    if (reviewId && typeof reviewId === 'object') {
      const r = reviewId;
      setReportTarget({ type: 'review', id: r._id || r.id, reviewer: r.name || '', snippet: (r.comment || '').slice(0, 160), userId: r.userId });
    } else {
      setReportTarget({ type: 'review', id: reviewId });
    }
    setReportOpen(true);
  };

  // Fetch product details by id and keep in sync via socket
  useEffect(() => {
    let mounted = true;
    (async () => {
      // try to read lightweight cached product so returning users see content instantly
      try {
        const cached = localStorage.getItem(STORAGE_KEYS.product(id));
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed && mounted) {
            setProduct(parsed);
            // don't mark fully loaded; we'll still fetch fresh data below
            setLoading(false);
          }
        }
      } catch (e) {
        // ignore cache read errors
      }
      try {
        const API_BASE = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE || '';
        if (!API_BASE || !id) return;
        const res = await fetch(`${API_BASE}/api/product/${id}`);
        if (!mounted) return;
        if (res.status === 404) {
          setNotFound(true);
          setLoading(false);
          return;
        }
        if (!res.ok) {
          setLoading(false);
          return;
        }
        const body = await res.json();
        if (body && body.product) {
          const p = body.product;
          const mapped = {
            id: p._id,
            title: p.name || p.title,
            brand: p.brand || '',
            price: p.price || 0,
            oldPrice: p.oldPrice,
            sku: p.sku,
            stock: p.stock || 0,
            category: p.catName || (p.catId && p.catId.name) || '',
            rating: p.rating || 0,
            // sales may be stored as `sales` or `salesCount` on some records; fall back to 0
            sales: p.sales || p.salesCount || 0,
            images: Array.isArray(p.images) ? p.images.map((src, i) => ({ src, alt: p.name || `Image ${i + 1}` })) : [],
            shortDescription: p.shortDescription || (p.description ? p.description.slice(0, 160) : ''),
            description: p.description || '',
            features: p.features || DEFAULT_PRODUCT.features,
            shipping: p.shipping || '',
            returns: p.returns || '',
            dispatch: p.dispatch || '',
            secureCheckout: p.secureCheckout === undefined ? true : Boolean(p.secureCheckout),
            showShippingBadge: p.showShippingBadge === undefined ? true : Boolean(p.showShippingBadge),
            showReturnsBadge: p.showReturnsBadge === undefined ? true : Boolean(p.showReturnsBadge),
            showDispatchBadge: p.showDispatchBadge === undefined ? true : Boolean(p.showDispatchBadge),
            showSecureCheckoutBadge: p.showSecureCheckoutBadge === undefined ? true : Boolean(p.showSecureCheckoutBadge),
          };
          setProduct(mapped);
          // save a lightweight cache for instant on next visit
          try { localStorage.setItem(STORAGE_KEYS.product(id), JSON.stringify(mapped)); } catch (e) {}
          // reset selected image index if out of range
          setSelectedImage((si) => (mapped.images && mapped.images.length > si ? si : 0));
        }
      } catch (e) {
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, [id]);

  // keep local drafts in sync when product changes
  useEffect(() => {
    if (!product) return;
    setDetailsDraft(product.description || "");
    try {
      // prefer server-provided shipping when available; fallback to localStorage for legacy data
      if (product.shipping && product.shipping.length > 0) {
        setShippingDraft(product.shipping);
      } else {
        const key = STORAGE_KEYS.shipping(product.id || id);
        const stored = localStorage.getItem(key);
        if (stored) setShippingDraft(stored);
        else setShippingDraft("");
      }
    } catch (e) {
      setShippingDraft("");
    }
  }, [product, id]);

  const saveDetails = async () => {
    try {
      const API_BASE = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE || '';
      if (!API_BASE || !id) return;
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE}/api/product/updateProduct/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ description: detailsDraft }),
      });
      if (!res.ok) {
        notify && notify('Failed to save details', 'error');
        return;
      }
      const body = await res.json();
      if (body && body.product) {
        setProduct((p) => (p ? ({ ...p, description: detailsDraft }) : p));
        try { const newP = (product ? ({ ...product, description: detailsDraft }) : null); if (newP) localStorage.setItem(STORAGE_KEYS.product(id), JSON.stringify(newP)); } catch (e) {}
      }
      setDetailsEdit(false);
      notify && notify('Product details updated', 'success');
    } catch (e) {
      notify && notify('Failed to save details', 'error');
    }
  };

  const saveShipping = () => {
    (async () => {
      try {
        const API_BASE = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE || '';
        if (!API_BASE || !id) {
          // fallback to localStorage if API not configured
          try { localStorage.setItem(STORAGE_KEYS.shipping(id), shippingDraft || ''); } catch {}
          setShippingEdit(false);
          notify && notify('Shipping info saved locally', 'success');
          return;
        }
        const token = localStorage.getItem('token');
        const res = await fetch(`${API_BASE}/api/product/updateProduct/${id}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          credentials: 'include',
          body: JSON.stringify({ shipping: shippingDraft }),
        });
        if (!res.ok) {
          // if server fails, persist locally as fallback
          try { localStorage.setItem(STORAGE_KEYS.shipping(id), shippingDraft || ''); } catch {}
          notify && notify('Failed to save shipping to server; saved locally', 'warning');
          setShippingEdit(false);
          return;
        }
        const body = await res.json().catch(() => null);
        // update local product state
        setProduct((p) => {
          const next = p ? ({ ...p, shipping: shippingDraft }) : p;
          try { if (next) localStorage.setItem(STORAGE_KEYS.product(id), JSON.stringify(next)); } catch (e) {}
          return next;
        });
        setShippingEdit(false);
        notify && notify('Shipping info saved', 'success');
      } catch (e) {
        try { localStorage.setItem(STORAGE_KEYS.shipping(id), shippingDraft || ''); } catch {}
        setShippingEdit(false);
        notify && notify('Failed to save shipping info; saved locally', 'error');
      }
    })();
  };

  // realtime: subscribe to 'products:changed' and refresh this detail when the product changes
  useEffect(() => {
    const API_BASE = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE || '';
    if (!API_BASE || !id) return;
    const socket = ioClient(API_BASE);
    const handler = async (payload) => {
      try {
        const changed = payload && payload.product;
        if (!changed) return;
        const changedId = String(changed._id || changed.id || '');
        if (!changedId || changedId !== String(id)) return;
        // if product was made inactive or deleted, show not found / redirect
        if (changed.status === 'inactive' || changed.isDeleted === true) {
          setNotFound(true);
          return;
        }
        // otherwise update local state from payload
        const mapped = {
          id: changed._id,
          title: changed.name || changed.title,
          brand: changed.brand || '',
          price: changed.price || 0,
          oldPrice: changed.oldPrice,
          sku: changed.sku,
          stock: changed.stock || 0,
          category: changed.catName || (changed.catId && changed.catId.name) || '',
          rating: changed.rating || 0,
          // sales may be stored as `sales` or `salesCount` on some records; fall back to 0
          sales: changed.sales || changed.salesCount || 0,
          images: Array.isArray(changed.images) ? changed.images.map((src, i) => ({ src, alt: changed.name || `Image ${i + 1}` })) : [],
          shortDescription: changed.shortDescription || (changed.description ? changed.description.slice(0, 160) : ''),
          description: changed.description || '',
          features: changed.features || DEFAULT_PRODUCT.features,
          shipping: changed.shipping || '',
          returns: changed.returns || '',
          dispatch: changed.dispatch || '',
          secureCheckout: changed.secureCheckout === undefined ? true : Boolean(changed.secureCheckout),
          showShippingBadge: changed.showShippingBadge === undefined ? true : Boolean(changed.showShippingBadge),
          showReturnsBadge: changed.showReturnsBadge === undefined ? true : Boolean(changed.showReturnsBadge),
          showDispatchBadge: changed.showDispatchBadge === undefined ? true : Boolean(changed.showDispatchBadge),
          showSecureCheckoutBadge: changed.showSecureCheckoutBadge === undefined ? true : Boolean(changed.showSecureCheckoutBadge),
        };
        setProduct(mapped);
        try { localStorage.setItem(STORAGE_KEYS.product(id), JSON.stringify(mapped)); } catch (e) {}
      } catch (e) {
      }
    };
    socket.on('products:changed', handler);
    return () => { try { socket.off('products:changed', handler); socket.close(); } catch (e) {} };
  }, [id]);

  const [activeTab, setActiveTab] = useState("details");

  const eta = useMemo(() => {
    const now = new Date();
    const est = new Date(now.getTime() + 4 * 24 * 60 * 60 * 1000);
    return est.toLocaleDateString();
  }, []);

  // while loading and no cached product, show a richer skeleton UI
  if (loading && !product) {
    return (
      <div className="py-5">
        <div className="container grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div>
            <Skeleton variant="rectangular" width="100%" height={420} sx={{ borderRadius: 2 }} />
            <div className="grid grid-cols-4 gap-3 mt-3">
              <Skeleton variant="rectangular" width="100%" height={80} />
              <Skeleton variant="rectangular" width="100%" height={80} />
              <Skeleton variant="rectangular" width="100%" height={80} />
              <Skeleton variant="rectangular" width="100%" height={80} />
            </div>
          </div>
          <div className="space-y-4">
            <Skeleton variant="text" width="60%" height={40} />
            <Skeleton variant="text" width="40%" />
            <Skeleton variant="rectangular" width="40%" height={36} />
            <Skeleton variant="text" width="80%" />
            <Skeleton variant="rectangular" width="100%" height={120} />
            <div className="grid grid-cols-2 gap-4">
              <Skeleton variant="text" width="100%" />
              <Skeleton variant="text" width="100%" />
            </div>
            <Skeleton variant="text" width="50%" />
          </div>
        </div>
      </div>
    );
  }

  // if not found or product is null after loading, show not found message
  if (notFound || (!loading && !product)) {
    return (
      <div className="py-20 text-center">
        <div className="container">
          <Typography variant="h4" sx={{ mb: 2 }}>Product Not Found</Typography>
          <Typography variant="body1" sx={{ mb: 4 }}>The product you're looking for doesn't exist or has been removed.</Typography>
          <Button variant="contained" onClick={() => navigate('/productListing')}>
            Browse Products
          </Button>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="py-5">
        <div className="container">
          <Breadcrumbs aria-label="breadcrumb">
            <Link underline="hover" color="inherit" href="/">
              Home
            </Link>
            <Link underline="hover" color="inherit" href="/productListing">
              Shop
            </Link>
            <Typography sx={{ color: "text.primary" }}>{product?.title || 'Product'}</Typography>
          </Breadcrumbs>
        </div>
      </div>

      <section className="py-5">
        <div className="container grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Images */}
          <div>
            <ImageGallery images={product?.images || []} selectedIndex={selectedImage} onSelect={setSelectedImage} />
          </div>

          {/* Details */}
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h1 className="text-2xl font-semibold leading-snug">{product?.title || 'Loading...'}</h1>
                {product?.brand && <div className="mt-1 text-sm text-gray-600">{product.brand}</div>}
              </div>
              <div className="flex items-center gap-1">
                <Tooltip title={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}>
                  <IconButton onClick={toggleWishlist}>
                    {isWishlisted ? <FavoriteIcon color="error" /> : <FavoriteBorderOutlinedIcon />}
                  </IconButton>
                </Tooltip>
                <Tooltip title={copied ? "Copied!" : "Share"}>
                  <IconButton onClick={copyShare}>
                    <ShareOutlinedIcon />
                  </IconButton>
                </Tooltip>
                <Tooltip title="Report">
                  <IconButton onClick={() => setReportOpen(true)}>
                    <FlagOutlinedIcon />
                  </IconButton>
                </Tooltip>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Rating readOnly value={reviewAverage} precision={0.1} />
              <span className="text-sm text-gray-600">
                {reviewAverage.toFixed(1)}{reviewCount > 0 ? ` • ${reviewCount} review${reviewCount !== 1 ? 's' : ''}` : ''}
              </span>
            </div>

            {/* Sold label with effects */}
            <div className="flex items-center gap-2">
              <Tooltip title={`${product?.sales || 0} units sold`} arrow>
                <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium transition-all duration-300 ${
                  (product?.sales || 0) > 1000 ? 'bg-red-500 text-white animate-pulse' :
                  (product?.sales || 0) > 500 ? 'bg-orange-500 text-white' :
                  (product?.sales || 0) > 100 ? 'bg-yellow-500 text-black' :
                  'bg-gray-500 text-white'
                }`}>
                  ({formatSold(product?.sales || 0)} Sold)
                  {(product?.sales || 0) > 1000 && (
                    <span className="ml-1 animate-bounce">🔥</span>
                  )}
                </span>
              </Tooltip>
            </div>

            <div className="flex items-center gap-3">
        <div className="text-2xl font-bold">{numberFormat(computedPrice)}</div>
              {product?.oldPrice && (
          <div className="text-gray-500 line-through">{numberFormat(product.oldPrice)}</div>
              )}
              {/* Stock Display */}
              <div className="flex items-center gap-3">
                {typeof product.stock === 'number' ? (
                  <div className="flex flex-col">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-block w-3 h-3 rounded-full ${
                          product.stock > 10 ? 'bg-emerald-500' : product.stock > 5 ? 'bg-amber-500' : 'bg-red-500'
                        }`}
                      ></span>
                      <span className={`text-sm font-medium ${
                        product.stock > 10 ? 'text-emerald-700' : product.stock > 5 ? 'text-amber-700' : 'text-red-700'
                      }`}>
                        {product.stock} available
                      </span>
                    </div>
                    {/* Stock level bar */}
                    <div className="w-full bg-gray-200 rounded-full h-1.5 mt-1">
                      <div
                        className={`h-1.5 rounded-full transition-all duration-300 ${
                          product.stock > 10 ? 'bg-emerald-500' : product.stock > 5 ? 'bg-amber-500' : 'bg-red-500'
                        }`}
                        style={{ width: `${Math.min((product.stock / 50) * 100, 100)}%` }}
                      ></div>
                    </div>
                  </div>
                ) : (
                  <Chip
                    color={product.stock > 0 ? "success" : "error"}
                    label={product.stock > 0 ? "In Stock" : "Out of Stock"}
                    size="small"
                  />
                )}
              </div>
            </div>

            {/* Dynamic summary badges (shipping, returns, dispatch, secure checkout) */}
            <div className="flex flex-wrap gap-2 mb-3">
              {product.showShippingBadge && product.shipping && (
                <Chip icon={<LocalShippingOutlinedIcon />} label={product.shipping} size="small" color="info" />
              )}
              {product.showReturnsBadge && product.returns && (
                <Chip icon={<CheckCircleOutlineIcon />} label={product.returns} size="small" />
              )}
              {product.showDispatchBadge && product.dispatch && (
                <Chip icon={<AccessTimeIcon />} label={product.dispatch} size="small" />
              )}
              {product.showSecureCheckoutBadge && product.secureCheckout && (
                <Chip icon={<SecurityIcon />} label={"Secure checkout"} size="small" color="success" />
              )}
            </div>

            <p className="text-gray-700">{product.shortDescription}</p>

              <div className="flex items-center gap-4">
              <QuantitySelector value={qty} onChange={setQty} max={Math.min(99, Number(product?.stock || 99))} />
              <Button
                onClick={addToCart}
                variant="contained"
                size="large"
                disabled={product.stock === 0}
                sx={{
                  background: "linear-gradient(90deg, #f59e0b, #d97706)",
                  boxShadow: "0 6px 14px rgba(217,119,6,0.25)",
                  ":hover": {
                    background: "linear-gradient(90deg, #fbbf24, #f59e0b)",
                  },
                }}
              >
                Add to Cart
              </Button>
              <Button
                onClick={buyNow}
                variant="outlined"
                size="large"
                disabled={product.stock === 0}
                sx={{
                  borderColor: "#f59e0b",
                  color: "#a16207",
                  ":hover": { borderColor: "#d97706", background: "rgba(245,158,11,0.06)" },
                }}
              >
                Buy Now
              </Button>
            </div>

            

            <div className="text-sm text-gray-600 pt-2">
              <div>
                SKU: <span className="font-medium text-gray-800">{product.sku}</span>
              </div>
              <div>
                Category: <span className="font-medium text-gray-800">{product.category}</span>
              </div>
            </div>
          </div>
        </div>
      </section>



      {/* Tabs */}
      <section className="container py-6">
        <div className="border-b mb-4 flex gap-6">
          {[
            { id: "details", label: "Details" },
            { id: "reviews", label: "Reviews" },
            { id: "shipping", label: "Shipping & Returns" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-2 py-2 border-b-2 -mb-[1px] ${
                activeTab === tab.id
                  ? "border-amber-600 text-amber-700"
                  : "border-transparent text-gray-600 hover:text-gray-800"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === "details" && (
          <div className="prose max-w-none">
            {isAdmin && !detailsEdit && (
              <div className="flex justify-end mb-2">
                <button onClick={() => setDetailsEdit(true)} className="px-3 py-1 rounded-md bg-amber-500 text-white">Edit Details</button>
              </div>
            )}
            {detailsEdit ? (
              <div className="space-y-3">
                <textarea value={detailsDraft} onChange={(e) => setDetailsDraft(e.target.value)} className="w-full min-h-[160px] p-3 border rounded-md" />
                <div className="flex gap-2 justify-end">
                  <button onClick={() => setDetailsEdit(false)} className="px-3 py-1 rounded-md border">Cancel</button>
                  <button onClick={saveDetails} className="px-3 py-1 rounded-md bg-amber-600 text-white">Save</button>
                </div>
              </div>
            ) : (
              <>
                <p className="text-gray-700">{product.description || DEFAULT_PRODUCT.description}</p>
                <ul className="list-disc pl-5 text-gray-700 mt-2">
                  {(product.features || DEFAULT_PRODUCT.features).map((f, i) => (
                    <li key={i}>{f}</li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}

        {activeTab === "reviews" && (
          <Reviews
              productId={id}
              isAdmin={isAdmin}
              onSummaryChange={({ count, average }) => {
                setReviewCount(count || 0);
                setReviewAverage(average || 0);
                // also update local product rating for consistency
                setProduct((p) => (p ? ({ ...p, rating: average || 0 }) : p));
              }}
              onReport={openReviewReport}
              onImageClick={(src, alt) => setImageModal({ open: true, src, alt })}
            />
        )}

        {activeTab === "shipping" && (
          <div className="text-gray-700 space-y-2">
            {isAdmin && !shippingEdit && (
              <div className="flex justify-end mb-2">
                <button onClick={() => setShippingEdit(true)} className="px-3 py-1 rounded-md bg-amber-500 text-white">Edit Shipping</button>
              </div>
            )}

            {shippingEdit ? (
              <div>
                <textarea value={shippingDraft} onChange={(e) => setShippingDraft(e.target.value)} className="w-full min-h-[140px] p-3 border rounded-md" />
                <div className="flex gap-2 justify-end mt-2">
                  <button onClick={() => setShippingEdit(false)} className="px-3 py-1 rounded-md border">Cancel</button>
                  <button onClick={saveShipping} className="px-3 py-1 rounded-md bg-amber-600 text-white">Save</button>
                </div>
              </div>
            ) : (
              <>
                <p>
                  {shippingDraft && shippingDraft.length > 0 ? (
                    shippingDraft
                  ) : (
                    <>Standard shipping takes 3-5 business days. Expedited options are available at checkout. Orders over ₱35 ship free.</>
                  )}
                </p>
              </>
            )}
          </div>
        )}
      </section>

      {/* Recommended products for this product (placed at the bottom of the page) */}
      <section className="py-8 bg-white">
        <div className="container">
          <RecommendedProducts productId={id} limit={8} />
        </div>
      </section>

      <ImageModal
        open={imageModal.open}
        onClose={() => setImageModal({ open: false, src: '', alt: '' })}
        src={imageModal.src}
        alt={imageModal.alt}
      />
      <ReportModal
        open={reportOpen}
        onClose={() => { setReportOpen(false); setReportTarget(null); }}
        onSubmit={(payload) => handleReportSubmit(payload, reportTarget)}
        subject={reportTarget && reportTarget.type === 'review' ? 'review' : 'product'}
        target={reportTarget}
      />
    </>
  );
};

export default ProductDetails;
