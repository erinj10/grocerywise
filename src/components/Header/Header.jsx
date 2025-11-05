import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Search from "../Search";
import Badge from "@mui/material/Badge";
import { styled } from "@mui/material/styles";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Divider from "@mui/material/Divider";
import { MdOutlineShoppingCart } from "react-icons/md";
import { IoGitCompareOutline } from "react-icons/io5";
import { FaRegHeart } from "react-icons/fa6";
import { IoCloseSharp } from "react-icons/io5";
import { RiMegaphoneLine } from "react-icons/ri";
import { LuMoon, LuSun } from "react-icons/lu";
import { FiBell, FiList } from "react-icons/fi";
import { FaPesoSign } from "react-icons/fa6";
import Navigation from "./Navigation";
import { useNavigate } from 'react-router-dom';
import PRODUCT_CATALOG from '../../data/productCatalog';
import { useSettings } from "../../context/SettingsContext.jsx";
import { useAuth } from '../../context/AuthContext.jsx';
import { useNotifications } from '../../context/NotificationsContext.jsx';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Avatar from '@mui/material/Avatar';
import Login from '../../Pages/Login';
import Register from '../../Pages/Register';
import { useCart } from '../../context/CartContext.jsx';

const StyledBadge = styled(Badge)(({ theme }) => ({
  "& .MuiBadge-badge": {
    right: -3,
    top: 13,
    border: `2px solid ${theme.palette.background.paper}`,
    padding: "0 4px",
  },
}));

const PROMO_STORAGE_KEY = "header.promoDismissed";
const PROMO_ENDS_AT_KEY = "header.promoEndsAt";
const THEME_KEY = "theme";
const PROMO_WINDOW_MS = 100 * 24 * 60 * 60 * 1000; // 100 days

