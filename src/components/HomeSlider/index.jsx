import React, { useRef, useState, useEffect } from "react";
import { io as ioClient } from 'socket.io-client';
import { Link } from "react-router-dom";
import { Swiper, SwiperSlide } from "swiper/react";
import "swiper/css";
import "swiper/css/navigation";
import "swiper/css/pagination";

import { Navigation, Pagination, Autoplay, Keyboard, A11y, Parallax } from "swiper/modules";
import { IoPauseCircleOutline, IoPlayCircleOutline } from "react-icons/io5";
import { FiChevronLeft, FiChevronRight } from "react-icons/fi";

const defaultSlides = [
  {
    id: 1,
    image:
      "https://www.shutterstock.com/image-photo/food-collage-various-fresh-fruits-600nw-1891082086.jpg",
    title: "Fresh & Organic",
    subtitle: "Up to 50% off on selected items",
    ctaText: "Shop Fruits",
    ctaTo: "/?category=Fruits",
  },
  {
    id: 2,
    image:
      "https://img.freepik.com/free-vector/flat-design-grocery-store-sale-banner_23-2151074240.jpg?semt=ais_incoming&w=740&q=80",
    title: "Big SALE",
    subtitle: "50% OFF",
    ctaText: "Explore",
    ctaTo: "/?category=Condiments",
  },
  {
    id: 3,
    image: "https://panapesca.com/wp-content/uploads/2022/03/shutterstock_1661871151.jpg",
    title: "Seafood Specials",
    subtitle: "Fresh catch, delivered fast",
    ctaText: "Shop Seafood",
    ctaTo: "/?category=Seafood",
  },
  {
    id: 4,
    image: "https://i.imgur.com/tmqMkga.png",
    title: "Snack Attack",
    subtitle: "Crunchy deals you can't miss",
    ctaText: "Browse Snacks",
    ctaTo: "/?category=Snacks",
  },
  {
    id: 5,
    image:
      "https://media.istockphoto.com/id/1145763223/vector/refreshing-soft-drink-banner-ads.jpg?s=170667a&w=0&k=20&c=bc7C5hpQQusm5CfU-PlNqx_gS0OJv479LWwv6QtdB6M=",
    title: "Drinks & More",
    subtitle: "Quench your thirst for less",
    ctaText: "Shop Drinks",
    ctaTo: "/?category=Drinks",
  },
];


