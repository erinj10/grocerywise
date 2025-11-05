import React from "react";
import { Swiper, SwiperSlide } from "swiper/react";
import "swiper/css";
import "swiper/css/navigation";
import "swiper/css/pagination";

import { Navigation, Pagination, Autoplay, Keyboard, A11y } from "swiper/modules";
import BannerBox from "../BannerBox";

const defaultBanners = [
  {
    img: "https://www.hdwallpapersfreedownload.com/uploads/large/fruits/fruits-background.jpg",
    title: "Fresh Picks",
    subtitle: "Hand-picked produce delivered daily",
    ctaText: "Shop Fruits",
    to: "/?category=Fruits",
    overlay: "from-emerald-900/60 via-emerald-700/20 to-transparent",
    badge: "In Season",
    accent: "emerald",
  },
  {
    img: "https://t3.ftcdn.net/jpg/02/26/53/80/360_F_226538033_C42p96JDNwkSdQs86Agxd1TtaVJsyJ71.jpg",
    title: "Protein Deals",
    subtitle: "Save on meat and seafood this week",
    ctaText: "Browse Deals",
    to: "/?category=Meat",
    overlay: "from-rose-900/50 via-rose-700/10 to-transparent",
    badge: "Weekly Sale",
    accent: "rose",
  },
  {
    img: "https://e3.365dm.com/19/03/2048x1152/skynews-junk-food-snacks_4611386.jpg",
    title: "Snacks & Sips",
    subtitle: "Stock up for movie night",
    ctaText: "Snacks & Drinks",
    to: "/?category=Snacks",
    overlay: "from-indigo-900/60 via-indigo-700/10 to-transparent",
    badge: "2 for 1",
    accent: "indigo",
  },
  {
    img: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=1400&q=80&auto=format&fit=crop",
    title: "Breakfast & Bakery",
    subtitle: "Fresh bread, dairy, and eggs every morning",
    ctaText: "Shop Breakfast",
    to: "/?category=Bakery",
    overlay: "from-amber-900/50 via-amber-700/10 to-transparent",
    badge: "Morning Fresh",
    accent: "amber",
  },
];

const AdsBannerSlider = ({
  items = 3,
  itemsMd = 2,
  itemsSm = 1.05,
  spaceBetween = 14,
  navigation = true,
  pagination = true,
  autoplay = true,
  autoplayDelay = 3500,
  loop = true,
  keyboard = true,
  a11y = true,
  banners = defaultBanners,
  onBannerClick,
  className = "",
}) => {
  const modules = [];
  if (navigation) modules.push(Navigation);
  if (pagination) modules.push(Pagination);
  if (autoplay) modules.push(Autoplay);
  if (keyboard) modules.push(Keyboard);
  if (a11y) modules.push(A11y);

  return (
    <div className={`py-5 w-full ${className}`}>
      <Swiper
        slidesPerView={items}
        spaceBetween={spaceBetween}
        navigation={navigation}
        pagination={pagination ? { clickable: true } : false}
        keyboard={keyboard}
        loop={loop}
        autoplay={
          autoplay
            ? { delay: autoplayDelay, disableOnInteraction: false, pauseOnMouseEnter: true }
            : false
        }
        modules={modules}
        a11y={a11y}
        className="mySwiper"
        breakpoints={{
          320: { slidesPerView: itemsSm, spaceBetween: Math.min(spaceBetween, 12) },
          640: { slidesPerView: Math.min(itemsMd, items), spaceBetween: Math.min(spaceBetween, 14) },
          1024: { slidesPerView: items, spaceBetween },
        }}
      >
        {banners.map((b, i) => (
          <SwiperSlide key={i}>
            <div
              role="button"
              tabIndex={0}
              className="outline-none"
              onClick={() => onBannerClick && onBannerClick(b, i)}
              onKeyDown={(e) => {
                if ((e.key === "Enter" || e.key === " ") && onBannerClick) {
                  e.preventDefault();
                  onBannerClick(b, i);
                }
              }}
            >
              <BannerBox {...b} />
            </div>
          </SwiperSlide>
        ))}
      </Swiper>
    </div>
  );
};

export default AdsBannerSlider;