const Header = ({ onOpenCart } = {}) => {
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0); // 0..1
  const [promoVisible, setPromoVisible] = useState(true);
  const [endsAt] = useState(() => {
    const fromLS = localStorage.getItem(PROMO_ENDS_AT_KEY);
    if (fromLS) return Number(fromLS);
    const next = Date.now() + PROMO_WINDOW_MS;
    localStorage.setItem(PROMO_ENDS_AT_KEY, String(next));
    return next;
  });
  const [timeLeft, setTimeLeft] = useState(endsAt - Date.now());

  const [theme, setTheme] = useState(() => localStorage.getItem(THEME_KEY) || "light");

  const [langAnchor, setLangAnchor] = useState(null);
  const [currAnchor, setCurrAnchor] = useState(null);
  const [accountAnchor, setAccountAnchor] = useState(null);
  const [cartAnchor, setCartAnchor] = useState(null);
  const [notifAnchor, setNotifAnchor] = useState(null);
  const [budgetAnchor, setBudgetAnchor] = useState(null);
  const [groceryAnchor, setGroceryAnchor] = useState(null);
  const [loginOpen, setLoginOpen] = useState(false);
  const [registerOpen, setRegisterOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  // Global language/currency
  const { language, setLanguage, currency, setCurrency, t: tf, formatCurrency } = useSettings();

  // currencySymbol not used in header UI; keep currency code elsewhere

  const [notifications, setNotifications] = useState([
    { id: 1, text: "Your order #1023 has shipped", read: false },
    { id: 2, text: "New deals on Snacks today", read: false },
    { id: 3, text: "Price drop on Mangoes", read: true },
  ]);

  const unreadCount = useMemo(() => notifications.filter((n) => !n.read).length, [notifications]);
  const { items } = useCart();
  const cartCount = items?.reduce((s, i) => s + (i.qty || 1), 0) || 0;
  const { user, logout } = useAuth();
  const initials = useMemo(() => {
    try {
      if (!user) return 'U';
      const name = (user.name || user.username || user.email || '').trim();
      if (!name) return 'U';
      const parts = name.split(/\s+/);
      if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
      return (parts[0].charAt(0) + (parts[1].charAt(0) || '')).toUpperCase();
    } catch {
      return 'U';
    }
  }, [user]);
  const [wishlistCount, setWishlistCount] = useState(() => {
    try { return JSON.parse(localStorage.getItem('wishlist_items') || '[]').length; } catch { return 0; }
  });

  // Budget tracker state
  const [budgetTotal, setBudgetTotal] = useState(() => Number(localStorage.getItem('app.budgetTotal') || 200));
  const [budgetSpent, setBudgetSpent] = useState(() => Number(localStorage.getItem('app.budgetSpent') || 0));
  const remainingBudget = Math.max(0, budgetTotal - budgetSpent);
  const budgetRatio = Math.min(1, budgetTotal > 0 ? budgetSpent / budgetTotal : 0);
  const budgetBarClasses = budgetRatio < 0.5
    ? 'from-emerald-400 via-green-500 to-emerald-600'
    : budgetRatio < 0.85
      ? 'from-amber-400 via-orange-500 to-amber-600'
      : 'from-red-400 via-red-500 to-rose-600';

  // Grocery list state
  const [groceryList, setGroceryList] = useState(() => {
    try { return JSON.parse(localStorage.getItem('app.groceryList') || '[]'); } catch { return []; }
  });
  const [newGroceryItem, setNewGroceryItem] = useState('');
  const [groceryDragOver, setGroceryDragOver] = useState(false);
  const [groceryAddedBump, setGroceryAddedBump] = useState(false);
  // use shared PRODUCT_CATALOG from src/data/productCatalog
  const CATEGORIES = Array.from(new Set(PRODUCT_CATALOG.map(p => p.category)));

  const searchWrapRef = useRef(null);
  const mobileSearchInputRef = useRef(null);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 8);
      const { scrollTop, scrollHeight, clientHeight } = document.documentElement;
      const h = Math.max(1, scrollHeight - clientHeight);
      setScrollProgress(Math.min(1, Math.max(0, scrollTop / h)));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const dismissed = localStorage.getItem(PROMO_STORAGE_KEY) === "1";
    if (dismissed) setPromoVisible(false);
  }, []);

  useEffect(() => {
    const i = setInterval(() => {
      const left = endsAt - Date.now();
      setTimeLeft(Math.max(0, left));
      if (left <= 0) clearInterval(i);
    }, 1000);
    return () => clearInterval(i);
  }, [endsAt]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  // listen for wishlist updates from other components
  useEffect(() => {
    const handler = () => {
      try { const arr = JSON.parse(localStorage.getItem('wishlist_items') || '[]'); setWishlistCount(arr.length); } catch { setWishlistCount(0); }
    };
    window.addEventListener('wishlist-update', handler);
    // also listen to storage events (other tabs)
    const storageHandler = (ev) => {
      if (ev.key === 'wishlist_items') {
        try { setWishlistCount(JSON.parse(ev.newValue || '[]').length); } catch { setWishlistCount(0); }
      }
      // sync budget values from storage (cross-tab)
      if (ev.key === 'app.budgetTotal') {
        try { setBudgetTotal(Number(ev.newValue || 0)); } catch { /* ignore */ }
      }
      if (ev.key === 'app.budgetSpent') {
        try { setBudgetSpent(Number(ev.newValue || 0)); } catch { /* ignore */ }
      }
    };
    window.addEventListener('storage', storageHandler);
    // listen to in-tab CustomEvent from Dashboard
    const budgetEventHandler = (ev) => {
      try {
        const d = ev.detail || {};
        if (d.budgetTotal !== undefined) setBudgetTotal(Number(d.budgetTotal || 0));
        if (d.budgetSpent !== undefined) setBudgetSpent(Number(d.budgetSpent || 0));
    } catch { /* ignore */ }
    };
    window.addEventListener('budget-updated', budgetEventHandler);
    // listen for grocery updates
    const groceryHandler = (ev) => {
      try {
        const d = ev.detail || {};
        if (d.groceryList !== undefined) setGroceryList(d.groceryList || []);
      } catch { /* ignore */ }
    };
    window.addEventListener('grocery-updated', groceryHandler);
    return () => { window.removeEventListener('wishlist-update', handler); window.removeEventListener('storage', storageHandler); window.removeEventListener('budget-updated', budgetEventHandler); window.removeEventListener('grocery-updated', groceryHandler); };
  }, []);

  useEffect(() => {
    const handler = (e) => {
      if (e.defaultPrevented) return;
      const tag = (e.target?.tagName || "").toLowerCase();
      const isTextInput = ["input", "textarea"].includes(tag);
      if (isTextInput || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "/") {
        e.preventDefault();
        const input = searchWrapRef.current?.querySelector("input, [type='search'], [role='searchbox']");
        if (input) input.focus();
      }
      if (e.key.toLowerCase() === "t") {
        setTheme((prev) => (prev === "dark" ? "light" : "dark"));
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const closePromo = () => {
    setPromoVisible(false);
    localStorage.setItem(PROMO_STORAGE_KEY, "1");
  };

  const _resetPromo = () => {
    const next = Date.now() + PROMO_WINDOW_MS;
    localStorage.setItem(PROMO_ENDS_AT_KEY, String(next));
    // update endsAt and timeLeft by forcing a reload of the stored value
    // endsAt is stored in state only once; we'll update timeLeft directly
    setTimeLeft(next - Date.now());
    setPromoVisible(true);
  };

  const timeParts = useMemo(() => {
    const total = Math.max(0, Math.floor(timeLeft / 1000));
    const d = Math.floor(total / 86400);
    const h = Math.floor((total % 86400) / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return { d, h, m, s };
  }, [timeLeft]);

  // Language persistence handled globally by SettingsProvider

  // Currency persistence handled globally by SettingsProvider

  // delivery/pickup UI removed per request

  useEffect(() => {
    localStorage.setItem('app.budgetTotal', String(budgetTotal));
  }, [budgetTotal]);

  useEffect(() => {
    localStorage.setItem('app.budgetSpent', String(budgetSpent));
  }, [budgetSpent]);

  useEffect(() => {
    localStorage.setItem('app.groceryList', JSON.stringify(groceryList));
  }, [groceryList]);

  // Use translations from global SettingsProvider
  const t = useMemo(() => new Proxy({}, { get: (_, key) => tf(String(key)) }), [tf]);

  const promoProgress = useMemo(() => {
    const elapsed = PROMO_WINDOW_MS - Math.max(0, timeLeft);
    return Math.min(1, Math.max(0, elapsed / PROMO_WINDOW_MS));
  }, [timeLeft]);

  const promoColorClasses = promoProgress < 0.2
    ? 'from-red-400 via-red-500 to-rose-600'
    : promoProgress < 0.5
      ? 'from-amber-400 via-orange-500 to-amber-600'
      : 'from-emerald-400 via-green-500 to-emerald-600';

  const MenuPaper = {
    PaperProps: {
      sx: {
        borderRadius: 2,
        backdropFilter: "blur(10px)",
        WebkitBackdropFilter: "blur(10px)",
        border: "1px solid rgba(255,255,255,0.35)",
        bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(30,41,59,0.9)' : 'rgba(255,255,255,0.9)',
      },
    },
  };

  const markAllRead = () => setNotifications((ns) => ns.map((n) => ({ ...n, read: true })));
  const { notify } = useNotifications();

  const persistGrocery = (next) => {
    try {
      localStorage.setItem('app.groceryList', JSON.stringify(next));
      window.dispatchEvent(new CustomEvent('grocery-updated', { detail: { groceryList: next } }));
    } catch {
      // ignore failures to persist in environments without storage
      void 0;
    }
    return next;
  };

  // (no debug capture hooks)

  // Handle external drops (from ProductItem) onto grocery icon
  const handleGroceryDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    setGroceryDragOver(true);
  };

  const handleGroceryDragEnter = (e) => {
    e.preventDefault();
    setGroceryDragOver(true);
  };

  const handleGroceryDragLeave = () => setGroceryDragOver(false);

  const handleGroceryDrop = (e) => {
    e.preventDefault();
    setGroceryDragOver(false);
    try {
      const txt = e.dataTransfer.getData('text/plain') || e.dataTransfer.getData('application/json');
      if (!txt) return;
      const parsed = JSON.parse(txt);
      // parsed should have at least id and name; price optional
      const productId = parsed.id || parsed.productId || parsed.prodId;
      const name = parsed.name || parsed.title || `Product ${productId}`;
      const estimatedPrice = parsed.price || parsed.estimatedPrice || 0;
      const img = parsed.image || parsed.img || parsed.imageSrc || parsed.thumbnail || parsed.src || null;
      const item = { id: Date.now(), text: name, done: false, qty: 1, estimatedPrice, productId, ...(img ? { img } : {}) };
      setGroceryList((list) => {
        // prevent duplicates by productId when available, otherwise by normalized text
        const matchFn = (i) => (productId && i.productId && String(i.productId) === String(productId)) || (!productId && i.text && String(i.text).trim().toLowerCase() === String(name).trim().toLowerCase());
        const exists = list.some(matchFn);
        if (exists) {
          // merge by incrementing qty
          const next = persistGrocery(list.map((i) => matchFn(i) ? { ...i, qty: (Number(i.qty) || 1) + 1 } : i));
          try { notify(`Increased quantity for ${name} in your grocery list`, 'success'); } catch { }
          setGroceryAddedBump(true);
          setTimeout(() => setGroceryAddedBump(false), 650);
          return next;
        }
        const next = persistGrocery([...list, item]);
        try {
          notify(`Added ${name} to grocery list`, 'success');
        } catch (nerr) {
          // ignore notification failures
        }
        // trigger a small bump animation on the grocery icon
        setGroceryAddedBump(true);
        setTimeout(() => setGroceryAddedBump(false), 650);
        return next;
      });
    } catch (err) {
      // ignore malformed drops
    }
  };

  const _addGrocery = () => {
    const txt = newGroceryItem.trim();
    if (!txt) return;
    // Try to attach a productId when the typed name matches a known product
    const matched = PRODUCT_CATALOG.find(p => p.name.toLowerCase() === txt.toLowerCase());
    const item = { id: Date.now(), text: txt, done: false, qty: 1, estimatedPrice: matched ? matched.price : 0, ...(matched ? { productId: matched.id } : {}) };
    setGroceryList((list) => {
      const matchFn = (i) => (item.productId && i.productId && String(i.productId) === String(item.productId)) || (i.text && String(i.text).trim().toLowerCase() === String(txt).trim().toLowerCase());
      const exists = list.some(matchFn);
      if (exists) {
        const next = persistGrocery(list.map((i) => matchFn(i) ? { ...i, qty: (Number(i.qty) || 1) + 1 } : i));
        try { notify(`Increased quantity for ${txt} in your grocery list`, 'success'); } catch { }
        return next;
      }
      return persistGrocery([...list, item]);
    });
    setNewGroceryItem('');
  };

  // Ensure other components (Dashboard) are reliably notified in case of timing edges
  const _dispatchGroceryUpdated = () => {
    try {
      const latest = JSON.parse(localStorage.getItem('app.groceryList') || '[]');
      window.dispatchEvent(new CustomEvent('grocery-updated', { detail: { groceryList: latest } }));
    } catch (err) {
      // ignore
    }
  };

  const _toggleGrocery = (id) => {
    setGroceryList((list) => {
      const next = persistGrocery(list.map((i) => i.id === id ? { ...i, done: !i.done } : i));
      setTimeout(_dispatchGroceryUpdated, 0);
      return next;
    });
  };

  const _removeGrocery = (id) => {
    setGroceryList((list) => {
      const next = persistGrocery(list.filter((i) => i.id !== id));
      setTimeout(_dispatchGroceryUpdated, 0);
      return next;
    });
  };

  const _clearChecked = () => {
    setGroceryList((list) => {
      const next = persistGrocery(list.filter((i) => !i.done));
      setTimeout(_dispatchGroceryUpdated, 0);
      return next;
    });
  };

  const _updateGrocery = (id, patch) => {
    setGroceryList((list) => {
      const next = persistGrocery(list.map((i) => i.id === id ? { ...i, ...patch } : i));
      setTimeout(_dispatchGroceryUpdated, 0);
      return next;
    });
  };

  return (
    <header className="relative">
      {/* Accent bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-emerald-400 via-green-500 to-emerald-600" />

      {/* Top Strip (promo) */}
      {promoVisible && (
        <div className="top-strip relative border-b border-black/10 bg-gradient-to-r from-amber-100 via-emerald-50 to-emerald-100 dark:from-slate-800/70 dark:via-slate-800/50 dark:to-slate-800/70">
          <div className="container">
            <div className="flex items-center justify-between py-2">
              <div className="flex items-center gap-2 text-sm font-medium text-gray-800 dark:text-gray-100">
                <RiMegaphoneLine className="text-emerald-600 dark:text-emerald-400" />
                <p>{t.promo}</p>
                <Divider orientation="vertical" flexItem className="!mx-2 !border-gray-300" />
                <p className="text-xs font-semibold text-gray-700 dark:text-gray-200">
                  {t.endsIn}: {timeParts.d},{String(timeParts.h).padStart(2, "0")},{String(timeParts.m).padStart(2, "0")},{String(timeParts.s).padStart(2, "0")}
                </p>
              </div>

              <div className="flex items-center gap-2">
                {/* Language */}
                <div>
                  <button
                    onClick={(_e) => setLangAnchor(_e.currentTarget)}
                    className="rounded-md px-2 py-1 text-sm font-semibold text-gray-800 dark:text-gray-100 hover:bg-white/60 dark:hover:bg-white/10"
                  >
                    {String(language).toUpperCase()}
                  </button>
                  <Menu anchorEl={langAnchor} open={Boolean(langAnchor)} onClose={() => setLangAnchor(null)} {...MenuPaper}>
                    {[
                      ["en", "English 🇺🇸"],
                      ["es", "Español 🇪🇸"],
                      ["fr", "Français 🇫🇷"],
                      ["de", "Deutsch 🇩🇪"],
                      ["fil", "Filipino 🇵🇭"],
                    ].map(([code, label]) => (
                      <MenuItem
                        key={code}
                        selected={language === code}
                        onClick={() => {
                          setLanguage(code);
                          setLangAnchor(null);
                        }}
                      >
                        {label}
                      </MenuItem>
                    ))}
                  </Menu>
                </div>

                {/* Currency */}
                <div>
                  <button
                    onClick={(_e) => setCurrAnchor(_e.currentTarget)}
                    className="rounded-md px-2 py-1 text-sm font-semibold text-gray-800 dark:text-gray-100 hover:bg-white/60 dark:hover:bg-white/10"
                  >
                    {currency}
                  </button>
                  <Menu anchorEl={currAnchor} open={Boolean(currAnchor)} onClose={() => setCurrAnchor(null)} {...MenuPaper}>
                    {["PHP", "USD", "EUR", "GBP", "JPY"].map((c) => (
                      <MenuItem
                        key={c}
                        selected={currency === c}
                        onClick={() => {
                          setCurrency(c);
                          setCurrAnchor(null);
                        }}
                      >
                        {c}
                      </MenuItem>
                    ))}
                  </Menu>
                </div>

                <Tooltip title="Dismiss">
                    <IconButton aria-label="Close promotion" size="small" onClick={closePromo} className="text-gray-800 dark:text-gray-100">
                    <IoCloseSharp />
                  </IconButton>
                </Tooltip>
              </div>
            </div>
          </div>

          {/* Promo time progress bar */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1">
            <div className="h-full w-full bg-black/10 dark:bg-white/10">
              <div
                className={["h-full bg-gradient-to-r", promoColorClasses].join(" ")}
                style={{ width: `${promoProgress * 100}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Main Header */}
      <div
        className={[
          "sticky top-0 z-40 border-b border-gray-200/60 backdrop-blur transition-all",
          scrolled ? "bg-white/70 shadow-md dark:bg-slate-800/60" : "bg-white/40 dark:bg-slate-800/40",
        ].join(" ")}
        role="banner"
      >
        <div className="container">
          <div className={["flex items-center justify-between gap-2 md:gap-4", scrolled ? "py-2" : "py-3"].join(" ")}>
            {/* Logo */}
            <div className="col1 flex-shrink-0 min-w-[60px] sm:min-w-[120px]">
              <Link to={"/"} className="inline-flex items-center gap-2">
                <img src="/logo.png" alt="Logo" className={[scrolled ? "h-10 sm:h-12" : "h-12 sm:h-16", "w-auto object-contain transition-all"].join(" ")} />
              </Link>
            </div>

            {/* Search and delivery toggle */}
            <div ref={searchWrapRef} className="col2 flex-1 min-w-0 max-w-[720px] px-2">
              <div className="relative w-full rounded-xl p-[1.5px] sm:bg-gradient-to-r sm:from-emerald-400 sm:to-green-600">
                {/* Desktop search: hidden on small screens */}
                <div className="hidden sm:block rounded-[10px] bg-white/80 p-0.5 backdrop-blur dark:bg-white/10">
                  <Search />
                </div>
                {/* Mobile search icon: visible on small screens - opens Dialog */}
                <div className="sm:hidden flex items-center">
                  <Tooltip title="Search">
                    <IconButton aria-label="Open search" onClick={() => setMobileSearchOpen(true)} className="text-gray-800 dark:text-gray-100 p-1" size="large" sx={{ width: 48, height: 48 }}>
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ display: 'block' }}>
                        <path d="M21 21l-4.35-4.35" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                        <path d="M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                    </IconButton>
                  </Tooltip>
                </div>
              </div>
              {/* Delivery / Pickup controls removed per request */}
            </div>

            {/* Right actions */}
            <div className="col3 flex-shrink-0 flex items-center justify-end pl-2 md:pl-4">
              {/* Prevent wrapping: collapse less-important icons on small screens */}
              <ul className="flex items-center justify-end gap-2 md:gap-3 w-full flex-nowrap">
                {/* Theme toggle */}
                <li>
                  <Tooltip title={`Toggle ${theme === "dark" ? "light" : "dark"} theme (T)`}>
                    <IconButton aria-label="Toggle theme" onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))} className="text-gray-800 dark:text-gray-100">
                      {theme === "dark" ? <LuSun /> : <LuMoon />}
                    </IconButton>
                  </Tooltip>
                </li>

                {/* Notifications */}
                <li>
                  <Tooltip title={t.notifications}>
                    <IconButton onClick={(_e) => setNotifAnchor(_e.currentTarget)} className="text-gray-800 dark:text-gray-100">
                      <Badge color="error" variant={unreadCount ? "standard" : "dot"} badgeContent={unreadCount || 0}>
                        <FiBell />
                      </Badge>
                    </IconButton>
                  </Tooltip>
                  <Menu anchorEl={notifAnchor} open={Boolean(notifAnchor)} onClose={() => setNotifAnchor(null)} {...MenuPaper}>
                      <div className="flex items-center justify-between px-3 py-2 text-sm font-semibold text-gray-700 dark:text-gray-200">
                      <span>{t.notifications}</span>
                      <button className="text-emerald-600 hover:underline" onClick={() => { markAllRead(); setNotifAnchor(null); }}>{t.markAll}</button>
                    </div>
                    <Divider />
                    {notifications.map((n) => (
                      <MenuItem key={n.id} onClick={() => setNotifAnchor(null)}>
                        <span className={["mr-2 mt-0.5 inline-block h-2 w-2 rounded-full", n.read ? "bg-gray-300" : "bg-emerald-500"].join(" ")} />
                        <span className="text-sm text-gray-800 dark:text-gray-100">{n.text}</span>
                      </MenuItem>
                    ))}
                  </Menu>
                </li>

                {/* Budget Tracker */}
                <li>
                  <Tooltip title={t.budget}>
                    <IconButton onClick={(_e) => setBudgetAnchor(_e.currentTarget)} className="text-gray-800 dark:text-gray-100">
                      <Badge color="secondary" badgeContent={remainingBudget > 0 ? `${formatCurrency(remainingBudget)}` : 0} max={9999}>
                        <FaPesoSign />
                      </Badge>
                    </IconButton>
                  </Tooltip>
                  <Menu anchorEl={budgetAnchor} open={Boolean(budgetAnchor)} onClose={() => setBudgetAnchor(null)} {...MenuPaper}>
                    <div className="px-4 py-3">
                      <div className="mb-2 flex items-center justify-between text-sm font-semibold text-gray-800 dark:text-gray-100">
                        <span>{t.budget}</span>
                        <span className="text-xs text-gray-500">{t.monthlyBudget}: {formatCurrency(budgetTotal)}</span>
                      </div>
                      <div className="mb-2 text-xs text-gray-600 dark:text-gray-300">
                        {t.spent}: {formatCurrency(budgetSpent)} · {t.remaining}: {formatCurrency(remainingBudget)}
                      </div>
                      <div className="mb-3 h-2 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
                        <div className={["h-full bg-gradient-to-r", budgetBarClasses].join(" ")} style={{ width: `${budgetRatio * 100}%` }} />
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={0}
                          value={budgetTotal}
                          onChange={(e) => setBudgetTotal(Math.max(0, Number(e.target.value)))}
                          className="ml-auto w-24 rounded-md border border-gray-300 bg-white/80 px-2 py-1 text-sm text-gray-800 outline-none focus:ring-2 focus:ring-emerald-400 dark:border-white/10 dark:bg-white/10 dark:text-gray-100"
                        />
                        <MenuItem component={Link} to="/myAccount?tab=dashboard" onClick={() => setBudgetAnchor(null)} sx={{ ml: 1 }}>
                          <div className="w-full text-center font-semibold text-emerald-600">{t.dashboard}</div>
                        </MenuItem>
                      </div>
                    </div>
                  </Menu>
                </li>

                {/* Grocery List */}
                <li onDragEnter={handleGroceryDragEnter} onDragLeave={handleGroceryDragLeave}>
                  <Tooltip title={t.grocery}>
                    {/* Make the grocery icon a valid drop target for dragged products */}
                    <IconButton
                      onClick={(_e) => setGroceryAnchor(_e.currentTarget)}
                      onDragEnter={handleGroceryDragEnter}
                      onDragOver={handleGroceryDragOver}
                      onDrop={handleGroceryDrop}
                      onDragLeave={handleGroceryDragLeave}
                      className={[
                        "text-gray-800 dark:text-gray-100",
                        groceryDragOver ? "ring-2 ring-emerald-400/80 shadow-[0_0_12px_rgba(16,185,129,0.28)] animate-pulse" : "",
                        groceryAddedBump ? "transform scale-105 transition-transform duration-200" : "transition-transform duration-150"
                      ].join(' ')}
                      style={groceryDragOver ? { boxShadow: '0 6px 24px rgba(16,185,129,0.18)' } : undefined}
                    >
                      <Badge color="secondary" badgeContent={groceryList.length}>
                        <FiList />
                      </Badge>
                    </IconButton>
                  </Tooltip>
                  <Menu anchorEl={groceryAnchor} open={Boolean(groceryAnchor)} onClose={() => setGroceryAnchor(null)} {...MenuPaper} sx={{ "& .MuiMenu-paper": { minWidth: 320 } }}>
                    <div className="px-4 py-3">
                      <div className="mb-2 text-sm font-semibold text-gray-800 dark:text-gray-100">{t.grocery}</div>
                      <div className="max-h-56 overflow-auto pr-1">
                        {/* Show only selected/catalog products in read-only mode */}
                        {(!groceryList || !groceryList.some(i => i.productId)) ? (
                          <div className="py-6 text-center text-sm text-gray-500">{t.emptyList}</div>
                        ) : (
                          groceryList.filter(i => i.productId).map((item) => (
                            <div
                              key={item.id}
                              className="mb-2 flex items-center gap-2 cursor-pointer"
                              role="button"
                              tabIndex={0}
                              onClick={(e) => { e.stopPropagation(); _toggleGrocery(item.id); }}
                              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); _toggleGrocery(item.id); } }}
                            >
                              <div className="flex items-center justify-center w-4 h-4">
                                <span className={[(item.done ? 'bg-emerald-500' : 'bg-gray-300'), 'inline-block w-3 h-3 rounded-full'].join(' ')} aria-hidden />
                              </div>
                              <div className="flex-1">
                                <div className={[(item.done ? 'line-through text-gray-400' : 'text-gray-800 dark:text-gray-100'), 'text-sm'].join(' ')}>{item.text}</div>
                                <div className="text-xs text-gray-500">{(item.qty || 1)} × {formatCurrency(Number(item.estimatedPrice) || 0)}</div>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                      {/* Make header menu view-only: remove add controls */}
                      {/* Removed category/product picker: header is view-only */}
                      {/* Add a direct link to view the full grocery list in Dashboard */}
                      <div className="mt-2 text-right">
                        <MenuItem component={Link} to="/myAccount?tab=dashboard" onClick={() => setGroceryAnchor(null)} sx={{ display: 'inline-block', ml: 0 }}>
                          <div className="w-full text-center font-semibold text-emerald-600">View grocery list</div>
                        </MenuItem>
                      </div>
                        <div className="mt-3 border-t pt-2">
                        <div className="flex items-center justify-between">
                          <div className="text-sm text-gray-600">{t.total}: <strong>{formatCurrency((groceryList || []).filter(i => i.productId).reduce((s, it) => s + ((Number(it.qty) || 0) * (Number(it.estimatedPrice) || 0)), 0))}</strong></div>
                          <div className="text-xs text-gray-500">{t.syncBudgetHint || ''}</div>
                        </div>
                        {/* Budget status bar synced to budgetTotal & budgetSpent */}
                        <div className="mt-2">
                          <div className="w-full h-3 rounded-full bg-black/10 overflow-hidden">
                            <div className={['h-full bg-gradient-to-r', budgetBarClasses].join(' ')} style={{ width: `${Math.min(100, (Number(budgetSpent) / Math.max(1, Number(budgetTotal))) * 100)}%` }} />
                          </div>
                          <div className="mt-1 text-xs text-gray-500 flex items-center justify-between">
                            <div>{formatCurrency(budgetSpent)} spent</div>
                            <div>{formatCurrency(Math.max(0, Number(budgetTotal) - Number(budgetSpent)))} left</div>
                          </div>
                        </div>
                        </div>
                    </div>
                  </Menu>
                </li>

                {/* Account: only show when logged in */}
                {user && (
                  <li>
                    <Tooltip title={t.account}>
                      <IconButton onClick={(_e) => setAccountAnchor(_e.currentTarget)} className="text-gray-800 dark:text-gray-100">
                        <Avatar src={user.avatar} alt={user.name || user.email} sx={{ width: 40, height: 40, fontSize: 14, bgcolor: '#10b981' }}>{initials}</Avatar>
                      </IconButton>
                    </Tooltip>
                    <Menu anchorEl={accountAnchor} open={Boolean(accountAnchor)} onClose={() => setAccountAnchor(null)} {...MenuPaper}>
                      <div className="px-4 py-2">
                        <div className="font-semibold">{user.name || user.email}</div>
                        {user.username && <div className="text-xs text-gray-500">@{user.username}</div>}
                        <div className="text-xs text-gray-500">{user.email}</div>
                      </div>
                      <Divider />
                      <MenuItem component={Link} to="/myAccount/dashboard" onClick={() => setAccountAnchor(null)}>{t.dashboard}</MenuItem>
                      <MenuItem component={Link} to="/myAccount/profile" onClick={() => setAccountAnchor(null)}>{t.profile}</MenuItem>
                      <MenuItem component={Link} to="/myAccount/purchases" onClick={() => setAccountAnchor(null)}>{t.orders}</MenuItem>
                      <MenuItem component={Link} to="/myAccount/settings" onClick={() => setAccountAnchor(null)}>{t.settings}</MenuItem>
                      <Divider />
                      <MenuItem onClick={async () => { setAccountAnchor(null); try { await logout(); } catch {} ; navigate('/'); }}>{t.logout}</MenuItem>
                    </Menu>
                  </li>
                )}

                { !user && (
                  <li className="hidden md:block list-none">
                    <button onClick={() => setLoginOpen(true)} className="link transition !text-[16px] font-[600]">{t.login}</button>
                    <span className="mx-1 text-gray-400 dark:text-gray-500">|</span>
                    <button onClick={() => setRegisterOpen(true)} className="link transition !text-[16px] font-[600]">{t.register}</button>
                  </li>
                )}

                <li className="hidden sm:list-item">
                  <Tooltip title="Compare">
                    <IconButton aria-label="compare" component={Link} to="/compare" className="text-gray-800 dark:text-gray-100">
                      <StyledBadge badgeContent={4} color="secondary">
                        <IoGitCompareOutline />
                      </StyledBadge>
                    </IconButton>
                  </Tooltip>
                </li>

                <li className="hidden sm:list-item">
                  <Tooltip title="Wishlist">
                    <IconButton aria-label="wishlist" component={Link} to="/myAccount/wishlist" className="text-gray-800 dark:text-gray-100">
                      <StyledBadge badgeContent={wishlistCount} color="secondary">
                        <FaRegHeart />
                      </StyledBadge>
                    </IconButton>
                  </Tooltip>
                </li>

                {/* Cart with preview menu */}
                <li>
                  <Tooltip title="Cart">
                      <IconButton aria-label="cart" onClick={(e) => {
                            if (typeof onOpenCart === 'function') { onOpenCart(); return; }
                            setCartAnchor(e.currentTarget);
                          }} className="text-gray-800 dark:text-gray-100">
                            <StyledBadge badgeContent={cartCount} color="secondary">
                              <MdOutlineShoppingCart />
                            </StyledBadge>
                          </IconButton>
                    </Tooltip>
                  <Menu anchorEl={cartAnchor} open={Boolean(cartAnchor)} onClose={() => setCartAnchor(null)} sx={{ "& .MuiMenu-paper": { minWidth: 280 } }} {...MenuPaper}>
                    <div className="px-3 py-2 text-sm font-semibold text-gray-700 dark:text-gray-200">{t.recently_added}</div>
                    <Divider />
                    {[{ name: "Mango", price: 4.50, img: "https://images.unsplash.com/photo-1542831371-29b0f74f9713?w=64" }, { name: "Salmon", price: 9.90, img: "https://images.unsplash.com/photo-1553621042-f6e147245754?w=64" }].map((p) => (
                      <MenuItem key={p.name} onClick={() => setCartAnchor(null)}>
                        <div className="mr-3 h-8 w-8 overflow-hidden rounded-md bg-gray-200">
                          <img src={p.img} alt={p.name} className="h-full w-full object-cover" />
                        </div>
                        <div className="flex-1">
                          <div className="text-sm font-medium text-gray-800 dark:text-gray-100">{p.name}</div>
                          <div className="text-xs text-gray-500">{formatCurrency(p.price)}</div>
                        </div>
                      </MenuItem>
                    ))}
                    <Divider />
                    <MenuItem component={Link} to="/cart" onClick={() => setCartAnchor(null)}>
                      <div className="w-full text-center font-semibold text-emerald-600">{t.viewCart}</div>
                    </MenuItem>
                    <MenuItem component={Link} to="/checkout" onClick={() => setCartAnchor(null)}>
                      <div className="w-full text-center font-semibold text-white bg-emerald-500 rounded-md py-1">{t.checkout}</div>
                    </MenuItem>
                  </Menu>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <Navigation />

        {/* Scroll progress bar */}
        <div className="pointer-events-none relative h-1">
          <div className="absolute inset-x-0 bottom-0 h-[3px] bg-black/10 dark:bg-white/10">
            <div
              className="h-full bg-gradient-to-r from-emerald-400 via-green-500 to-emerald-600"
              style={{ width: `${scrollProgress * 100}%` }}
            />
          </div>
        </div>
      </div>
      <Dialog open={loginOpen} onClose={() => setLoginOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ m: 0, p: 1 }}>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <IconButton aria-label="Close login" size="small" onClick={() => setLoginOpen(false)}>
              <IoCloseSharp />
            </IconButton>
          </div>
        </DialogTitle>
        <DialogContent>
          <Login onSuccess={() => setLoginOpen(false)} onClose={() => setLoginOpen(false)} onOpenRegister={() => { setLoginOpen(false); setRegisterOpen(true); }} />
        </DialogContent>
      </Dialog>

      {/* Mobile Search Dialog */}
      <Dialog open={mobileSearchOpen} onClose={() => setMobileSearchOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle sx={{ m: 0, p: 1 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div className="fw-semibold">Search</div>
            <IconButton aria-label="Close search" size="small" onClick={() => setMobileSearchOpen(false)}>
              <IoCloseSharp />
            </IconButton>
          </div>
        </DialogTitle>
        <DialogContent>
          <div style={{ paddingTop: 6 }}>
            <Search inputRef={mobileSearchInputRef} />
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={registerOpen} onClose={() => setRegisterOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ m: 0, p: 1 }}>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <IconButton aria-label="Close register" size="small" onClick={() => setRegisterOpen(false)}>
              <IoCloseSharp />
            </IconButton>
          </div>
        </DialogTitle>
          <DialogContent>
          <Register onSuccess={(data) => { setRegisterOpen(false); try { const email = data?.email; if (email) navigate('/verify', { state: { email } }); } catch { } }} onClose={() => setRegisterOpen(false)} />
        </DialogContent>
      </Dialog>
    </header>
  );
};

export default Header;
