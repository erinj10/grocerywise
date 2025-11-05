import React, { useEffect, useMemo, useState, useRef } from 'react';
import EditIcon from '@mui/icons-material/Edit';
import PhotoCamera from '@mui/icons-material/PhotoCamera';
import DeleteIcon from '@mui/icons-material/Delete';
import AddLocationIcon from '@mui/icons-material/AddLocation';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import PersonIcon from '@mui/icons-material/Person';
import EmailOutlinedIcon from '@mui/icons-material/EmailOutlined';
import PhoneIcon from '@mui/icons-material/Phone';
import CakeIcon from '@mui/icons-material/Cake';
import WcIcon from '@mui/icons-material/Wc';
import ShoppingCartIcon from '@mui/icons-material/ShoppingCart';
// Material UI components
import {
    Box,
    Typography,
    Button,
    Tabs,
    Tab,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    TextField,
    Autocomplete,
    FormControlLabel,
    Checkbox,
    IconButton,
    MenuItem,
    List,
    ListItem,
    Grid,
    Divider,
    Paper,
    Avatar,
    Chip,
    Switch
} from '@mui/material';
import { useAuth } from '../../context/AuthContext.jsx';
import Dashboard from '../Dashboard';
import MyPurchase from '../MyPurchase';
import { useNotifications } from '../../context/NotificationsContext.jsx';
import { useNavigate, useLocation } from 'react-router-dom';
import { useLoginModal } from '../../context/LoginModalContext.jsx';
import baseLocations from '../../data/locations.json';
import Fade from '@mui/material/Fade';
import PRODUCT_CATALOG from '../../data/productCatalog.js';
import { useCart } from '../../context/CartContext.jsx';

// small keyframes for avatar pulse and check pop
const styleEl = (`
@keyframes pulse { 0% { transform: scale(1); } 50% { transform: scale(1.08); } 100% { transform: scale(1); } }
@keyframes pop { 0% { transform: scale(0.2); opacity: 0.0 } 60% { transform: scale(1.08); opacity: 1 } 100% { transform: scale(1); opacity: 1 } }
`);

const ADDR_KEY = 'app.addresses';

const EmptyState = ({ title, subtitle, onAction, actionLabel }) => (
    <Box sx={{ textAlign: 'center', py: 8 }}>
        <Typography variant="h6" sx={{ mb: 1 }}>{title}</Typography>
        {subtitle && <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2 }}>{subtitle}</Typography>}
        {onAction && <Button variant="contained" onClick={onAction}>{actionLabel || 'Open'}</Button>}
    </Box>
);

const AddressForm = ({ data = {}, onChange = () => {}, disableDefault = false }) => {
    // data: { name, phone, address, postal, region, province, city, barangay, isDefault, id }
    const d = data || {};
    const provincesForRegion = (r) => baseLocations.find((x) => x.region === r)?.provinces || [];
    const citiesForProvince = (r, p) => provincesForRegion(r).find((x) => x.province === p)?.cities || [];
    const barangaysForCity = (r, p, c) => citiesForProvince(r, p).find((x) => x.city === c)?.barangays || [];

    return (
        <Box component="form" sx={{ display: 'grid', gap: 2 }}>
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
                <TextField label="Label / Name" size="small" value={d.name || ''} onChange={(e) => onChange({ ...d, name: e.target.value })} />
                <TextField label="Phone" size="small" value={d.phone || ''} onChange={(e) => onChange({ ...d, phone: e.target.value })} />
            </Box>


            <TextField select label="Region" size="small" value={d.region || (baseLocations?.[0]?.region || '')} onChange={(e) => onChange({ ...d, region: e.target.value, province: '', city: '', barangay: '' })} SelectProps={{ native: true }}>
                {baseLocations.map((r) => (<option key={r.region} value={r.region}>{r.region}</option>))}
            </TextField>

            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
                <Autocomplete
                    options={provincesForRegion(d.region).map((p) => p.province)}
                    value={d.province || null}
                    onChange={(e, val) => onChange({ ...d, province: val || '', city: '', barangay: '' })}
                    renderInput={(params) => <TextField {...params} label="Province" size="small" />}
                />
                <Autocomplete
                    options={citiesForProvince(d.region, d.province).map((c) => c.city)}
                    value={d.city || null}
                    onChange={(e, val) => onChange({ ...d, city: val || '', barangay: '' })}
                    renderInput={(params) => <TextField {...params} label="City" size="small" />}
                    disabled={!d.province}
                />
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
                <Autocomplete
                    options={barangaysForCity(d.region, d.province, d.city)}
                    value={d.barangay || null}
                    onChange={(e, val) => onChange({ ...d, barangay: val || '' })}
                    renderInput={(params) => <TextField {...params} label="Barangay" size="small" />}
                    disabled={!d.city}
                />
                <TextField label="Postal code" size="small" value={d.postal || ''} onChange={(e) => onChange({ ...d, postal: e.target.value })} />
            </Box>

            <TextField label="Address (street, building)" size="small" value={d.address || ''} onChange={(e) => onChange({ ...d, address: e.target.value })} />
            <FormControlLabel
                control={<Checkbox checked={!!d.isDefault} onChange={(e) => onChange({ ...d, isDefault: e.target.checked })} />}
                label="Set as default address"
            />
            {/* If disableDefault is true it means there is already a default address saved.
                We still allow toggling the checkbox while adding, but show a visual warning
                when the user checks it to indicate that saving will replace the current default. */}
            {disableDefault && !!d.isDefault && (
                <Typography variant="caption" sx={{ color: 'warning.main' }}>
                    Checking this will replace your current default address.
                </Typography>
            )}
        </Box>
    );
};

