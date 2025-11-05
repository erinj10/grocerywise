import React, { createContext, useContext, useEffect, useMemo, useState } from "react";

// Global settings context for language and currency
// - Persists to localStorage
// - Exposes t(key) for simple i18n and formatCurrency(amount)
// - Updates <html lang> for accessibility and SEO

const STORAGE_KEY = "gw-settings";

const defaultState = {
  language: "en",
  currency: "PHP",
};

const languages = [
  { code: "en", label: "English" },
  { code: "es", label: "Español" },
  { code: "fr", label: "Français" },
  { code: "de", label: "Deutsch" },
  { code: "fil", label: "Filipino" },
];

const currencies = [
  { code: "PHP", label: "PHP ₱" },
  { code: "USD", label: "USD $" },
  { code: "EUR", label: "EUR €" },
  { code: "GBP", label: "GBP £" },
  { code: "JPY", label: "JPY ¥" },
];

// Basic demo conversion rates (from PHP to target)
const conversionRates = {
  // 1 PHP equals X target currency
  PHP: 1,
  USD: 0.0176,
  EUR: 0.0163,
  GBP: 0.0138,
  JPY: 2.78,
};

const localeByLanguage = {
  en: "en-US",
  es: "es-ES",
  fr: "fr-FR",
  de: "de-DE",
  fil: "fil-PH",
};

