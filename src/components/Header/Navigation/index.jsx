import React, { useEffect, useMemo, useRef, useState } from "react";
import Button from "@mui/material/Button";
import { RiMenu2Fill } from "react-icons/ri";
import { LiaAngleDownSolid } from "react-icons/lia";
import { Link, useLocation } from "react-router-dom";
import CategoryPanel from "./CategoryPanel";

import "./style.css";

// Base nav definitions use stable slugs for routing
const itemsDef = [
  /*{ slug: "Home", badge: null },
  { slug: "Meat", badge: null },
  { slug: "Vegetable", badge: "New" },
  { slug: "Snacks", badge: "Hot" },
  { slug: "Condiments", badge: null },
  { slug: "Seafood", badge: null },
  { slug: "Dairy", badge: null },
  { slug: "Drinks", badge: "-10%" },
  { slug: "Canned foods", badge: null },
   */
];

const i18n = {
  EN: {
    shopBy: "Shop By Categories",
    labels: {
      "Home": "Home",
      "Meat": "Meat",
      "Vegetable": "Vegetable",
      "Snacks": "Snacks",
      "Condiments": "Condiments",
      "Seafood": "Seafood",
      "Dairy": "Dairy",
      "Drinks": "Drinks",
      "Canned foods": "Canned foods",
    },
    badges: { New: "New", Hot: "Hot" },
  },
  ES: {
    shopBy: "Comprar por categorías",
    labels: {
      "Home": "Inicio",
      "Meat": "Carne",
      "Vegetable": "Vegetales",
      "Snacks": "Snacks",
      "Condiments": "Condimentos",
      "Seafood": "Mariscos",
      "Dairy": "Lácteos",
      "Drinks": "Bebidas",
      "Canned foods": "Enlatados",
    },
    badges: { New: "Nuevo", Hot: "Hot" },
  },
  FR: {
    shopBy: "Acheter par catégories",
    labels: {
      "Home": "Accueil",
      "Meat": "Viande",
      "Vegetable": "Légumes",
      "Snacks": "Snacks",
      "Condiments": "Condiments",
      "Seafood": "Fruits de mer",
      "Dairy": "Produits laitiers",
      "Drinks": "Boissons",
      "Canned foods": "Conserves",
    },
    badges: { New: "Nouveau", Hot: "Hot" },
  },
  DE: {
    shopBy: "Nach Kategorien einkaufen",
    labels: {
      "Home": "Startseite",
      "Meat": "Fleisch",
      "Vegetable": "Gemüse",
      "Snacks": "Snacks",
      "Condiments": "Gewürze",
      "Seafood": "Meeresfrüchte",
      "Dairy": "Molkereiprodukte",
      "Drinks": "Getränke",
      "Canned foods": "Konserven",
    },
    badges: { New: "Neu", Hot: "Hot" },
  },
  FIL: {
    shopBy: "Mamili ayon sa Kategorya",
    labels: {
      "Home": "Bahay",
      "Meat": "Karne",
      "Vegetable": "Gulay",
      "Snacks": "Meryenda",
      "Condiments": "Pampalasa",
      "Seafood": "Seafood",
      "Dairy": "Gatasan",
      "Drinks": "Inumin",
      "Canned foods": "De–lata",
    },
    badges: { New: "Bago", Hot: "Hot" },
  },
};

const getToFor = (slug) => {
  if (slug.toLowerCase() === "home") return "/";
  return `/?category=${encodeURIComponent(slug)}`;
};

