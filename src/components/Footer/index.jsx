import React, { useMemo, useState } from "react";
import {
  FiFacebook,
  FiInstagram,
  FiTwitter,
  FiYoutube,
  FiMail,
  FiPhone,
  FiMapPin,
  FiSend,
  FiGlobe,
  FiCreditCard,
  FiShield,
  FiArrowUp,
} from "react-icons/fi";
import { useSettings } from "../../context/SettingsContext.jsx";

/*
  GroceryWise Footer (global-aware)
  - Uses global SettingsProvider for language & currency
  - Improved visibility for selectors on dark background
  - Translates visible labels using t()
  - Newsletter: validation + localStorage persistence (demo)
*/

const NEWSLETTER_KEY = "gw-newsletter-emails";

const Footer = () => {
  const year = useMemo(() => new Date().getFullYear(), []);

  // Global settings
  const {
    language,
    setLanguage,
    languages,
    currency,
    setCurrency,
    currencies,
    t,
  } = useSettings();

  // Newsletter state
  const [email, setEmail] = useState("");
  const [subscribing, setSubscribing] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const handleSubscribe = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");

    const isValid = /\S+@\S+\.\S+/.test(email);
    if (!isValid) {
      setError("Please enter a valid email address.");
      return;
    }

    setSubscribing(true);
    try {
      // Fake async request + persist to localStorage for demo
      await new Promise((r) => setTimeout(r, 700));
      const existing = JSON.parse(localStorage.getItem(NEWSLETTER_KEY) || "[]");
      if (!existing.includes(email)) existing.push(email);
      localStorage.setItem(NEWSLETTER_KEY, JSON.stringify(existing));
      setMessage("Subscribed! Watch your inbox for fresh deals.");
      setEmail("");
    } catch (_) {
      setError("Something went wrong. Please try again.");
    } finally {
      setSubscribing(false);
    }
  };

  const scrollTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <footer className="relative mt-10 bg-gradient-to-b from-gray-900 to-slate-900 text-gray-200">
      {/* Decorative top border */}
      <div className="h-1 w-full bg-gradient-to-r from-emerald-500 via-green-400 to-emerald-500" />

      <div className="container py-10">
        {/* Top: Brand + Trust badges */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 mb-8">
          <div className="flex items-center gap-3">
            <img src="/logo.png" alt="GroceryWise" className="w-10 h-10 rounded" />
            <div>
              <p className="text-[18px] font-extrabold leading-none">GroceryWise</p>
              <p className="text-sm text-gray-400">Smarter groceries. Happier kitchens.</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-sm">
            <div className="flex items-center gap-2 bg-white/5 rounded-full px-3 py-1">
              <FiShield className="text-emerald-400" />
              <span>Secure Checkout</span>
            </div>
            <div className="flex items-center gap-2 bg-white/5 rounded-full px-3 py-1">
              <FiCreditCard className="text-emerald-400" />
              <span>Multiple Payment Options</span>
            </div>
            <div className="flex items-center gap-2 bg-white/5 rounded-full px-3 py-1">
              <FiGlobe className="text-emerald-400" />
              <span>Nationwide Delivery</span>
            </div>
          </div>
        </div>

        {/* Middle: Columns */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Column 1: Contact + Store Info */}
          <div>
            <h4 className="text-white font-bold text-sm tracking-wider uppercase mb-4">{t('contact')}</h4>
            <ul className="space-y-3 text-sm">
              <li className="flex items-start gap-3">
                <FiPhone className="mt-0.5 text-emerald-400" />
                <span>
                  +1 (555) 123-4567
                  <span className="block text-gray-400">Mon–Fri, 9:00–18:00</span>
                </span>
              </li>
              <li className="flex items-start gap-3">
                <FiMail className="mt-0.5 text-emerald-400" />
                <a href="mailto:support@grocerywise.com" className="hover:text-emerald-300">support@grocerywise.com</a>
              </li>
              <li className="flex items-start gap-3">
                <FiMapPin className="mt-0.5 text-emerald-400" />
                <span>220 Market St, Suite 12, San Francisco, CA</span>
              </li>
            </ul>
          </div>

          {/* Column 2: Customer Service */}
          <div>
            <h4 className="text-white font-bold text-sm tracking-wider uppercase mb-4">{t('customer_service')}</h4>
            <ul className="space-y-2 text-sm text-gray-300">
              <li><a className="hover:text-emerald-300" href="#">Help Center</a></li>
              <li><a className="hover:text-emerald-300" href="#">Shipping & Delivery</a></li>
              <li><a className="hover:text-emerald-300" href="#">Returns & Refunds</a></li>
              <li><a className="hover:text-emerald-300" href="#">Order Tracking</a></li>
              <li><a className="hover:text-emerald-300" href="#">FAQs</a></li>
              <li><a className="hover:text-emerald-300" href="#">Contact Us</a></li>
            </ul>
          </div>

          {/* Column 3: About */}
          <div>
            <h4 className="text-white font-bold text-sm tracking-wider uppercase mb-4">{t('about_grocerywise')}</h4>
            <ul className="space-y-2 text-sm text-gray-300">
              <li><a className="hover:text-emerald-300" href="#">Our Story</a></li>
              <li><a className="hover:text-emerald-300" href="#">Careers</a></li>
              <li><a className="hover:text-emerald-300" href="#">Sustainability</a></li>
              <li><a className="hover:text-emerald-300" href="#">Press</a></li>
              <li><a className="hover:text-emerald-300" href="#">Affiliate Program</a></li>
              <li><a className="hover:text-emerald-300" href="#">Investor Relations</a></li>
            </ul>
          </div>

          {/* Column 4: Newsletter + Social */}
          <div>
            <h4 className="text-white font-bold text-sm tracking-wider uppercase mb-4">{t('follow_us')}</h4>
            <div className="flex items-center gap-3 mb-5">
              <a
                href="https://facebook.com"
                target="_blank"
                rel="noreferrer"
                aria-label="Facebook"
                className="p-2 rounded-full bg-white/5 hover:bg-white/10 transition"
              >
                <FiFacebook />
              </a>
              <a
                href="https://instagram.com"
                target="_blank"
                rel="noreferrer"
                aria-label="Instagram"
                className="p-2 rounded-full bg-white/5 hover:bg-white/10 transition"
              >
                <FiInstagram />
              </a>
              <a
                href="https://twitter.com"
                target="_blank"
                rel="noreferrer"
                aria-label="Twitter"
                className="p-2 rounded-full bg-white/5 hover:bg-white/10 transition"
              >
                <FiTwitter />
              </a>
              <a
                href="https://youtube.com"
                target="_blank"
                rel="noreferrer"
                aria-label="YouTube"
                className="p-2 rounded-full bg-white/5 hover:bg-white/10 transition"
              >
                <FiYoutube />
              </a>
            </div>

            <h5 className="text-white font-semibold mb-2">{t('newsletter_heading')}</h5>
            <p className="text-sm text-gray-400 mb-3">{t('newsletter_subtext')}</p>
            <form onSubmit={handleSubscribe} className="flex items-center gap-2">
              <label htmlFor="newsletter-email" className="sr-only">Email</label>
              <input
                id="newsletter-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                className="flex-1 rounded-lg bg-white/5 text-white placeholder:text-gray-400 px-3 py-2 border border-white/10 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                required
              />
              <button
                type="submit"
                disabled={subscribing}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-2 font-semibold disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <FiSend />
                {subscribing ? "Sending..." : "Subscribe"}
              </button>
            </form>
            <div className="min-h-[24px] mt-2 text-sm" aria-live="polite">
              {error && <span className="text-red-400">{error}</span>}
              {!error && message && <span className="text-emerald-400">{message}</span>}
            </div>
          </div>
        </div>

        {/* Bottom: Preferences & Legal */}
        <div className="mt-8 pt-6 border-t border-white/10 flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          {/* Preferences */}
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <div className="flex items-center gap-2">
              <FiGlobe className="text-emerald-400" />
              <div className="relative">
                <label className="sr-only" htmlFor="footer-lang">{t('language_label')}</label>
                <select
                  id="footer-lang"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="appearance-none pr-8 bg-white/10 text-white border border-white/20 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-inner"
                  aria-label={t('language_label')}
                >
                  {languages.map((l) => (
                    <option key={l.code} value={l.code} className="text-black">
                      {l.label}
                    </option>
                  ))}
                </select>
                <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-gray-300">▾</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <FiCreditCard className="text-emerald-400" />
              <div className="relative">
                <label className="sr-only" htmlFor="footer-currency">{t('currency_label')}</label>
                <select
                  id="footer-currency"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="appearance-none pr-8 bg-white/10 text-white border border-white/20 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-inner"
                  aria-label={t('currency_label')}
                >
                  {currencies.map((c) => (
                    <option key={c.code} value={c.code} className="text-black">
                      {c.label}
                    </option>
                  ))}
                </select>
                <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-gray-300">▾</span>
              </div>
            </div>
          </div>

          {/* Legal & back to top */}
          <div className="flex flex-col-reverse gap-3 md:flex-row md:items-center md:gap-6">
            <p className="text-sm text-gray-400">
              © {year} GroceryWise. All rights reserved. <a href="#" className="hover:text-emerald-300">Privacy Policy</a> · <a href="#" className="hover:text-emerald-300">Terms</a> · <a href="#" className="hover:text-emerald-300">Cookies</a>
            </p>
            <button
              type="button"
              onClick={scrollTop}
              className="self-start inline-flex items-center gap-2 rounded-full bg-white/10 hover:bg-white/15 px-3 py-1.5 text-sm"
              aria-label={t('back_to_top')}
            >
              <FiArrowUp /> {t('back_to_top')}
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