const dictionaries = {
  en: {
    // Buttons / product
    add_to_cart: "Add to cart",
    unavailable: "Unavailable",
    // Home / sections
    popular_products: "Popular Products",
    featured_products: "Recommend Products",
    trending_now: "Trending now",
    latest_from_blog: "Latest from the Blog",
    limited_time: "Limited time",
    shop_deals: "Shop deals",
    // Footer
    contact: "Contact",
    customer_service: "Customer Service",
    about_grocerywise: "About GroceryWise",
    follow_us: "Follow us",
    newsletter_heading: "Get fresh deals in your inbox",
    newsletter_subtext: "Weekly updates on discounts and seasonal picks.",
    language_label: "Language",
    currency_label: "Currency",
    back_to_top: "Back to top",
    // Header
    promo: "Get up to 50% off on selected items – limited time only",
    endsIn: "Ends in",
    login: "Login",
    register: "Register",
    account: "Account",
    dashboard: "Dashboard",
    profile: "Profile",
    orders: "Orders",
    settings: "Settings",
    logout: "Logout",
    viewCart: "View cart",
    checkout: "Checkout",
    notifications: "Notifications",
    markAll: "Mark all as read",
    budget: "Budget",
    monthlyBudget: "Monthly budget",
    spent: "Spent",
    remaining: "Remaining",
    resetSpent: "Reset spent",
    grocery: "Grocery List",
    addItem: "Add item",
    clearChecked: "Clear checked",
    emptyList: "Your list is empty",
    delivery: "Delivery",
    pickup: "Pickup",
    recently_added: "Recently added",
  },
  es: {
    add_to_cart: "Añadir al carrito",
    unavailable: "No disponible",
    popular_products: "Productos Populares",
    featured_products: "Productos Destacados",
    trending_now: "Tendencias",
    latest_from_blog: "Lo último del Blog",
    limited_time: "Tiempo limitado",
    shop_deals: "Ver ofertas",
    // Footer
    contact: "Contacto",
    customer_service: "Atención al Cliente",
    about_grocerywise: "Acerca de GroceryWise",
    follow_us: "Síguenos",
    newsletter_heading: "Recibe ofertas en tu correo",
    newsletter_subtext: "Actualizaciones semanales y promociones de temporada.",
    language_label: "Idioma",
    currency_label: "Moneda",
    back_to_top: "Volver arriba",
    // Header
    promo: "Obtén hasta 50% de descuento en artículos seleccionados – por tiempo limitado",
    endsIn: "Termina en",
    login: "Iniciar sesión",
    register: "Registrarse",
    account: "Cuenta",
    dashboard: "Panel",
    profile: "Perfil",
    orders: "Pedidos",
    settings: "Ajustes",
    logout: "Salir",
    viewCart: "Ver carrito",
    checkout: "Pagar",
    notifications: "Notificaciones",
    markAll: "Marcar todo leído",
    budget: "Presupuesto",
    monthlyBudget: "Presupuesto mensual",
    spent: "Gastado",
    remaining: "Restante",
    resetSpent: "Restablecer gasto",
    grocery: "Lista de compras",
    addItem: "Agregar",
    clearChecked: "Limpiar marcados",
    emptyList: "Tu lista está vacía",
    delivery: "Entrega",
    pickup: "Recogida",
    recently_added: "Añadido recientemente",
  },
  fr: {
    add_to_cart: "Ajouter au panier",
    unavailable: "Indisponible",
    popular_products: "Produits Populaires",
    featured_products: "Produits Vedettes",
    trending_now: "Tendance",
    latest_from_blog: "Derniers articles du blog",
    limited_time: "Offre limitée",
    shop_deals: "Voir les offres",
    // Footer
    contact: "Contact",
    customer_service: "Service Client",
    about_grocerywise: "À propos de GroceryWise",
    follow_us: "Suivez-nous",
    newsletter_heading: "Recevez des offres par email",
    newsletter_subtext: "Mises à jour hebdomadaires et offres de saison.",
    language_label: "Langue",
    currency_label: "Devise",
    back_to_top: "Haut de page",
    // Header
    promo: "Jusqu'à 50% de réduction sur une sélection – offre limitée",
    endsIn: "Se termine dans",
    login: "Connexion",
    register: "Créer un compte",
    account: "Compte",
    dashboard: "Tableau de bord",
    profile: "Profil",
    orders: "Commandes",
    settings: "Paramètres",
    logout: "Déconnexion",
    viewCart: "Voir le panier",
    checkout: "Commander",
    notifications: "Notifications",
    markAll: "Tout marquer comme lu",
    budget: "Budget",
    monthlyBudget: "Budget mensuel",
    spent: "Dépensé",
    remaining: "Restant",
    resetSpent: "Réinitialiser",
    grocery: "Liste de courses",
    addItem: "Ajouter",
    clearChecked: "Effacer cochés",
    emptyList: "Votre liste est vide",
    delivery: "Livraison",
    pickup: "Retrait",
    recently_added: "Récemment ajoutés",
  },
  de: {
    add_to_cart: "In den Warenkorb",
    unavailable: "Nicht verfügbar",
    popular_products: "Beliebte Produkte",
    featured_products: "Empfohlene Produkte",
    trending_now: "Im Trend",
    latest_from_blog: "Neu im Blog",
    limited_time: "Begrenzte Zeit",
    shop_deals: "Angebote ansehen",
    // Footer
    contact: "Kontakt",
    customer_service: "Kundenservice",
    about_grocerywise: "Über GroceryWise",
    follow_us: "Folge uns",
    newsletter_heading: "Angebote per E‑Mail erhalten",
    newsletter_subtext: "Wöchentliche Updates und saisonale Angebote.",
    language_label: "Sprache",
    currency_label: "Währung",
    back_to_top: "Nach oben",
    // Header
    promo: "Bis zu 50% Rabatt auf ausgewählte Artikel – nur für kurze Zeit",
    endsIn: "Endet in",
    login: "Anmelden",
    register: "Registrieren",
    account: "Konto",
    dashboard: "Übersicht",
    profile: "Profil",
    orders: "Bestellungen",
    settings: "Einstellungen",
    logout: "Abmelden",
    viewCart: "Warenkorb",
    checkout: "Zur Kasse",
    notifications: "Benachrichtigungen",
    markAll: "Alle als gelesen markieren",
    budget: "Budget",
    monthlyBudget: "Monatsbudget",
    spent: "Ausgegeben",
    remaining: "Verbleibend",
    resetSpent: "Zurücksetzen",
    grocery: "Einkaufsliste",
    addItem: "Hinzufügen",
    clearChecked: "Gekennzeichnete löschen",
    emptyList: "Ihre Liste ist leer",
    delivery: "Lieferung",
    pickup: "Abholung",
    recently_added: "Kürzlich hinzugefügt",
  },
  fil: {
    add_to_cart: "Idagdag sa Cart",
    unavailable: "Hindi available",
    popular_products: "Mga Sikat na Produkto",
    featured_products: "Mga Itinampok na Produkto",
    trending_now: "Uso ngayon",
    latest_from_blog: "Pinakabago mula sa Blog",
    limited_time: "Limitadong oras",
    shop_deals: "Mga deal",
    // Footer
    contact: "Kontak",
    customer_service: "Serbisyo sa Customer",
    about_grocerywise: "Tungkol sa GroceryWise",
    follow_us: "Sundan kami",
    newsletter_heading: "Tumanggap ng mga bagong deal sa iyong inbox",
    newsletter_subtext: "Lingguhang updates sa diskwento at pana-panahong produkto.",
    language_label: "Wika",
    currency_label: "Salapi",
    back_to_top: "Bumalik sa itaas",
    // Header
    promo: "Hanggang 50% diskwento sa piling items – limitado lang",
    endsIn: "Matatapos sa",
    login: "Mag-login",
    register: "Magrehistro",
    account: "Account",
    dashboard: "Dashboard",
    profile: "Profile",
    orders: "Mga Order",
    settings: "Mga Setting",
    logout: "Mag-logout",
    viewCart: "Tingnan ang cart",
    checkout: "Mag-checkout",
    notifications: "Notipikasyon",
    markAll: "Markahan lahat na nabasa",
    budget: "Badyet",
    monthlyBudget: "Buwanang badyet",
    spent: "Nagastos",
    remaining: "Natitira",
    resetSpent: "I-reset ang nagastos",
    grocery: "Listahan ng Grocery",
    addItem: "Magdagdag",
    clearChecked: "Tanggalin ang naka-check",
    emptyList: "Walang laman ang listahan",
    delivery: "Paghahatid",
    pickup: "Pick-up",
    recently_added: "Kamakailan lang naidagdag",
  },
};