// small wishlist panel used inside MyAccount
const WishlistPanel = ({ addItem, notify }) => {
    const [items, setItems] = useState(() => []);
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate();
    const [quickViewOpen, setQuickViewOpen] = useState(false);
    const [quickViewEntry, setQuickViewEntry] = useState(null);

        // Deduplicate wishlist entries. Prefer server-supplied fields and prefer entries that include a server `_id`.
        const dedupeItems = (list) => {
            if (!Array.isArray(list)) return [];
            const map = new Map();
            for (const entry of list) {
                if (!entry) continue;
                // derive a stable key: prefer productId, then id, then _id, then JSON fallback
                const key = (typeof entry === 'object') ? (entry.productId || entry.id || entry._id || (entry.product && (entry.product._id || entry.product.id)) || JSON.stringify(entry)) : String(entry);
                if (!map.has(key)) {
                    map.set(key, entry);
                } else {
                    // if existing entry lacks a server _id but this one has it, replace
                    try {
                        const existing = map.get(key);
                        const existingHasId = existing && (existing._id || existing._mylistId);
                        const entryHasId = entry && (entry._id || entry._mylistId);
                        if (!existingHasId && entryHasId) map.set(key, entry);
                    } catch (e) { /* ignore */ }
                }
            }
            return Array.from(map.values());
        };

    // Helper to find product from catalog
    const findProduct = (entry) => {
        const id = typeof entry === 'object' ? (entry.productId || entry._id || entry.id || entry) : entry;
        return PRODUCT_CATALOG.find(p => p._id === id || p.id === id);
    };

    // Load wishlist from server on mount if user is authenticated
    useEffect(() => {
        const loadWishlist = async () => {
            // Try to get user from localStorage first
            let currentUser = null;
            try {
                const userData = localStorage.getItem('app.user');
                if (userData) {
                    currentUser = JSON.parse(userData);
                }
            } catch (e) {
                currentUser = null;
            }

            if (!currentUser) {
                // Fallback to localStorage for guest users
                try {
                    const localItems = JSON.parse(localStorage.getItem('wishlist_items') || '[]');
                    setItems(dedupeItems(localItems));
                } catch (e) {
                    setItems([]);
                }
                setLoading(false);
                return;
            }

            try {
                const base = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
                const res = await fetch(`${base}/api/myList`, {
                    credentials: 'include',
                    headers: { 'Content-Type': 'application/json' }
                });

                if (res.ok) {
                    const data = await res.json();
                    setItems(dedupeItems(data.data || []));
                } else {
                    // Fallback to localStorage if server fails
                    try {
                        const localItems = JSON.parse(localStorage.getItem('wishlist_items') || '[]');
                        setItems(dedupeItems(localItems));
                    } catch (e) {
                        setItems([]);
                    }
                }
            } catch (error) {
                console.error('Failed to load wishlist:', error);
                // Fallback to localStorage
                try {
                    const localItems = JSON.parse(localStorage.getItem('wishlist_items') || '[]');
                    setItems(localItems);
                } catch (e) {
                    setItems([]);
                }
            } finally {
                setLoading(false);
            }
        };

        loadWishlist();
    }, []);

    // Save to server when items change (if authenticated)
    const saveToServer = async (newItems) => {
        // Check user from localStorage
        let currentUser = null;
        try {
            const userData = localStorage.getItem('app.user');
            if (userData) {
                currentUser = JSON.parse(userData);
            }
        } catch (e) {
            currentUser = null;
        }

        if (!currentUser) return;

        try {
            const base = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
            // Deduplicate both previous and new lists to avoid duplicate server calls
            const prevDedup = dedupeItems(items || []);
            const newDedup = dedupeItems(newItems || []);

            // Remove previous items (that are not present in new list)
            for (const item of prevDedup) {
                try {
                    // If the item still exists in newDedup, skip deleting it
                    const key = item && (item.productId || item._id || item.id || (item.product && (item.product._id || item.product.id)) || item);
                    const stillPresent = newDedup.some(n => (n && (n.productId || n._id || n.id) || n) === key || ((typeof n === 'object' && typeof item === 'object') && (n.productId === item.productId || n._id === item._id)));
                    if (stillPresent) continue;
                    await fetch(`${base}/api/myList/delete`, {
                        method: 'DELETE',
                        credentials: 'include',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ _id: item._id || item, id: item.productId || item })
                    });
                } catch (e) {
                    // Ignore individual delete errors
                }
            }

            // Add new items that are not present on server (i.e., don't have _id)
            for (const item of newDedup) {
                try {
                    if (item && (item._id || item._mylistId)) continue; // already persisted
                    await fetch(`${base}/api/myList/add`, {
                        method: 'POST',
                        credentials: 'include',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            productId: item.productId || item.id || item,
                            productTitle: item.productTitle || item.name || 'Product',
                            image: item.image || '',
                            price: item.price || 0,
                            description: item.description || ''
                        })
                    });
                } catch (e) {
                    // Ignore individual add errors
                }
            }
        } catch (error) {
            console.error('Failed to sync wishlist to server:', error);
        }
    };

    useEffect(() => {
        if (!loading) {
            const deduped = dedupeItems(items || []);
            // Save to localStorage as fallback
            try { localStorage.setItem('wishlist_items', JSON.stringify(deduped)); } catch (e) {}

            // Save to server if user is authenticated
            saveToServer(deduped);

            // Dispatch update event
            try { window.dispatchEvent(new CustomEvent('wishlist-update', { detail: { items: deduped } })); } catch (e) {}
            // ensure local state matches deduped array (in case duplicates were removed)
            if (deduped.length !== items.length) setItems(deduped);
        }
    }, [items, loading]);

    const remove = (id) => setItems((s) => (s || []).filter((i) => {
        const key = (typeof i === 'object') ? (i._id || i.id || i.productId || (i.product && (i.product._id || i.product.id)) || JSON.stringify(i)) : String(i);
        return key !== String(id);
    }));

    const formatCurrency = (v) => {
        try { return new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(Number(v)); } catch (e) { return String(v); }
    };

    return (
        <Box sx={{
            background: 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 50%, #e2e8f0 100%)',
            minHeight: '100vh',
            p: 3,
            borderRadius: 2
        }}>
            {/* Header Section with Stats */}
            <Box sx={{
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                borderRadius: 4,
                p: 4,
                mb: 4,
                color: 'white',
                position: 'relative',
                overflow: 'hidden',
                '&::before': {
                    content: '""',
                    position: 'absolute',
                    top: '-50%',
                    left: '-50%',
                    width: '200%',
                    height: '200%',
                    background: 'radial-gradient(circle, rgba(255,255,255,0.1) 0%, transparent 70%)',
                    animation: 'rotate 20s linear infinite'
                }
            }}>
                <Box sx={{ position: 'relative', zIndex: 1 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                        <Typography variant="h4" sx={{ fontWeight: 800, mr: 2 }}>
                            My Wishlist
                        </Typography>
                        <Box sx={{
                            background: 'rgba(255,255,255,0.2)',
                            borderRadius: 3,
                            px: 2,
                            py: 1,
                            fontSize: '1.1rem',
                            fontWeight: 600
                        }}>
                            {items.length} item{items.length !== 1 ? 's' : ''}
                        </Box>
                    </Box>
                    <Typography variant="body1" sx={{ opacity: 0.9, mb: 3 }}>
                        Keep track of items you love and never miss out on great deals!
                    </Typography>

                    <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                            <Button
                                variant="contained"
                                startIcon={<ShoppingCartIcon />}
                                onClick={() => {
                                    const itemsToAdd = items.map(entry => {
                                        const p = findProduct(entry);
                                        if (p) {
                                            return {
                                                id: p._id || p.id,
                                                productId: p._id || p.id,
                                                title: p.name || p.title || '',
                                                price: p.price || 0,
                                                qty: 1,
                                                image: (Array.isArray(p.images) && p.images[0]) || p.image || p.thumbnail || null,
                                            };
                                        }
                                        // fallback to server-provided wishlist entry fields
                                        try {
                                            const pid = (typeof entry === 'object') ? (entry.productId || entry.id || entry._id || (entry.product && (entry.product._id || entry.product.id))) : entry;
                                            const title = entry && (entry.productTitle || entry.title || entry.name) || '';
                                            const price = entry && (typeof entry.price !== 'undefined' ? entry.price : (entry.unitPrice || 0));
                                            const image = entry && (entry.image || (entry.product && (entry.product.images && entry.product.images[0])) ) || null;
                                            if (!pid) return null;
                                            return {
                                                id: pid,
                                                productId: pid,
                                                title,
                                                price: price || 0,
                                                qty: 1,
                                                image,
                                            };
                                        } catch (e) {
                                            return null;
                                        }
                                    }).filter(Boolean);
                                    itemsToAdd.forEach(item => addItem(item));
                                    notify && notify(`Added ${itemsToAdd.length} items to cart`, 'success');
                                }}
                                sx={{
                                    background: 'rgba(255,255,255,0.2)',
                                    border: '2px solid rgba(255,255,255,0.3)',
                                    borderRadius: 3,
                                    px: 3,
                                    py: 1.5,
                                    fontWeight: 600,
                                    transition: 'all 0.3s ease',
                                    '&:hover': {
                                        background: 'rgba(255,255,255,0.3)',
                                        transform: 'translateY(-2px)',
                                        boxShadow: '0 8px 25px rgba(0,0,0,0.2)'
                                    }
                                }}
                            >
                                Add All to Cart
                            </Button>
                        <Button
                            variant="outlined"
                            color="error"
                            onClick={() => {
                                const count = items.length;
                                setItems(() => {
                                    try { window.dispatchEvent(new CustomEvent('wishlist-update', { detail: { items: [] } })); } catch (e) {}
                                    try { localStorage.setItem('wishlist_items', JSON.stringify([])); } catch (e) {}
                                    return [];
                                });
                                notify && notify(`Removed ${count} items from wishlist`, 'info');
                            }}
                            startIcon={<DeleteIcon />}
                            sx={{
                                borderColor: 'rgba(255,255,255,0.5)',
                                color: 'white',
                                borderRadius: 3,
                                px: 3,
                                py: 1.5,
                                fontWeight: 600,
                                transition: 'all 0.3s ease',
                                '&:hover': {
                                    background: 'rgba(255,255,255,0.1)',
                                    borderColor: 'white',
                                    transform: 'translateY(-2px)'
                                }
                            }}
                        >
                            Clear Wishlist
                        </Button>
                    </Box>
                </Box>
            </Box>

            {/* Wishlist Grid */}
            <Box sx={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
                gap: 3,
                '@media (max-width: 600px)': {
                    gridTemplateColumns: '1fr'
                }
            }}>
                {items.map((entry, index) => {
                    const p = findProduct(entry);
                    const entryId = typeof entry === 'object' ? (entry._id || entry.id || entry.product?._id || entry.product?.id || entry) : entry;

                    // derive display values: prefer resolved product (p), otherwise fall back to server-returned fields
                    const displayTitle = p ? (p.title || p.name || (p.product && p.product.name)) : (entry && (entry.productTitle || entry.title || entry.name || (entry.product && entry.product.name)));
                    const displayImage = (() => {
                        if (p) {
                            if (Array.isArray(p.images) && p.images.length > 0) return p.images[0];
                            return (p.image && (p.image.src || p.image)) || (p.thumbnail && (p.thumbnail.src || p.thumbnail)) || '';
                        }
                        // server-provided image field (myList entry) may be stored as `image` or nested product.image
                        if (entry && entry.image) return entry.image;
                        if (entry && entry.product && entry.product.images && entry.product.images.length) return entry.product.images[0];
                        return '';
                    })();
                    const displayPrice = (p && typeof p.price !== 'undefined') ? p.price : (entry && (typeof entry.price !== 'undefined' ? entry.price : null));

                    return (
                        <Box
                            key={typeof entry === 'object' ? (entry._id || entry.id || JSON.stringify(entry)) : entry}
                            sx={{
                                background: 'white',
                                borderRadius: 3,
                                overflow: 'hidden',
                                boxShadow: '0 4px 20px rgba(0,0,0,0.08)',
                                transition: 'all 0.3s ease',
                                cursor: 'pointer',
                                animation: `slideIn 0.5s ease-out ${index * 0.1}s both`,
                                '@keyframes slideIn': {
                                    '0%': { opacity: 0, transform: 'translateY(30px)' },
                                    '100%': { opacity: 1, transform: 'translateY(0)' }
                                },
                                '&:hover': {
                                    transform: 'translateY(-8px)',
                                    boxShadow: '0 12px 40px rgba(0,0,0,0.15)',
                                    '& .wishlist-overlay': {
                                        opacity: 1
                                    }
                                }
                            }}
                        >
                            {/* Product Image */}
                            <Box sx={{
                                position: 'relative',
                                height: 200,
                                overflow: 'hidden',
                                background: '#f8fafc'
                            }}>
                                {displayImage ? (
                                    <img
                                        src={displayImage}
                                        alt={displayTitle || ''}
                                        role="button"
                                        onClick={(e) => { e.stopPropagation(); setQuickViewEntry(entry); setQuickViewOpen(true); }}
                                        style={{
                                            width: '100%',
                                            height: '100%',
                                            objectFit: 'cover',
                                            transition: 'transform 0.3s ease',
                                            cursor: 'pointer'
                                        }}
                                        onMouseEnter={(e) => e.target.style.transform = 'scale(1.05)'}
                                        onMouseLeave={(e) => e.target.style.transform = 'scale(1)'}
                                    />
                                ) : (
                                    <Box sx={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        height: '100%',
                                        color: '#9ca3af',
                                        fontSize: '2rem'
                                    }}>
                                        📦
                                    </Box>
                                )}

                                {/* Hover Overlay */}
                                <Box
                                    className="wishlist-overlay"
                                    sx={{
                                        position: 'absolute',
                                        top: 0,
                                        left: 0,
                                        right: 0,
                                        bottom: 0,
                                        background: 'linear-gradient(135deg, rgba(102, 126, 234, 0.9) 0%, rgba(118, 75, 162, 0.9) 100%)',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        opacity: 0,
                                        transition: 'opacity 0.3s ease',
                                        cursor: 'pointer'
                                    }}
                                    onClick={(e) => { e.stopPropagation(); setQuickViewEntry(entry); setQuickViewOpen(true); }}
                                    role="button"
                                >
                                    <Typography sx={{ color: 'white', fontWeight: 600, fontSize: '1.1rem' }}>
                                        Quick View
                                    </Typography>
                                </Box>

                                {/* Remove Button */}
                                <IconButton
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        remove(entryId);
                                        notify && notify('Removed from wishlist', 'info');
                                    }}
                                    sx={{
                                        position: 'absolute',
                                        top: 8,
                                        right: 8,
                                        background: 'rgba(239, 68, 68, 0.9)',
                                        color: 'white',
                                        '&:hover': {
                                            background: 'rgba(220, 38, 38, 0.95)',
                                            transform: 'scale(1.1)'
                                        },
                                        transition: 'all 0.2s ease',
                                        width: 36,
                                        height: 36
                                    }}
                                >
                                    <DeleteIcon fontSize="small" />
                                </IconButton>
                            </Box>

                            {/* Product Info */}
                            <Box sx={{ p: 3 }}>
                                    <Typography
                                        variant="h6"
                                        sx={{
                                            fontWeight: 700,
                                            mb: 1,
                                            color: 'text.primary',
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis',
                                            whiteSpace: 'nowrap'
                                        }}
                                    >
                                        {displayTitle || `Product ${(typeof entry === 'object' ? (entry._id || entry.id || JSON.stringify(entry)) : entry)}`}
                                    </Typography>

                                {p?.brand && (
                                    <Typography
                                        sx={{
                                            color: 'primary.main',
                                            fontSize: '0.875rem',
                                            fontWeight: 500,
                                            mb: 1,
                                            textTransform: 'uppercase',
                                            letterSpacing: 0.5
                                        }}
                                    >
                                        {p.brand}
                                    </Typography>
                                )}

                                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
                                        <Typography
                                            sx={{
                                                fontSize: '1.25rem',
                                                fontWeight: 700,
                                                color: 'primary.main'
                                            }}
                                        >
                                            {displayPrice !== null && typeof displayPrice !== 'undefined' ? formatCurrency(displayPrice) : 'Price unavailable'}
                                        </Typography>

                                    {p?.rating && (
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                            <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                                                ⭐ {Number(p.rating).toFixed(1)}
                                            </Typography>
                                        </Box>
                                    )}
                                </Box>

                                {/* Action Buttons */}
                                <Box sx={{ display: 'flex', gap: 1 }}>
                                    <Button
                                        variant="outlined"
                                        fullWidth
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            navigate(`/product/${entryId}`);
                                        }}
                                        sx={{
                                            borderRadius: 2,
                                            fontWeight: 600,
                                            textTransform: 'none',
                                            borderColor: 'primary.main',
                                            color: 'primary.main',
                                            transition: 'all 0.3s ease',
                                            '&:hover': {
                                                background: 'primary.main',
                                                color: 'white',
                                                transform: 'translateY(-1px)'
                                            }
                                        }}
                                    >
                                        View Details
                                    </Button>
                                    <Button
                                        variant="contained"
                                        fullWidth
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            // Resolve product id/title/price either from local catalog (p) or from server-provided wishlist entry
                                            const pid = (p && (p._id || p.id)) || (entry && (entry.productId || entry._id || entry.id || (entry.product && (entry.product._id || entry.product.id)))) || entryId;
                                            const title = (p && (p.name || p.title)) || (entry && (entry.productTitle || entry.title || entry.name)) || '';
                                            const price = (p && typeof p.price !== 'undefined') ? p.price : (entry && (typeof entry.price !== 'undefined' ? entry.price : (entry && entry.unitPrice))) || 0;
                                            const item = { id: pid, productId: pid, title: title || '', price: price || 0, qty: 1 };
                                            addItem(item);
                                            notify && notify(`Added ${title || 'product'} to cart`, 'success');
                                        }}
                                        // Disable only when stock is known and zero (check both local product and server entry if present)
                                        disabled={
                                            ((p && typeof p.stock !== 'undefined' && Number(p.stock) <= 0) ||
                                            (entry && entry.product && typeof entry.product.stock !== 'undefined' && Number(entry.product.stock) <= 0))
                                        }
                                        startIcon={<ShoppingCartIcon />}
                                        sx={{
                                            background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                                            borderRadius: 2,
                                            fontWeight: 600,
                                            textTransform: 'none',
                                            transition: 'all 0.3s ease',
                                            '&:hover': {
                                                transform: 'translateY(-1px)',
                                                boxShadow: '0 4px 15px rgba(16, 185, 129, 0.3)',
                                                background: 'linear-gradient(135deg, #059669 0%, #047857 100%)'
                                            },
                                            '&:disabled': {
                                                background: '#9ca3af',
                                                color: 'white'
                                            }
                                        }}
                                    >
                                        Add to Cart
                                    </Button>
                                </Box>
                            </Box>
                        </Box>
                    );
                })}
            </Box>

            {/* Summary Footer */}
            <Box sx={{
                mt: 6,
                p: 4,
                background: 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)',
                borderRadius: 4,
                border: '1px solid #e2e8f0',
                textAlign: 'center'
            }}>
                <Typography variant="h6" sx={{ mb: 2, fontWeight: 600, color: 'text.primary' }}>
                    ❤️ Love what you see?
                </Typography>
                <Typography variant="body1" sx={{ mb: 3, color: 'text.secondary' }}>
                    Continue exploring our collection to find more amazing products!
                </Typography>
                <Button
                    variant="outlined"
                    size="large"
                    onClick={() => navigate('/productListing')}
                    sx={{
                        borderRadius: 3,
                        px: 4,
                        py: 1.5,
                        fontWeight: 600,
                        borderColor: 'primary.main',
                        color: 'primary.main',
                        transition: 'all 0.3s ease',
                        '&:hover': {
                            background: 'primary.main',
                            color: 'white',
                            transform: 'translateY(-2px)',
                            boxShadow: '0 8px 25px rgba(102, 126, 234, 0.3)'
                        }
                    }}
                >
                    Continue Shopping
                </Button>
            </Box>
        </Box>
    );
};

