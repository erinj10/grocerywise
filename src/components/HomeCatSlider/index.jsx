import React, { useRef, useState } from "react";
import { io as ioClient } from 'socket.io-client';
import { Swiper, SwiperSlide } from "swiper/react";
import "swiper/css";
import "swiper/css/navigation";
import "swiper/css/pagination";
import { Navigation, Pagination, Autoplay, Keyboard, A11y } from "swiper/modules";
import { Link } from "react-router-dom";
import { FiChevronLeft, FiChevronRight, FiGrid } from "react-icons/fi";

const defaultCategories = [
  { name: "Fruits", img: "https://hips.hearstapps.com/hmg-prod/images/assortment-of-colorful-ripe-tropical-fruits-top-royalty-free-image-1747173002.pjpeg?crop=0.668xw:1.00xh;0.167xw,0&resize=1200:*" },
  { name: "Vegetable", img: "https://cdn.britannica.com/17/196817-050-6A15DAC3/vegetables.jpg?w=400&h=300&c=crop" },
  { name: "Seafood", img: "https://globalseafoods.com/cdn/shop/articles/sead3_2048x.jpg?v=1682105061" },
  { name: "Meat", img: "https://t3.ftcdn.net/jpg/02/26/53/80/360_F_226538033_C42p96JDNwkSdQs86Agxd1TtaVJsyJ71.jpg" },
  { name: "Dairy", img: "https://domf5oio6qrcr.cloudfront.net/medialibrary/9685/iStock-544807136.jpg" },
  { name: "Snacks", img: "https://platform.eater.com/wp-content/uploads/sites/2/chorus/uploads/chorus_asset/file/23604566/sweets_snacks_expo_2022_floor.jpg?quality=90&strip=all&crop=0%2C0%2C100%2C100&w=2400" },
  { name: "Oil-based food", img: "https://ichef.bbci.co.uk/images/ic/480xn/p01qhr9g.jpg" },
  { name: "Condiments", img: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQSKAQSI8ZpMPckQXBtIqtt-Yi4ecmC_bWZdA&s" },
  { name: "Drinks", img: "https://preview.redd.it/fizzy-drinks-v0-yyr6vtruhzbb1.jpg?width=1080&crop=smart&auto=webp&s=e2334d786bff00150de9989c892846864873149a" },
  { name: "Pasta & Noodles", img: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcReK_dcWQBk-KnbnUVSSx_AzUNlNYC_Dqw0Pw&s" },
  { name: "Liquid Cleaning", img: "https://5.imimg.com/data5/IR/NE/RG/SELLER-74523754/house-keeping-liquied.jpg" },
  { name: "Hygiene", img: "https://m.media-amazon.com/images/I/71FuHPFmvlL._SL1500_.jpg" },
  { name: "Personal Care", img: "https://rhiannonbosse.com/wp-content/uploads/2020/03/RhisBeautyFaves3.jpg" },
];

const gradientAccents = [
  "from-emerald-400 to-green-600",
  "from-amber-400 to-orange-600",
  "from-sky-400 to-blue-600",
  "from-pink-400 to-rose-600",
  "from-violet-400 to-fuchsia-600",
];

const badges = ["Popular", "New", "Top", "Fresh", "Deals"];

const HomeCatSlider = () => {
  const swiperRef = useRef(null);
  const prevRef = useRef(null);
  const nextRef = useRef(null);
  const [cats, setCats] = useState(defaultCategories);
  const [loaded, setLoaded] = useState(() => defaultCategories.map(() => false));

  // load categories from server (fallback to defaults)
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
          // use only top-level categories
          const tops = (body.data || []).map(n => ({ name: n.name, img: (n.images && n.images[0]) || '', url: n.url }));
          if (tops.length > 0) {
            setCats(tops.map(f => ({ name: f.name, img: f.img || '', url: f.url })));
            setLoaded(tops.map(() => false));
          }
        }
      } catch (e) {
        // ignore, keep defaults
        console.error('HomeCatSlider: failed to fetch categories', e);
      }
    })();
    return () => { mounted = false; };
  }, []);

  // realtime subscription: refresh categories when server notifies changes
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
          const tops = (body.data || []).map(n => ({ name: n.name, img: (n.images && n.images[0]) || '', url: n.url }));
          if (tops.length > 0) {
            setCats(tops.map(f => ({ name: f.name, img: f.img || '', url: f.url })));
            setLoaded(tops.map(() => false));
          }
        }
      } catch (e) {
        console.error('HomeCatSlider: failed to refresh categories', e);
      }
    };
    socket.on('categories:changed', handler);
    return () => { try { socket.off('categories:changed', handler); socket.close(); } catch (e) {} };
  }, []);

  const markLoaded = (idx) =>
    setLoaded((prev) => {
      const next = [...prev];
      next[idx] = true;
      return next;
    });

  return (
    <div className="homeCatSlider py-6">
      <div className="container">
        <div className="relative group">
          <Swiper
            onSwiper={(swiper) => {
              swiperRef.current = swiper;
              setTimeout(() => {
                if (swiper?.params?.navigation && prevRef.current && nextRef.current) {
                  swiper.params.navigation.prevEl = prevRef.current;
                  swiper.params.navigation.nextEl = nextRef.current;
                  swiper.navigation.destroy();
                  swiper.navigation.init();
                  swiper.navigation.update();
                }
              });
            }}
            slidesPerView={6}
            spaceBetween={16}
            navigation={{ prevEl: prevRef.current, nextEl: nextRef.current }}
            pagination={{ clickable: true, dynamicBullets: true }}
            autoplay={{ delay: 3200, disableOnInteraction: false, pauseOnMouseEnter: true }}
            loop={true}
            keyboard={{ enabled: true, onlyInViewport: true }}
            a11y={{ enabled: true }}
            grabCursor={true}
            modules={[Navigation, Pagination, Autoplay, Keyboard, A11y]}
            breakpoints={{
              320: { slidesPerView: 2, spaceBetween: 10 },
              480: { slidesPerView: 3, spaceBetween: 12 },
              768: { slidesPerView: 4, spaceBetween: 14 },
              1024: { slidesPerView: 6, spaceBetween: 16 },
              1280: { slidesPerView: 7, spaceBetween: 18 },
            }}
            watchOverflow={true}
            style={{
              "--swiper-pagination-color": "#22C55E",
              "--swiper-pagination-bullet-inactive-color": "rgba(17,24,39,0.35)",
              "--swiper-pagination-bullet-inactive-opacity": "0.7",
              "--swiper-pagination-bullet-size": "8px",
              "--swiper-pagination-bullet-horizontal-gap": "5px",
            }}
            className="sliderHome"
          >
            <React.Fragment>
              {cats.map((cat, i) => {
                const accent = gradientAccents[i % gradientAccents.length];
                const badge = badges[i % badges.length];
                const isLoaded = loaded[i];
                return (
                  <SwiperSlide key={i} className="!h-auto">
                    {cat.url ? (
                      <a
                        href={cat.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Browse ${cat.name}`}
                        className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 rounded-2xl"
                      >
                        <div className={`relative rounded-2xl p-1 bg-gradient-to-br ${accent} transition-shadow duration-300 hover:shadow-lg`}>
                          <div className="relative overflow-hidden rounded-[14px] bg-white/80 backdrop-blur-sm">
                            {/* Skeleton while loading */}
                            {!isLoaded && (
                              <div className="absolute inset-0 animate-pulse bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200" aria-hidden="true" />
                            )}

                            {/* Image */}
                            <img
                              src={cat.img || ''}
                              alt={cat.name}
                              className={`h-[140px] w-full object-cover transition duration-500 md:h-[160px] ${isLoaded ? 'opacity-100 scale-100' : 'opacity-0 scale-105'}`}
                              onLoad={() => markLoaded(i)}
                              loading={i === 0 ? 'eager' : 'lazy'}
                              decoding="async"
                              draggable={false}
                              srcSet={`${cat.img} 1x`}
                            />

                            {/* Overlays */}
                            <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-black/0" aria-hidden="true" />

                            {/* Top chips */}
                            <div className="absolute left-2 top-2 z-10 flex items-center gap-2">
                              <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-gray-900 shadow">
                                {cat.name}
                              </span>
                            </div>
                            <div className="absolute right-2 top-2 z-10">
                              <span className="rounded-full bg-emerald-500 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white shadow">
                                {badge}
                              </span>
                            </div>

                            {/* Bottom CTA bar */}
                            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 translate-y-full bg-white/80 py-2 text-center text-sm font-semibold text-gray-900 backdrop-blur transition duration-300 group-hover:translate-y-0">
                              Visit site →
                            </div>
                          </div>
                        </div>
                      </a>
                    ) : (
                      <Link
                        to={`/?category=${encodeURIComponent(cat.name)}`}
                        aria-label={`Browse ${cat.name}`}
                        className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 rounded-2xl"
                      >
                        <div className={`relative rounded-2xl p-1 bg-gradient-to-br ${accent} transition-shadow duration-300 hover:shadow-lg`}>
                          <div className="relative overflow-hidden rounded-[14px] bg-white/80 backdrop-blur-sm">
                            {/* Skeleton while loading */}
                            {!isLoaded && (
                              <div className="absolute inset-0 animate-pulse bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200" aria-hidden="true" />
                            )}

                            {/* Image */}
                            <img
                              src={cat.img || ''}
                              alt={cat.name}
                              className={`h-[140px] w-full object-cover transition duration-500 md:h-[160px] ${isLoaded ? 'opacity-100 scale-100' : 'opacity-0 scale-105'}`}
                              onLoad={() => markLoaded(i)}
                              loading={i === 0 ? 'eager' : 'lazy'}
                              decoding="async"
                              draggable={false}
                              srcSet={`${cat.img} 1x`}
                            />

                            {/* Overlays */}
                            <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-black/0" aria-hidden="true" />

                            {/* Top chips */}
                            <div className="absolute left-2 top-2 z-10 flex items-center gap-2">
                              <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-gray-900 shadow">
                                {cat.name}
                              </span>
                            </div>
                            <div className="absolute right-2 top-2 z-10">
                              <span className="rounded-full bg-emerald-500 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white shadow">
                                {badge}
                              </span>
                            </div>

                            {/* Bottom CTA bar */}
                            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 translate-y-full bg-white/80 py-2 text-center text-sm font-semibold text-gray-900 backdrop-blur transition duration-300 group-hover:translate-y-0">
                              Shop now →
                            </div>
                          </div>
                        </div>
                      </Link>
                    )}
                  </SwiperSlide>
                );
              })}

              {/* View All tile */}
              <SwiperSlide key="view-all" className="!h-auto">
                <Link to="/productListing" aria-label="View all products" className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 rounded-2xl">
                  <div className="relative rounded-2xl p-[1.5px] bg-gradient-to-br from-gray-200 to-gray-400 transition-shadow duration-300 hover:shadow-lg">
                    <div className="relative grid h-[140px] place-items-center overflow-hidden rounded-[14px] bg-white/85 backdrop-blur-sm md:h-[160px]">
                      <div className="flex flex-col items-center gap-2 text-gray-800">
                        <FiGrid className="text-2xl" />
                        <span className="text-sm font-semibold">View All</span>
                      </div>
                    </div>
                  </div>
                </Link>
              </SwiperSlide>
            </React.Fragment>

            {/* Optional: small-screen pagination spacing */}
            <div className="pointer-events-none absolute inset-x-0 -bottom-5 block md:hidden" />
          </Swiper>

          {/* Custom Navigation Buttons */}
          <button
            ref={prevRef}
            type="button"
            aria-label="Previous categories"
            className="absolute left-0 top-1/2 z-20 -translate-y-1/2 rounded-r-xl bg-white/70 p-2 backdrop-blur-md shadow ring-1 ring-white/60 transition hover:bg-emerald-500 hover:text-white hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-emerald-400 md:opacity-0 md:group-hover:opacity-100"
          >
            <span className="grid h-10 w-10 place-items-center">
              <FiChevronLeft className="text-xl" />
            </span>
          </button>

          <button
            ref={nextRef}
            type="button"
            aria-label="Next categories"
            className="absolute right-0 top-1/2 z-20 -translate-y-1/2 rounded-l-xl bg-white/70 p-2 backdrop-blur-md shadow ring-1 ring-white/60 transition hover:bg-emerald-500 hover:text-white hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-emerald-400 md:opacity-0 md:group-hover:opacity-100"
          >
            <span className="grid h-10 w-10 place-items-center">
              <FiChevronRight className="text-xl" />
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default HomeCatSlider;