const HomeSlider = () => {
  const swiperRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [progress, setProgress] = useState(0); // 0..1 of elapsed
  const [current, setCurrent] = useState(1);
  const [slides, setSlides] = useState(defaultSlides);

  // load banners from server and subscribe to realtime changes
  useEffect(() => {
    const API_BASE = import.meta.env.VITE_API_URL || '';
    if (!API_BASE) return;
    let mounted = true;

    const fetchBanners = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/banners?active=1`);
        if (!res.ok) return;
        const body = await res.json();
        if (!mounted) return;
        if (body && body.banners) {
          setSlides(body.banners.map(b => ({ id: b._id, image: b.image || '', title: b.title || '', subtitle: b.subtitle || '', ctaText: b.ctaText || '', ctaTo: b.ctaTo || '/' })));
        }
      } catch (e) {
        console.error('HomeSlider: failed to fetch banners', e);
      }
    };

    fetchBanners();

    const socket = ioClient(API_BASE);
    const handler = () => {
      try { fetchBanners(); } catch (e) { console.error(e); }
    };
    socket.on('banners:changed', handler);

    return () => { mounted = false; try { socket.off('banners:changed', handler); socket.close(); } catch (e) {} };
  }, []);

  const prevRef = useRef(null);
  const nextRef = useRef(null);

  const togglePlay = () => {
    const swiper = swiperRef.current;
    if (!swiper) return;
    if (swiper.autoplay?.running) {
      swiper.autoplay.stop();
      setIsPlaying(false);
    } else {
      swiper.autoplay.start();
      setIsPlaying(true);
    }
  };

  return (
    <div className="homeSlider py-6">
      <div className="container">
        <Swiper
          spaceBetween={24}
          slidesPerView={1}
          navigation={{ prevEl: prevRef.current, nextEl: nextRef.current }}
          pagination={{ clickable: true, dynamicBullets: true }}
          autoplay={{ delay: 4500, disableOnInteraction: false, pauseOnMouseEnter: true }}
          loop={true}
          speed={900}
          keyboard={{ enabled: true, onlyInViewport: true }}
          a11y={{ enabled: true }}
          parallax={true}
          modules={[Navigation, Pagination, Autoplay, Keyboard, A11y, Parallax]}
          onSwiper={(swiper) => {
            swiperRef.current = swiper;
            setCurrent((swiper.realIndex ?? 0) + 1);
            // hook up custom navigation once refs are available
            setTimeout(() => {
              if (!prevRef.current || !nextRef.current) return;
              if (swiper.params && swiper.params.navigation) {
                swiper.params.navigation.prevEl = prevRef.current;
                swiper.params.navigation.nextEl = nextRef.current;
                swiper.navigation.destroy();
                swiper.navigation.init();
                swiper.navigation.update();
              }
            });
          }}
          onSlideChange={(swiper) => setCurrent((swiper.realIndex ?? 0) + 1)}
          onAutoplayTimeLeft={(swiper, time, p) => setProgress(1 - p)}
          style={{
            // Swiper CSS variables for quick theming of bullets
            "--swiper-pagination-color": "#22C55E",
            "--swiper-pagination-bullet-inactive-color": "rgba(17,24,39,0.35)",
            "--swiper-pagination-bullet-inactive-opacity": "0.7",
            "--swiper-pagination-bullet-size": "10px",
            "--swiper-pagination-bullet-horizontal-gap": "6px",
          }}
          className="sliderHome relative rounded-[32px] shadow-xl group"
        >
          {/* Custom Navigation Buttons */}
          <button
            ref={prevRef}
            type="button"
            aria-label="Previous slide"
            className="absolute left-3 top-1/2 z-20 -translate-y-1/2 rounded-full bg-white/60 p-2 backdrop-blur-md shadow-md ring-1 ring-white/60 transition md:opacity-0 md:group-hover:opacity-100 hover:bg-emerald-500 hover:text-white hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-emerald-400"
          >
            <span className="grid h-10 w-10 place-items-center">
              <FiChevronLeft className="text-2xl transition-transform group-hover:-translate-x-0.5" />
            </span>
          </button>

          <button
            ref={nextRef}
            type="button"
            aria-label="Next slide"
            className="absolute right-3 top-1/2 z-20 -translate-y-1/2 rounded-full bg-white/60 p-2 backdrop-blur-md shadow-md ring-1 ring-white/60 transition md:opacity-0 md:group-hover:opacity-100 hover:bg-emerald-500 hover:text-white hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-emerald-400"
          >
            <span className="grid h-10 w-10 place-items-center">
              <FiChevronRight className="text-2xl transition-transform group-hover:translate-x-0.5" />
            </span>
          </button>

          {/* Controls overlay (top-right) */}
          <div className="pointer-events-auto absolute right-4 top-4 z-20 flex items-center gap-3 rounded-full bg-white/60 backdrop-blur px-3 py-1.5 shadow">
            <button
              type="button"
              aria-label={isPlaying ? "Pause autoplay" : "Play autoplay"}
              onClick={togglePlay}
              className="text-gray-800 hover:text-emerald-600 transition"
            >
              {isPlaying ? (
                <IoPauseCircleOutline size={24} />
              ) : (
                <IoPlayCircleOutline size={24} />
              )}
            </button>
            <span className="text-xs font-semibold text-gray-800">{current}/{slides.length}</span>
          </div>

          {/* Autoplay progress bar (bottom center) */}
          <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex w-full justify-center">
            <div className="h-1 w-[60%] overflow-hidden rounded-full bg-white/40">
              <div
                className="h-full bg-gradient-to-r from-emerald-400 via-green-500 to-emerald-600 transition-[width] duration-200"
                style={{ width: `${Math.min(100, Math.max(0, progress * 100))}%` }}
              />
            </div>
          </div>

          {slides.map((s, idx) => (
            <SwiperSlide key={s.id}>
              <div className="item group relative overflow-hidden rounded-[32px]">
                {/* Background image */}
                <img
                  src={s.image}
                  alt={s.title}
                  className="h-[260px] w-full object-cover transition-transform duration-[1200ms] md:h-[380px] lg:h-[440px] group-hover:scale-[1.04]"
                  loading={idx === 0 ? "eager" : "lazy"}
                  decoding="async"
                />

                {/* Gradient overlay for legibility */}
                <div className="absolute inset-0 bg-gradient-to-r from-black/50 via-black/25 to-transparent" aria-hidden="true" />

                {/* Content overlay */}
                <div className="pointer-events-none absolute inset-0 z-10 flex items-center">
                  <div
                    className="pointer-events-auto max-w-[600px] p-6 md:p-10 lg:p-14"
                    data-swiper-parallax="-80"
                  >
                    <h2 className="mb-2 text-2xl font-extrabold tracking-tight text-white drop-shadow md:text-4xl lg:text-5xl">
                      {s.title}
                    </h2>
                    <p className="mb-5 max-w-[520px] text-sm font-medium text-white/90 drop-shadow md:text-base">
                      {s.subtitle}
                    </p>
                    <div className="flex flex-wrap items-center gap-3">
                      <Link
                        to={s.ctaTo}
                        className="inline-flex items-center gap-2 rounded-full bg-emerald-500 px-5 py-2 text-sm font-semibold text-white shadow hover:bg-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:ring-offset-2 focus:ring-offset-transparent"
                      >
                        {s.ctaText}
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </SwiperSlide>
          ))}
        </Swiper>
      </div>
    </div>
  );
};

export default HomeSlider;