const MyAccount = () => {
    const { user, logout, login: saveUser } = useAuth();
    const { notify } = useNotifications();
    const navigate = useNavigate();
    const { openLogin } = useLoginModal();
    const { addItem } = useCart();

    // support deep-linking via path segments: /myAccount/:section and optional /myAccount/:section/:sub
    const qp = new URLSearchParams(window.location.search);
    const tabStr = (qp.get('tab') || '').toLowerCase();
    const subStr = (qp.get('sub') || '').toLowerCase();
    const pathParts = (window.location.pathname || '').split('/').filter(Boolean);
    // pathParts e.g. ['myAccount','dashboard'] or ['myAccount','profile','addresses']
    const pathSection = (pathParts[1] || '').toLowerCase();
    const pathSub = (pathParts[2] || '').toLowerCase();

    const mapTab = (t) => {
        // returns numeric main tab index and default subTab
        switch (t) {
            case 'purchases':
            case 'orders':
                return { tab: 1, sub: 0 };
            case 'wishlist':
                return { tab: 2, sub: 0 };
            case 'notifications':
                return { tab: 3, sub: 0 };
            case 'dashboard':
                return { tab: 4, sub: 0 };
            case 'profile':
                return { tab: 0, sub: 0 };
            case 'settings':
                // map settings to profile/settings area -> choose Privacy settings by default
                return { tab: 0, sub: 3 };
            default:
                return null;
        }
    };

    const qpMapped = mapTab(tabStr);
    // fallback mapping from legacy pathnames or new path segments
    const legacy = (window.location.pathname === '/my-purchases') ? { tab: 1, sub: 0 } : (window.location.pathname === '/wishlist' ? { tab: 2, sub: 0 } : (window.location.pathname === '/notifications' ? { tab: 3, sub: 0 } : (window.location.pathname === '/dashboard' ? { tab: 4, sub: 0 } : null)));
    const pathMapped = mapTab(pathSection);
    const resolved = qpMapped || pathMapped || legacy || { tab: 0, sub: 0 };
    // allow explicit sub query override
    const mapSub = (s) => {
        switch (s) {
            case 'addresses': return 1;
            case 'change-password': return 2;
            case 'privacy': return 3;
            case 'notification-settings': return 4;
            case 'dashboard': return 5;
            case 'profile': return 0;
            default: return null;
        }
    };
    const explicitSub = mapSub(subStr);
    // also prefer pathSub if provided
    const explicitPathSub = mapSub(pathSub);
    const initialTab = resolved.tab;
    const initialSub = (explicitSub !== null) ? explicitSub : (explicitPathSub !== null ? explicitPathSub : resolved.sub);
    const [tab, setTab] = useState(initialTab);
    const [subTab, setSubTab] = useState(initialSub);
    const [highlight, setHighlight] = useState(false);

    // if page was loaded with a deep link (path or query), flash/highlight the container briefly
    useEffect(() => {
        const wasDeep = Boolean(tabStr || subStr || pathSection || pathSub || window.location.search);
        if (wasDeep) {
            setHighlight(true);
            const t = setTimeout(() => setHighlight(false), 900);
            return () => clearTimeout(t);
        }
        return undefined;
    }, []); // run once on mount
    // keep tabs in sync when the route changes (e.g., clicking header links)
    const location = useLocation();
    useEffect(() => {
        try {
            const qp2 = new URLSearchParams(location.search || '');
            const tabQuery = (qp2.get('tab') || '').toLowerCase();
            const subQuery = (qp2.get('sub') || '').toLowerCase();
            const parts = (location.pathname || '').split('/').filter(Boolean);
            const pSection = (parts[1] || '').toLowerCase();
            const pSub = (parts[2] || '').toLowerCase();
            const mapped = mapTab(tabQuery) || mapTab(pSection) || (location.pathname === '/my-purchases' ? { tab: 1, sub: 0 } : null) || { tab: 0, sub: 0 };
            const explicit = mapSub(subQuery);
            const explicitPath = mapSub(pSub);
            const newTab = mapped.tab;
            const newSub = (explicit !== null) ? explicit : (explicitPath !== null ? explicitPath : mapped.sub);
            setTab(newTab);
            setSubTab(newSub);
            // visual highlight on route change
            setHighlight(true);
            const t = setTimeout(() => setHighlight(false), 700);
            return () => clearTimeout(t);
        } catch (e) {
            // ignore
        }
    }, [location.pathname, location.search]);
    const [editingProfile, setEditingProfile] = useState(false);
    const [profileDraft, setProfileDraft] = useState({});
    const [dobError, setDobError] = useState('');
    const [isSaving, setIsSaving] = useState(false);
    const [avatarPreview, setAvatarPreview] = useState(null);
    const [showSavedCheck, setShowSavedCheck] = useState(false);
    const [avatarPulse, setAvatarPulse] = useState(false);
    const [highlightedFields, setHighlightedFields] = useState([]);
    const fileInputRef = useRef();
    const usernameRef = useRef(null);

    // helper: crop & resize image to square and return dataURL
    const cropResizeImage = (file, size = 256, quality = 0.8) => new Promise((resolve, reject) => {
        const img = new Image();
        const reader = new FileReader();
        reader.onload = () => {
            img.onload = () => {
                const minSide = Math.min(img.width, img.height);
                const sx = (img.width - minSide) / 2;
                const sy = (img.height - minSide) / 2;
                const canvas = document.createElement('canvas');
                canvas.width = size;
                canvas.height = size;
                const ctx = canvas.getContext('2d');
                // draw with smoothing
                ctx.imageSmoothingEnabled = true;
                ctx.imageSmoothingQuality = 'high';
                ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
                const dataUrl = canvas.toDataURL('image/jpeg', quality);
                resolve(dataUrl);
            };
            img.onerror = reject;
            img.src = reader.result;
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });

    // autofocus username when entering edit mode
    useEffect(() => {
        if (editingProfile && usernameRef.current && usernameRef.current.focus) {
            // small timeout to wait for render
            setTimeout(() => usernameRef.current.focus(), 50);
        }
    }, [editingProfile]);

    // no-op cleanup (previously used for pre-edit highlight timeouts)
    useEffect(() => {
        return () => {};
    }, []);

    // highlight the read-only credential fields briefly when the Profile view opens
    useEffect(() => {
        if (tab === 0 && subTab === 0 && user && !editingProfile) {
            setHighlightedFields(['username','name','email','phone','dob','gender']);
            const t = setTimeout(() => setHighlightedFields([]), 1000);
            return () => clearTimeout(t);
        }
        return undefined;
    }, [tab, subTab, user, editingProfile]);

    const MIN_AGE = 13;
    const validateDob = (value) => {
        if (!value) return '';
        // accept yyyy-mm-dd or Date
        const d = (value instanceof Date) ? value : new Date(value);
        if (isNaN(d.getTime())) return 'Please enter a valid date';
        const now = new Date();
        if (d > now) return 'Date of birth cannot be in the future';
        const age = now.getFullYear() - d.getFullYear() - (now < new Date(now.getFullYear(), d.getMonth(), d.getDate()) ? 1 : 0);
        if (age < MIN_AGE) return `You must be at least ${MIN_AGE} years old`; 
        return '';
    };
    const validatePhone = (value) => {
        if (!value) return 'Please enter a phone number';
        const s = String(value || '').replace(/[^0-9]/g, '');
        if (!/^[0-9]{11}$/.test(s)) return 'Phone must be 11 digits (numbers only)';
        return '';
    };
    const [addresses, setAddresses] = useState(() => {
        try {
            const raw = localStorage.getItem(ADDR_KEY);
            return raw ? JSON.parse(raw) : [];
        } catch (e) {
            return [];
        }
    });
    const [addDialogOpen, setAddDialogOpen] = useState(false);
    const [editAddr, setEditAddr] = useState(null);
    const [draftAddress, setDraftAddress] = useState(null);
    const [privacyPush, setPrivacyPush] = useState(true);
    const [notifEmail, setNotifEmail] = useState(true);
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

    // logout is provided above from useAuth

    // addresses are initialized from localStorage via lazy initializer above

    useEffect(() => {
        try {
            localStorage.setItem(ADDR_KEY, JSON.stringify(addresses || []));
        } catch (e) {}
    }, [addresses]);

    const handleAddClick = () => {
        if (!user) return openLogin();
        setEditAddr(null);
        // initialize a draft so the form controls (especially the default checkbox) are controlled
        setDraftAddress({ isDefault: !(addresses && addresses.length > 0) });
        setAddDialogOpen(true);
    };

    const handleSaveAddress = (addr) => {
        setAddresses((prev) => {
            // if added as default, unset others
            let next = prev.map((a) => ({ ...a }));
            const existingIndex = next.findIndex((a) => a.id === addr.id);
            // If this addr is set as default, clear default from others
            if (addr.isDefault) {
                next = next.map((a) => ({ ...a, isDefault: false }));
            }
            if (existingIndex >= 0) {
                next[existingIndex] = { ...next[existingIndex], ...addr };
            } else {
                next.unshift(addr);
            }
            // ensure exactly one default: if none marked, mark the first
            if (!next.some((a) => a.isDefault) && next.length > 0) next[0].isDefault = true;
            return next;
        });
        notify('Address saved', 'success');
        setAddDialogOpen(false);
        setDraftAddress(null);
    };

    const handleDeleteAddress = (id) => {
        setAddresses((prev) => prev.filter((a) => a.id !== id));
        notify('Address removed', 'info');
    };

    const handleSetDefault = (id) => {
        setAddresses((prev) => prev.map((a) => ({ ...a, isDefault: a.id === id })));
        notify('Default address updated', 'success');
    };

    const profileSection = useMemo(() => {
        if (!user) return (
            <EmptyState title="You are not signed in" subtitle="Sign in to access your account details" onAction={openLogin} actionLabel="Sign in" />
        );

    const formattedDOB = user?.dateofBirth ? (new Date(user.dateofBirth)).toLocaleDateString() : (user?.dob ? (new Date(user.dob)).toLocaleDateString() : '');

        return (
            <Box sx={{ display: 'grid', gridTemplateColumns: '160px 1fr', gap: 3, alignItems: 'start' }}>
                <Box sx={{ textAlign: 'center' }}>
                    <Avatar sx={{ width: 120, height: 120, mx: 'auto', border: '3px solid', borderColor: 'background.paper', boxShadow: 2 }} src={user?.avatar}>{(user?.name || user?.email || '').slice(0,1)}</Avatar>
                    {!editingProfile ? (
                        <Button startIcon={<EditIcon />} sx={{ mt: 1 }} onClick={() => {
                            const toInputDate = (d) => {
                                if (!d) return '';
                                const dd = (d instanceof Date) ? d : new Date(d);
                                if (isNaN(dd.getTime())) return '';
                                const yyyy = dd.getFullYear();
                                const mm = String(dd.getMonth() + 1).padStart(2, '0');
                                const ddn = String(dd.getDate()).padStart(2, '0');
                                return `${yyyy}-${mm}-${ddn}`;
                            };
                            setProfileDraft({
                                username: user?.username || '',
                                name: user?.name || '',
                                phone: user?.phone || '',
                                gender: user?.gender || '',
                                avatar: user?.avatar || ''
                            });
                            // clear any stale dob error since DOB is not editable here
                            setDobError('');
                            setAvatarPreview(user?.avatar || null);
                            setEditingProfile(true);
                        }}>Edit</Button>
                    ) : (
                        <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center', mt: 1 }}>
                            <input id="avatar-input" type="file" accept="image/*" style={{ display: 'none' }} ref={fileInputRef} onChange={async (e) => {
                                const f = e.target.files && e.target.files[0];
                                if (!f) return;
                                try {
                                    const small = await cropResizeImage(f, 256, 0.8);
                                    setAvatarPreview(small);
                                    setProfileDraft((s) => ({ ...s, avatar: small }));
                                } catch (err) {
                                    console.error('Failed to process image', err);
                                }
                            }} />

                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <Button
                                    variant="contained"
                                    disabled={Boolean(dobError) || isSaving}
                                    onClick={async () => {
                                        if (!user) return openLogin();
                                        const currentDob = profileDraft.dob || user?.dob || '';
                                        const maybeErr = validateDob(currentDob);
                                        if (maybeErr) {
                                            setDobError(maybeErr);
                                            notify(maybeErr, 'error');
                                            return;
                                        }
                                        const base = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
                                        setIsSaving(true);
                                        try {
                                            let avatarUrl = profileDraft.avatar || user?.avatar || '';
                                            if (avatarPreview && String(avatarPreview).startsWith('data:')) {
                                                try {
                                                    const blobRes = await fetch(avatarPreview);
                                                    const blob = await blobRes.blob();
                                                    const file = new File([blob], 'avatar.jpg', { type: blob.type || 'image/jpeg' });
                                                    const form = new FormData();
                                                    form.append('avatar', file);
                                                    const r = await fetch(`${base}/api/user/user-avatar`, {
                                                        method: 'PUT',
                                                        body: form,
                                                        credentials: 'include',
                                                    });
                                                    const j = await r.json();
                                                    if (!r.ok) {
                                                        notify(j?.message || 'Failed to upload avatar', 'error');
                                                    } else {
                                                        avatarUrl = j?.avatar || avatarUrl;
                                                        setAvatarPreview(avatarUrl);
                                                        setProfileDraft((s) => ({ ...s, avatar: avatarUrl }));
                                                    }
                                                } catch (err) {
                                                    console.error('Avatar upload failed', err);
                                                    notify('Avatar upload failed', 'error');
                                                }
                                            }

                                            const nameVal = profileDraft.name || user?.name || '';
                                            const parts = String(nameVal || '').trim().split(/\s+/).filter(Boolean);
                                            const firstName = parts[0] || '';
                                            const lastName = parts.slice(1).join(' ') || '';

                                            const payload = {
                                                username: profileDraft.username || user?.username,
                                                firstName: firstName || profileDraft.firstName || user?.firstName,
                                                lastName: lastName || profileDraft.lastName || user?.lastName,
                                                phone: profileDraft.phone || user?.phone,
                                                // Date of birth is not editable from profile; do not send it in updates
                                                gender: profileDraft.gender || user?.gender,
                                            };

                                            const res = await fetch(`${base}/api/user/${user._id}`, {
                                                method: 'PUT',
                                                headers: { 'Content-Type': 'application/json' },
                                                body: JSON.stringify(payload),
                                                credentials: 'include',
                                            });
                                            const data = await res.json();
                                            if (!res.ok) {
                                                notify(data?.message || 'Failed to update profile', 'error');
                                            } else {
                                                const updatedUser = data?.user ? data.user : { ...user, ...payload, avatar: avatarUrl };
                                                if (avatarUrl) updatedUser.avatar = avatarUrl;
                                                // ensure client-friendly fields exist
                                                if (!updatedUser.name) {
                                                    updatedUser.name = `${updatedUser.firstName || ''} ${updatedUser.lastName || ''}`.trim();
                                                }
                                                // normalize dob/dateofBirth
                                                if (updatedUser.dateofBirth && !updatedUser.dob) updatedUser.dob = updatedUser.dateofBirth;
                                                if (!updatedUser.dob && payload.dob) updatedUser.dob = payload.dob;
                                                try { saveUser(updatedUser); } catch (e) { /* ignore */ }
                                                // show saved animation on avatar
                                                try {
                                                    setAvatarPulse(true);
                                                    setShowSavedCheck(true);
                                                    setTimeout(() => setAvatarPulse(false), 900);
                                                    setTimeout(() => setShowSavedCheck(false), 1400);
                                                } catch (e) {}
                                                // refresh local draft so UI shows updated values immediately
                                                try {
                                                    setProfileDraft({
                                                        username: updatedUser.username || '',
                                                        name: updatedUser.name || '',
                                                        phone: updatedUser.phone || '',
                                                        gender: updatedUser.gender || '',
                                                        dob: updatedUser.dob ? (new Date(updatedUser.dob)).toISOString().slice(0,10) : '',
                                                        avatar: updatedUser.avatar || ''
                                                    });
                                                    // compute which fields actually changed and highlight only those
                                                    try {
                                                        const normalizeDate = (v) => {
                                                            if (!v) return '';
                                                            const d = new Date(v);
                                                            if (isNaN(d.getTime())) return String(v).slice(0,10);
                                                            return d.toISOString().slice(0,10);
                                                        };
                                                        const prev = {
                                                            username: (user && user.username) ? String(user.username) : '',
                                                            name: (user && user.name) ? String(user.name) : '',
                                                            email: (user && user.email) ? String(user.email) : '',
                                                            phone: (user && user.phone) ? String(user.phone) : '',
                                                            gender: (user && user.gender) ? String(user.gender) : '',
                                                            dob: normalizeDate(user && (user.dob || user.dateofBirth))
                                                        };
                                                        const next = {
                                                            username: updatedUser.username ? String(updatedUser.username) : '',
                                                            name: updatedUser.name ? String(updatedUser.name) : '',
                                                            email: updatedUser.email ? String(updatedUser.email) : '',
                                                            phone: updatedUser.phone ? String(updatedUser.phone) : '',
                                                            gender: updatedUser.gender ? String(updatedUser.gender) : '',
                                                            dob: normalizeDate(updatedUser && (updatedUser.dob || updatedUser.dateofBirth))
                                                        };
                                                        const changed = Object.keys(next).filter((k) => {
                                                            return next[k] !== (prev[k] || '');
                                                        });
                                                        if (changed.length > 0) {
                                                            setHighlightedFields(changed);
                                                            setTimeout(() => setHighlightedFields([]), 2400);
                                                        }
                                                    } catch (e) { /* ignore diff errors */ }
                                                } catch (e) { /* ignore */ }
                                                notify('Profile updated', 'success');
                                            }
                                        } catch (e) {
                                            console.error('Profile update error', e);
                                            notify('Failed to update profile', 'error');
                                        } finally {
                                            setIsSaving(false);
                                            setEditingProfile(false);
                                        }
                                    }}
                                    sx={{ background: 'linear-gradient(90deg,#ff8a00,#e52e71 80%)', color: '#fff', boxShadow: '0 8px 28px rgba(229,46,113,0.18)', '&:hover': { transform: 'translateY(-2px)', boxShadow: '0 18px 48px rgba(229,46,113,0.22)' } }}
                                >
                                    {isSaving ? 'Saving...' : 'Save'}
                                </Button>

                                <Button variant="outlined" onClick={() => setEditingProfile(false)}>Cancel</Button>
                            </Box>
                        </Box>
                    )}
                </Box>

                <Box>
                    <Fade in={!editingProfile} timeout={220}>
                        <div>
                            {!editingProfile && (
                            <Box sx={{ display: 'grid', gap: 1, mb: 1 }}>
                                <Typography variant="subtitle2">Username</Typography>
                                <Box sx={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 1,
                                    mb: 1,
                                    transition: 'all 260ms ease',
                                    background: !editingProfile ? 'linear-gradient(90deg, rgba(200,245,255,0.95), rgba(170,235,250,0.95))' : 'transparent',
                                    p: !editingProfile ? 1 : 0,
                                    borderRadius: 1,
                                    boxShadow: !editingProfile ? '0 12px 40px rgba(0,150,180,0.12)' : 'none'
                                }}>
                                    {!editingProfile && <PersonIcon sx={{ color: 'rgba(0,150,180,0.95)', fontSize: 18 }} />}
                                    <Typography variant="body1">{user?.username || user?.name || ''}</Typography>
                                </Box>

                                <Typography variant="subtitle2">Full name</Typography>
                                <Box sx={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 1,
                                    mb: 1,
                                    transition: 'all 260ms ease',
                                    background: !editingProfile ? 'linear-gradient(90deg, rgba(200,245,255,0.95), rgba(170,235,250,0.95))' : 'transparent',
                                    p: !editingProfile ? 1 : 0,
                                    borderRadius: 1,
                                    boxShadow: !editingProfile ? '0 12px 40px rgba(0,150,180,0.12)' : 'none'
                                }}>
                                    {!editingProfile && <PersonIcon sx={{ color: 'rgba(0,150,180,0.95)', fontSize: 18 }} />}
                                    <Typography variant="body1">{user?.name || ''}</Typography>
                                </Box>

                                <Typography variant="subtitle2">Email</Typography>
                                <Box sx={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 1,
                                    mb: 1,
                                    transition: 'all 260ms ease',
                                    background: !editingProfile ? 'linear-gradient(90deg, rgba(200,245,255,0.95), rgba(170,235,250,0.95))' : 'transparent',
                                    p: !editingProfile ? 1 : 0,
                                    borderRadius: 1,
                                    boxShadow: !editingProfile ? '0 12px 40px rgba(0,150,180,0.12)' : 'none'
                                }}>
                                    {!editingProfile && <EmailOutlinedIcon sx={{ color: 'rgba(0,150,180,0.95)', fontSize: 18 }} />}
                                    <Typography variant="body1">{user?.email || ''}</Typography>
                                </Box>

                                <Typography variant="subtitle2">Phone</Typography>
                                <Box sx={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 1,
                                    mb: 1,
                                    transition: 'all 260ms ease',
                                    background: !editingProfile ? 'linear-gradient(90deg, rgba(200,245,255,0.95), rgba(170,235,250,0.95))' : 'transparent',
                                    p: !editingProfile ? 1 : 0,
                                    borderRadius: 1,
                                    boxShadow: !editingProfile ? '0 12px 40px rgba(0,150,180,0.12)' : 'none'
                                }}>
                                    {!editingProfile && <PhoneIcon sx={{ color: 'rgba(0,150,180,0.95)', fontSize: 18 }} />}
                                    <Typography variant="body1">{user?.phone || ''}</Typography>
                                </Box>

                                <Box sx={{ display: 'flex', gap: 2 }}>
                                    <Box sx={{ flex: 1 }}>
                                        <Typography variant="subtitle2">Gender</Typography>
                                        <Box sx={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: 1,
                                            transition: 'all 260ms ease',
                                            background: !editingProfile ? 'linear-gradient(90deg, rgba(200,245,255,0.95), rgba(170,235,250,0.95))' : 'transparent',
                                            p: !editingProfile ? 1 : 0,
                                            borderRadius: 1,
                                            boxShadow: !editingProfile ? '0 12px 40px rgba(0,150,180,0.12)' : 'none'
                                        }}>
                                            {!editingProfile && <WcIcon sx={{ color: 'rgba(0,150,180,0.95)', fontSize: 18 }} />}
                                            <Typography variant="body1">{user?.gender || ''}</Typography>
                                        </Box>
                                    </Box>
                                    <Box sx={{ flex: 1 }}>
                                        <Typography variant="subtitle2">Date of birth</Typography>
                                        <Box sx={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: 1,
                                            transition: 'all 260ms ease',
                                            background: !editingProfile ? 'linear-gradient(90deg, rgba(200,245,255,0.95), rgba(170,235,250,0.95))' : 'transparent',
                                            p: !editingProfile ? 1 : 0,
                                            borderRadius: 1,
                                            boxShadow: !editingProfile ? '0 12px 40px rgba(0,150,180,0.12)' : 'none'
                                        }}>
                                            {!editingProfile && <CakeIcon sx={{ color: 'rgba(0,150,180,0.95)', fontSize: 18 }} />}
                                            <Typography variant="body1">{formattedDOB}</Typography>
                                        </Box>
                                    </Box>
                                </Box>
                            </Box>
                            )}
                        </div>
                    </Fade>
                    <Fade in={editingProfile} timeout={220}>
                        <div>
                            {editingProfile && (
                        <Box sx={{ display: 'grid', gap: 1 }}>
                            <Box sx={{ mb: 1, textAlign: 'center', position: 'relative' }}>
                                <Avatar onClick={() => fileInputRef.current && fileInputRef.current.click()} sx={{ width: 96, height: 96, mx: 'auto', cursor: 'pointer', position: 'relative', transition: 'transform .18s ease, box-shadow .18s ease', '&:hover': { transform: 'scale(1.06)', boxShadow: '0 12px 34px rgba(0,0,0,0.18)' }, '&::after': { content: '""', position: 'absolute', inset: 0, borderRadius: '50%', boxShadow: 'inset 0 0 0 4px rgba(255,255,255,0.06)' }, animation: avatarPulse ? 'pulse 900ms ease' : 'none' }} src={avatarPreview || profileDraft.avatar || user?.avatar}>{(!avatarPreview && !profileDraft.avatar && (user?.name || user?.email || '') ? (user?.name || user?.email || '').slice(0,1) : '')}</Avatar>
                                {showSavedCheck && (
                                    <Box sx={{ position: 'absolute', inset: '18px auto auto 64px', zIndex: 9 }}>
                                        <CheckCircleIcon sx={{ color: 'success.main', fontSize: 36, transform: 'scale(0.2)', animation: 'pop 420ms cubic-bezier(.2,.9,.2,1) forwards' }} />
                                    </Box>
                                )}
                                <Typography variant="caption" display="block">Click the avatar to change</Typography>
                            </Box>
                            <TextField inputRef={usernameRef} label="Username" size="small" value={profileDraft.username || ''} onChange={(e) => setProfileDraft((s) => ({ ...s, username: e.target.value }))} />
                            <TextField label="Full name" size="small" value={profileDraft.name || ''} onChange={(e) => setProfileDraft((s) => ({ ...s, name: e.target.value }))} />
                            <TextField label="Email" size="small" value={profileDraft.email || user?.email || ''} disabled />
                            <TextField
                                label="Phone"
                                size="small"
                                value={profileDraft.phone || ''}
                                onChange={(e) => {
                                    const cleaned = String(e.target.value || '').replace(/[^0-9]/g, '').slice(0, 11);
                                    setProfileDraft((s) => ({ ...s, phone: cleaned }));
                                    // validate on change
                                    const perr = validatePhone(cleaned);
                                    // reuse dobError state? better to set a temporary error on profileDraft
                                    // we'll use notify only on save; show inline helper using TextField props
                                }}
                                error={Boolean(profileDraft.phone && validatePhone(profileDraft.phone))}
                                helperText={profileDraft.phone ? (validatePhone(profileDraft.phone) || '') : ''}
                            />
                            <Box sx={{ display: 'flex', gap: 2 }}>
                                <TextField select label="Gender" size="small" value={profileDraft.gender || ''} onChange={(e) => setProfileDraft((s) => ({ ...s, gender: e.target.value }))} sx={{ minWidth: 160 }}>
                                    <MenuItem value="">Prefer not to say</MenuItem>
                                    <MenuItem value="male">Male</MenuItem>
                                    <MenuItem value="female">Female</MenuItem>
                                    <MenuItem value="other">Other</MenuItem>
                                </TextField>
                                {/* Date of birth is read-only in profile */}
                                <TextField
                                    label="Date of birth"
                                    size="small"
                                    value={profileDraft.dob || (user?.dob ? (new Date(user.dob)).toISOString().slice(0,10) : (user?.dateofBirth ? (new Date(user.dateofBirth)).toISOString().slice(0,10) : ''))}
                                    disabled
                                    sx={{ minWidth: 220 }}
                                    helperText="Date of birth cannot be changed here. Contact support to update it."
                                />
                            </Box>
                        </Box>
                            )}
                        </div>
                    </Fade>
                </Box>
            </Box>
        );
    }, [user, notify, openLogin, editingProfile, profileDraft]);

    const addressesSection = useMemo(() => {
        if (!user) return (
            <EmptyState title="Please sign in to manage addresses" onAction={openLogin} actionLabel="Sign in" />
        );
        return (
            <Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                    <Typography variant="h6">Your addresses</Typography>
                    <Button startIcon={<AddLocationIcon />} onClick={handleAddClick}>Add address</Button>
                </Box>
                {addresses.length === 0 ? (
                    <EmptyState title="No addresses yet" subtitle="Add an address and it will be used automatically at checkout" onAction={handleAddClick} actionLabel="Add address" />
                ) : (
                    <List>
                        {addresses.map((a) => (
                            <React.Fragment key={a.id}>
                                <ListItem>
                                    <Grid container alignItems="center">
                                        <Grid size={8}>
                                            <Typography variant="body1" sx={{ fontWeight: 600 }}>{a.name} {a.isDefault && <Chip label="Default" size="small" sx={{ ml: 1 }} />}</Typography>
                                            <Typography variant="body2" sx={{ color: 'text.secondary' }}>{a.address}, {a.city || ''} {a.province || ''} {a.postal || ''}</Typography>
                                        </Grid>
                                        <Grid size={4} sx={{ textAlign: 'right' }}>
                                            <Typography variant="caption" display="block">{a.phone}</Typography>
                                            <Box sx={{ mt: 1 }}>
                                                <Button size="small" onClick={() => { setEditAddr(a); setDraftAddress(a); setAddDialogOpen(true); }}>Edit</Button>
                                                <Button size="small" onClick={() => handleSetDefault(a.id)}>{a.isDefault ? 'Default' : 'Set default'}</Button>
                                                <IconButton edge="end" aria-label="delete" onClick={() => handleDeleteAddress(a.id)}><DeleteIcon /></IconButton>
                                            </Box>
                                        </Grid>
                                    </Grid>
                                </ListItem>
                                <Divider />
                            </React.Fragment>
                        ))}
                    </List>
                )}
            </Box>
        );
    }, [user, addresses]);

    const [changePwdOpen, setChangePwdOpen] = useState(false);
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmNewPassword, setConfirmNewPassword] = useState('');
    const [pwdLoading, setPwdLoading] = useState(false);
    const [resendCooldown, setResendCooldown] = useState(0);
    const cooldownRef = useRef(null);
    // compute 90-day lock for password change
    const THREE_MONTHS_MS = 90 * 24 * 60 * 60 * 1000;
    const pwdLockedUntil = user && user.lastPasswordChange ? (new Date(user.lastPasswordChange).getTime() + THREE_MONTHS_MS) : null;
    const [pwdLockRemaining, setPwdLockRemaining] = useState(() => {
        if (!pwdLockedUntil) return 0;
        const rem = Math.max(0, Math.ceil((pwdLockedUntil - Date.now()) / 1000));
        return rem;
    });

    // tick down remaining seconds if locked
    useEffect(() => {
        if (!pwdLockedUntil) return;
        const tick = () => {
            const rem = Math.max(0, Math.ceil((pwdLockedUntil - Date.now()) / 1000));
            setPwdLockRemaining(rem);
        };
        tick();
        const id = setInterval(tick, 1000);
        return () => clearInterval(id);
    }, [pwdLockedUntil]);

    const COOLDOWN_KEY = 'myaccount:resetCooldownStart';
    const COOLDOWN_SECONDS = 60;

    // Previously we used a client-side persisted cooldown. Account-initiated requests will bypass that client cooldown.

    // Send a forgot-password email to the user's email. Instrumented for debugging.
    const sendResetEmail = async () => {
        if (!user) {
            openLogin();
            return;
        }
        setPwdLoading(true);
        try {
            const base = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
            console.log('[MyAccount] sendResetEmail starting', { base, email: user?.email });
            const res = await fetch(`${base}/api/user/forgot-password`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ email: user.email, source: 'account' }),
            });
            let data = null;
            try { data = await res.json(); } catch (e) { /* ignore parse errors */ }
            if (!res.ok) {
                console.error('[MyAccount] Send reset email error', data);
                notify(data?.message || 'Failed to send reset email', 'error');
                } else {
                console.log('[MyAccount] Send reset email success', data);
                notify('Password reset email sent. Check your inbox.', 'success');
                // For account-initiated requests we intentionally do not enforce a client-side cooldown here.
                // Server still applies broader rate limiting (per-IP) if configured; this removes the "Too many requests" UX on the button.
            }
        } catch (err) {
            console.error('[MyAccount] Send reset email network error', err);
            notify(err?.message || 'Network error sending reset email', 'error');
        } finally {
            setPwdLoading(false);
        }
    };

    // cleanup cooldown timer on unmount
    useEffect(() => {
        return () => {
            try { if (cooldownRef.current) clearInterval(cooldownRef.current); } catch (e) {}
        };
    }, []);

    // Change password modal state remains (button opens modal)

    const changePasswordSection = useMemo(() => (
        <Box>
            {!user ? (
                <EmptyState title="Sign in to change your password" onAction={openLogin} actionLabel="Sign in" />
            ) : (
                <Box sx={{ display: 'grid', gap: 2, maxWidth: 640 }}>
                    <Typography>Change your account password here. We'll send a confirmation email after the password is changed.</Typography>
                    {/* Button row: primary action + cancel. When locked, show the next-allowed date beside the button */}
                    <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
                        <Button
                            variant="contained"
                            onClick={sendResetEmail}
                            disabled={pwdLoading || (resendCooldown > 0) || (pwdLockRemaining > 0)}
                        >
                            {pwdLoading ? 'Sending...' : (pwdLockRemaining > 0 ? `Locked (${Math.ceil(pwdLockRemaining/86400)}d)` : (resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Change password'))}
                        </Button>
                        {/* show next-allowed date only while locked */}
                        {pwdLockRemaining > 0 && pwdLockedUntil && (() => {
                            const nextAllowedDate = new Date(pwdLockedUntil);
                            const formattedNextAllowed = nextAllowedDate && !isNaN(nextAllowedDate.getTime()) ? nextAllowedDate.toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : null;
                            return formattedNextAllowed ? (
                                <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                                    You can change password on {formattedNextAllowed}
                                </Typography>
                            ) : null;
                        })()}
                        
                    </Box>

                    <Dialog open={changePwdOpen} onClose={() => { if (!pwdLoading) setChangePwdOpen(false); }} maxWidth="sm" fullWidth>
                        <DialogTitle>Change password</DialogTitle>
                        <DialogContent>
                            <Box component="form" id="change-pwd-form" sx={{ display: 'grid', gap: 2, mt: 1 }} onSubmit={async (e) => { e.preventDefault();
                                if (!user) return openLogin();
                                if (!newPassword || newPassword.length < 6) { notify('New password must be at least 6 characters', 'error'); return; }
                                if (newPassword !== confirmNewPassword) { notify('Passwords do not match', 'error'); return; }
                                setPwdLoading(true);
                                try {
                                    const base = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
                                    const payload = {
                                        password: newPassword,
                                        confirmPassword: confirmNewPassword
                                    };
                                    // If API requires current password for additional verification, include it (some servers do not require it here)
                                    if (currentPassword) payload.currentPassword = currentPassword;

                                    const res = await fetch(`${base}/api/user/${user._id}`, {
                                        method: 'PUT',
                                        headers: { 'Content-Type': 'application/json' },
                                        credentials: 'include',
                                        body: JSON.stringify(payload),
                                    });
                                    const data = await res.json();
                                    if (!res.ok) {
                                        notify(data?.message || 'Failed to change password', 'error');
                                    } else {
                                        notify('Password changed successfully. A confirmation email was sent.', 'success');
                                        // clear form
                                        setCurrentPassword(''); setNewPassword(''); setConfirmNewPassword('');
                                        setChangePwdOpen(false);
                                            // refresh user details so lastPasswordChange is reflected
                                            try {
                                                const r = await fetch(`${base}/api/user/user-details`, { method: 'GET', credentials: 'include' });
                                                const j = await r.json();
                                                if (r.ok && j?.user) {
                                                    try { saveUser(j.user); } catch (e) { /* ignore */ }
                                                }
                                            } catch (e) { /* ignore refresh failures */ }
                                    }
                                } catch (err) {
                                    console.error('Change password error', err);
                                    notify(err.message || 'Failed to change password', 'error');
                                } finally {
                                    setPwdLoading(false);
                                }
                            }}>
                                <TextField
                                    label="Current password (optional)"
                                    type="password"
                                    size="small"
                                    value={currentPassword}
                                    onChange={(e) => setCurrentPassword(e.target.value)}
                                />
                                <TextField
                                    label="New password"
                                    type="password"
                                    size="small"
                                    value={newPassword}
                                    onChange={(e) => setNewPassword(e.target.value)}
                                />
                                <TextField
                                    label="Confirm new password"
                                    type="password"
                                    size="small"
                                    value={confirmNewPassword}
                                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                                />
                            </Box>
                        </DialogContent>
                        <DialogActions>
                            <Button onClick={() => { if (!pwdLoading) setChangePwdOpen(false); }}>Cancel</Button>
                            <Button variant="contained" onClick={() => {
                                const form = document.getElementById('change-pwd-form');
                                if (form) {
                                    if (typeof form.requestSubmit === 'function') {
                                        form.requestSubmit();
                                    } else {
                                        form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
                                    }
                                } else {
                                    notify('Form not found', 'error');
                                }
                            }} disabled={pwdLoading}>{pwdLoading ? 'Saving...' : 'Save password'}</Button>
                        </DialogActions>
                    </Dialog>
                </Box>
            )}
        </Box>
    ), [user, openLogin, notify, changePwdOpen, currentPassword, newPassword, confirmNewPassword, pwdLoading, resendCooldown, pwdLockRemaining, pwdLockedUntil]);

    const privacySection = (
        <Box>
            <Typography variant="h6">Privacy settings</Typography>
            <Box sx={{ mt: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                    <Typography>Make profile private</Typography>
                    <Switch checked={!privacyPush} onChange={() => setPrivacyPush((s) => !s)} />
                </Box>
                <Typography variant="body2" sx={{ color: 'text.secondary' }}>When private, your profile will be hidden from other users.</Typography>

                <Box sx={{ mt: 3, borderTop: '1px solid', borderColor: 'divider', pt: 2 }}>
                    <Typography variant="subtitle1" sx={{ mb: 1 }}>Account actions</Typography>
                    <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1 }}>Request account deletion to remove your account data from this device. This will sign you out and clear locally stored data.</Typography>
                    <Button color="error" variant="outlined" onClick={() => setDeleteDialogOpen(true)}>Request Account Deletion</Button>
                </Box>
            </Box>
        </Box>
    );

    const notificationSection = (
        <Box>
            <Typography variant="h6">Notification settings</Typography>
            <Box sx={{ mt: 2, display: 'grid', gap: 1 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography>Email notifications</Typography>
                    <Switch checked={notifEmail} onChange={() => setNotifEmail((s) => !s)} />
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography>Push notifications</Typography>
                    <Switch checked={privacyPush} onChange={() => setPrivacyPush((s) => !s)} />
                </Box>
            </Box>
        </Box>
    );

    return (
        <Box sx={{ p: 4, maxWidth: 1100, mx: 'auto' }}>
            <Box sx={{ mb: 3, p: 3, borderRadius: 2, background: 'linear-gradient(90deg,#6a11cb 0%,#2575fc 100%)', color: '#fff', boxShadow: '0 6px 18px rgba(37,117,252,0.18)' }}>
                <Typography variant="h4" sx={{ mb: 0 }}>My account</Typography>
                <Typography variant="body2" sx={{ opacity: 0.9 }}>Manage your profile, addresses, and privacy settings</Typography>
            </Box>
            <Box sx={{ display: 'flex', gap: 4 }}>
                <Paper variant="outlined" sx={{ width: 260, borderRadius: 2, p: 2, transition: 'transform .18s ease, boxShadow .18s ease', '&:hover': { transform: 'translateY(-6px)', boxShadow: '0 10px 30px rgba(0,0,0,0.08)' } }}>
                    <Tabs orientation="vertical" value={tab} onChange={(_, v) => {
                        setTab(v);
                        // update URL using path-based deep links
                        try {
                            const tabMap = ['profile', 'purchases', 'wishlist', 'notifications', 'dashboard'];
                            const t = tabMap[v] || 'profile';
                            window.history.pushState({}, '', `/myAccount/${encodeURIComponent(t)}`);
                        } catch (e) {}
                    }}>
                        <Tab label="My Account" />
                        <Tab label="My Purchase" />
                        <Tab label="Wishlist" />
                        <Tab label="Notifications" />
                        <Tab label="Dashboard" />
                    </Tabs>
                </Paper>

                <Box sx={{ flex: 1 }}>
                    {tab === 0 && (
                        <Box>
                                            <Tabs value={subTab} onChange={(_, v) => {
                                                setSubTab(v);
                                                try {
                                                    const subMap = ['profile','addresses','change-password','privacy','notification-settings','dashboard'];
                                                    const s = subMap[v] || 'profile';
                                                    window.history.pushState({}, '', `/myAccount/profile/${encodeURIComponent(s)}`);
                                                } catch (e) {}
                                            }} sx={{ mb: 2 }}>
                                                <Tab label="Profile" />
                                                <Tab label="Addresses" />
                                                <Tab label="Change password" />
                                                <Tab label="Privacy settings" />
                                                <Tab label="Notification settings" />
                                                <Tab label="Dashboard" />
                                            </Tabs>

                                            <Box sx={{ mt: 2 }}>
                                                {subTab === 0 && (
                                                    <Paper variant="outlined" sx={{ p: 2, mb: 2, transition: 'transform .2s ease, box-shadow .2s ease', '&:hover': { transform: 'translateY(-6px)', boxShadow: '0 14px 40px rgba(0,0,0,0.08)' } }}>
                                                        {profileSection}
                                                                                </Paper>
                                                )}
                                                {subTab === 1 && (
                                                    <Paper variant="outlined" sx={{ p: 2, mb: 2, transition: 'transform .18s ease, box-shadow .18s ease', '&:hover': { transform: 'translateY(-6px)', boxShadow: '0 10px 30px rgba(0,0,0,0.06)' } }}>
                                                        {addressesSection}
                                                    </Paper>
                                                )}
                                                {subTab === 2 && (
                                                    <Box>
                                                        {changePasswordSection}
                                                    </Box>
                                                )}
                                                {subTab === 3 && (
                                                    <Box>
                                                        {privacySection}
                                                    </Box>
                                                )}
                                                {subTab === 4 && (
                                                    <Box>
                                                        {notificationSection}
                                                    </Box>
                                                )}
                                                   {subTab === 5 && (
                                                        <Box>
                                                            <Dashboard />
                                                        </Box>
                                                    )}
                                            </Box>
                        </Box>
                    )}

                    {tab === 1 && (
                        <Box>
                            <MyPurchase />
                        </Box>
                    )}

                        {tab === 2 && (
                            <Box>
                                <Typography variant="h6">Wishlist</Typography>
                                <Box sx={{ mt: 2 }}>
                                    <WishlistPanel addItem={addItem} notify={notify} />
                                </Box>
                            </Box>
                        )}

                    {tab === 3 && (
                        <Box>
                            <Typography variant="h6">Notifications</Typography>
                            <Box sx={{ mt: 2 }}>
                                <EmptyState title="No notifications" subtitle="We'll show notifications here." />
                            </Box>
                        </Box>
                    )}
                    {tab === 4 && (
                        <Box>
                            <Typography variant="h6">Dashboard</Typography>
                            <Box sx={{ mt: 2 }}>
                                <Dashboard />
                            </Box>
                        </Box>
                    )}
                </Box>
            </Box>

            <Dialog open={addDialogOpen} onClose={() => { setAddDialogOpen(false); setDraftAddress(null); }} maxWidth="sm" fullWidth>
                <DialogTitle>{editAddr ? 'Edit address' : 'Add address'}</DialogTitle>
                <DialogContent>
                    <AddressForm
                        data={draftAddress || editAddr || {}}
                        onChange={(next) => setDraftAddress(next)}
                        // allow toggling while adding; show a warning when adding and a default already exists
                        disableDefault={Boolean(!editAddr && addresses.some((a) => a.isDefault))}
                    />
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => { setAddDialogOpen(false); setDraftAddress(null); }}>Cancel</Button>
                    <Button variant="contained" onClick={() => {
                        const addr = { ...(editAddr || {}), ...(draftAddress || {}), id: (editAddr && editAddr.id) || String(Date.now()) };
                        handleSaveAddress(addr);
                    }}>Save address</Button>
                </DialogActions>
            </Dialog>
            <Dialog open={deleteDialogOpen} onClose={() => setDeleteDialogOpen(false)} maxWidth="xs" fullWidth>
                <DialogTitle>Confirm account deletion</DialogTitle>
                <DialogContent>
                    <Typography>This will sign you out and clear local data (addresses, cart, saved). This action is irreversible on this device. Are you sure you want to continue?</Typography>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setDeleteDialogOpen(false)}>Cancel</Button>
                    <Button color="error" variant="contained" onClick={() => {
                        try {
                            // clear local keys used by the app
                            localStorage.removeItem(ADDR_KEY);
                            localStorage.removeItem('app.cart');
                            localStorage.removeItem('app.saved');
                            localStorage.removeItem('app.user');
                        } catch (e) {}
                        try { logout(); } catch (e) {}
                        setDeleteDialogOpen(false);
                        notify('Account deletion requested (local data cleared).', 'info');
                        navigate('/');
                    }}>Delete account</Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
};

export default MyAccount;