const Navigation = () => {
  const [isOpenCatPanel, setIsOpenCatPanel] = useState(false);
  const navRefs = useRef([]);
  const location = useLocation();

  // language synced with <html lang> or localStorage('app.language')
  const [language, setLanguage] = useState(() => {
    const fromHtml = (document.documentElement.getAttribute('lang') || 'EN').toUpperCase();
    return localStorage.getItem('app.language') || fromHtml || 'EN';
  });

  // Observe <html lang> attribute changes and storage updates
  useEffect(() => {
    const observer = new MutationObserver(() => {
      const lang = (document.documentElement.getAttribute('lang') || 'EN').toUpperCase();
      setLanguage(lang);
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

    const onStorage = (e) => {
      if (e.key === 'app.language') {
        setLanguage((e.newValue || 'EN').toUpperCase());
      }
    };
    window.addEventListener('storage', onStorage);

    return () => {
      observer.disconnect();
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const dict = i18n[language] || i18n.EN;

  const items = useMemo(() => {
    return itemsDef.map((it) => ({
      slug: it.slug,
      label: dict.labels[it.slug] || it.slug,
      badge: it.badge === 'New' ? dict.badges.New : it.badge === 'Hot' ? dict.badges.Hot : it.badge,
    }));
  }, [dict]);

  const [isOpen, setIsOpen] = useState(false);

  const toggleCategoryPanel = (open) => () => {
    setIsOpenCatPanel(open);
  };

  // Determine active item from URL (using slug)
  const activeIndex = useMemo(() => {
    if (location.pathname === "/") {
      const params = new URLSearchParams(location.search);
      const cat = params.get("category");
      if (!cat) return 0; // Home
      const idx = itemsDef.findIndex((i) => i.slug.toLowerCase() === cat.toLowerCase());
      return idx >= 0 ? idx : 0;
    }
    // Fallback to Home if different route
    return 0;
  }, [location]);

  // Keyboard navigation across items and panel toggle
  useEffect(() => {
    const handler = (e) => {
      if (e.defaultPrevented) return;
      const tag = (e.target?.tagName || "").toLowerCase();
      const isEditable = tag === "input" || tag === "textarea" || e.target?.isContentEditable;
      if (isEditable) return;
      const key = e.key.toLowerCase();
      // Ctrl+G opens, Esc closes
      if (key === "g" && e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setIsOpenCatPanel(true);
      } else if (key === "escape") {
        setIsOpenCatPanel(false);
      } else if (key === "arrowright" || key === "arrowleft") {
        // Move focus among nav links
        const dir = key === "arrowright" ? 1 : -1;
        const flat = navRefs.current.filter(Boolean);
        if (flat.length === 0) return;
        const currentIndex = Math.max(0, flat.findIndex((el) => el === document.activeElement));
        const nextIndex = (currentIndex + dir + flat.length) % flat.length;
        flat[nextIndex]?.focus();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  return (
    <>
      <nav className="py-2 border-b border-black/10 bg-white/40 backdrop-blur dark:bg-white/10">
        <div className="container flex items-center justify-between gap-6">
          {/* Category Drawer Button */}
          <div className="col_1 w-auto min-w-[80px] sm:min-w-[220px]">
            <Button
              className="!w-full !justify-start !gap-2 !rounded-xl !bg-emerald-500/90 !px-3 !py-2 !text-white hover:!bg-emerald-600 shadow"
              onClick={toggleCategoryPanel(true)}
              aria-expanded={isOpenCatPanel}
              aria-haspopup="dialog"
            >
              <RiMenu2Fill className="text-[20px]" />
              <span className="font-semibold">{dict.shopBy}</span>
              <LiaAngleDownSolid className={`ml-auto text-[15px] transition-transform ${isOpenCatPanel ? "rotate-180" : "rotate-0"}`} />
            </Button>
          </div>

          {/* Navigation (hidden on small screens to avoid overflow) */}
          <div className="col_2 hidden md:block w-[70%] overflow-hidden">
            <ul className="relative flex items-center gap-1">
              {items.map((item, i) => {
                const to = getToFor(item.slug);
                const isActive = i === activeIndex;
                return (
                  <li key={item.slug} className="list-none">
                    <Link
                      to={to}
                      className="group/link relative inline-flex"
                      ref={(el) => (navRefs.current[i] = el)}
                      aria-current={isActive ? "page" : undefined}
                    >
                      <Button
                        className={[
                          "!px-3 !py-1.5 !normal-case !rounded-lg",
                          "!text-gray-800 hover:!text-emerald-600 dark:!text-gray-100",
                          isActive ? "!font-extrabold" : "!font-semibold",
                        ].join(" ")}
                      >
                        <span className="relative">
                          {item.label}
                          {/* Underline indicator */}
                          <span
                            className={[
                              "absolute left-0 -bottom-[6px] h-[3px] rounded-full bg-emerald-500 transition-all",
                              isActive ? "w-full" : "w-0 group-hover/link:w-full",
                            ].join(" ")}
                            aria-hidden
                          />
                        </span>
                        {item.badge && (
                          <span className="ml-2 rounded-full bg-emerald-100 px-2 py-[2px] text-[10px] font-bold text-emerald-700 shadow-sm dark:bg-emerald-500/20 dark:text-emerald-300">
                            {item.badge}
                          </span>
                        )}
                      </Button>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </nav>

      {/* Drawer */}
      <CategoryPanel toggleCategoryPanel={toggleCategoryPanel} isOpenCatPanel={isOpenCatPanel} />
    </>
  );
};

export default Navigation;
