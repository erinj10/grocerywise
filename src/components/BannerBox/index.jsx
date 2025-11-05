import React from "react";
import { Link } from "react-router-dom";

// Theme map to keep Tailwind classes static (avoids purge of dynamic class names)
const THEMES = {
  emerald: {
    badge: "bg-emerald-500 text-emerald-950",
    cta: "bg-emerald-400/90 hover:bg-emerald-300 text-emerald-950",
    ring: "ring-emerald-500/20",
    blob1: "from-emerald-500/30",
    blob2: "from-emerald-400/20",
  },
  indigo: {
    badge: "bg-indigo-500 text-indigo-50",
    cta: "bg-indigo-400/90 hover:bg-indigo-300 text-indigo-900",
    ring: "ring-indigo-500/20",
    blob1: "from-indigo-500/30",
    blob2: "from-indigo-400/20",
  },
  amber: {
    badge: "bg-amber-500 text-amber-950",
    cta: "bg-amber-400/90 hover:bg-amber-300 text-amber-900",
    ring: "ring-amber-500/20",
    blob1: "from-amber-500/30",
    blob2: "from-amber-400/20",
  },
  rose: {
    badge: "bg-rose-500 text-rose-50",
    cta: "bg-rose-400/90 hover:bg-rose-300 text-rose-900",
    ring: "ring-rose-500/20",
    blob1: "from-rose-500/30",
    blob2: "from-rose-400/20",
  },
};

const BannerBox = ({
  img,
  title,
  subtitle,
  ctaText,
  to = "/",
  overlay = "from-black/50 via-black/20 to-transparent",
  badge,
  accent = "emerald",
}) => {
  const theme = THEMES[accent] || THEMES.emerald;

  return (
    <div className={`box bannerBox relative overflow-hidden rounded-2xl shadow-2xl group ring-1 ring-white/10 ${theme.ring}`}>
      {/* Image */}
      <img
        src={img}
        loading="lazy"
        decoding="async"
        className="w-full h-[220px] md:h-[280px] lg:h-[320px] object-cover transform-gpu transition-transform duration-700 group-hover:scale-[1.06] group-hover:rotate-[0.25deg]"
        alt={title || "banner"}
      />

      {/* Gradient overlay */}
      <div className={`pointer-events-none absolute inset-0 bg-gradient-to-r ${overlay}`} aria-hidden="true" />

      {/* Decorative blurred blobs */}
      <div className={`pointer-events-none absolute -left-10 -bottom-10 w-40 h-40 rounded-full blur-3xl opacity-70 bg-gradient-to-tr ${theme.blob1} to-transparent`} />
      <div className={`pointer-events-none absolute -right-10 -top-10 w-40 h-40 rounded-full blur-3xl opacity-60 bg-gradient-to-tr ${theme.blob2} to-transparent`} />

      {/* Content layer */}
      <div className="absolute inset-0 z-10 flex items-end md:items-center justify-center p-4 md:p-6">
        {/* Glass card for better readability */}
        <div className="w-full max-w-[92%] md:max-w-[85%] mx-auto">
          {badge && (
            <div className="mb-2">
              <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold shadow-sm backdrop-blur bg-white/10 ${theme.badge}`}>
                {badge}
              </span>
            </div>
          )}

          <div className="rounded-xl backdrop-blur-md bg-white/5 border border-white/10 p-4 md:p-5 shadow-lg">
            {title && (
              <h3 className="text-white text-xl md:text-2xl lg:text-3xl font-extrabold leading-tight drop-shadow-sm">
                {title}
              </h3>
            )}
            {subtitle && (
              <p className="text-white/90 text-xs md:text-sm mt-2 leading-relaxed">
                {subtitle}
              </p>
            )}

            {ctaText && (
              <div className="mt-3 md:mt-4">
                <Link
                  to={to}
                  className={`pointer-events-auto inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold shadow-md border border-white/20 backdrop-blur ${theme.cta}`}
                >
                  <span>{ctaText}</span>
                  <span className="transition-transform duration-300 group-hover:translate-x-0.5">→</span>
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Subtle overlay for hover highlight */}
      <div className="pointer-events-none absolute inset-0 bg-white/0 group-hover:bg-white/5 transition-colors duration-500" aria-hidden="true" />
    </div>
  );
};

export default BannerBox;