const SettingsContext = createContext({});

export const SettingsProvider = ({ children }) => {
  const [language, setLanguage] = useState(defaultState.language);
  const [currency, setCurrency] = useState(defaultState.currency);

  // Load persisted
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved.language) setLanguage(saved.language);
        if (saved.currency) setCurrency(saved.currency);
      }
    } catch (_) {}
  }, []);

  // Persist + reflect to <html lang>
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ language, currency })
      );
    } catch (_) {}

    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("lang", language);
    }
  }, [language, currency]);

  const t = useMemo(() => {
    const dict = dictionaries[language] || dictionaries.en;
    return (key) => dict[key] || dictionaries.en[key] || key;
  }, [language]);

  const formatCurrency = useMemo(() => {
    return (amount) => {
      const rate = conversionRates[currency] ?? 1;
      const converted = Number(amount || 0) * rate;
      const locale = localeByLanguage[language] || "en-US";
      try {
        return new Intl.NumberFormat(locale, {
          style: "currency",
          currency,
          maximumFractionDigits: 2,
        }).format(converted);
      } catch (e) {
        // Fallback
        return `${currency} ${converted.toFixed(2)}`;
      }
    };
  }, [currency, language]);

  const value = useMemo(
    () => ({
      language,
      setLanguage,
      currency,
      setCurrency,
      languages,
      currencies,
      t,
      formatCurrency,
    }),
    [language, currency, t, formatCurrency]
  );

  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  );
};

export const useSettings = () => useContext(SettingsContext);
