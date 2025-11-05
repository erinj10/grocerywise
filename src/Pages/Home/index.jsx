import React, { useMemo, useState, useEffect } from "react";
import HomeSlider from "../../components/HomeSlider";
import HomeCatSlider from "../../components/HomeCatSlider";
import { MdDiscount } from "react-icons/md";
import AdsBannerSlider from "../../components/AdsBannerSlider";

import Tabs from "@mui/material/Tabs";
import Tab from "@mui/material/Tab";
import ProductsSlider from "../../components/ProductsSlider";
import BlogItem from "../../components/BlogItem";
import RecommendedProducts from "../../components/RecommendedProducts";

import { Swiper, SwiperSlide } from "swiper/react";
import { Navigation } from "swiper/modules";
import "swiper/css";
import "swiper/css/navigation";
import { useSettings } from "../../context/SettingsContext.jsx";
import SHOP_CATEGORY_DATA from "../../data/shopCategories";

// Socket.io client for real-time updates
import { io as socketClient } from 'socket.io-client';

const Home = () => {
  const [value, setValue] = useState(0);
  const { t } = useSettings();

  const [serverCats, setServerCats] = useState(null);
  const [serverTopProducts, setServerTopProducts] = useState(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const apiBase = import.meta.env.VITE_API_URL || '';
        if (!apiBase) return;
        const res = await fetch(`${apiBase}/api/category`);
        if (!mounted) return;
        if (!res.ok) return;
        const body = await res.json();
        if (body && body.data) {
            // Only use top-level (parent) category names for the Home filter tabs.
            // body.data is expected to be an array of root category nodes; map their names.
            const parents = Array.isArray(body.data) ? body.data.map(n => n && n.name ? n.name : '').filter(Boolean) : [];
            setServerCats(parents);
        }
      } catch (e) {
        console.error('Failed to load server categories', e);
      }
    })();
    return () => { mounted = false; };
  }, []);

  const categories = useMemo(() => [
    'All',
    ...(serverCats || SHOP_CATEGORY_DATA.map((c) => c.name)),
  ], [serverCats]);

  // Fetch curated top products from admin for the Popular Products section
    useEffect(() => {
      let mounted = true;
      (async () => {
        try {
          const apiBase = import.meta.env.VITE_API_URL || '';
          if (!apiBase) return;

          // Get the selected category for filtering
          const selectedCategory = value === 0 ? '' : `&category=${encodeURIComponent(categories[value])}`;

          // Try to fetch curated top products first (no auth needed for public endpoint)
          const curatedRes = await fetch(`${apiBase}/api/product/curatedTop?limit=12${selectedCategory}&_=${Date.now()}`);
          if (curatedRes.ok) {
            const body = await curatedRes.json();
            if (body && Array.isArray(body.data) && body.data.length >= 0) {
              // Map server product shape to the slider's expected minimal shape
              // Compute rating from reviews for real-time accuracy (same as ProductListing)
              const mapped = body.data.map(p => {
                let computedRating = 0;
                let ratingCount = 0;
                if (Array.isArray(p.reviews) && p.reviews.length > 0) {
                  ratingCount = p.reviews.length;
                  const totalRating = p.reviews.reduce((sum, r) => sum + (r.rating || 0), 0);
                  computedRating = totalRating / ratingCount;
                }
                return {
                  id: p._id || p.id,
                  name: p.name,
                  category: p.catName || p.category || '',
                  images: p.images || (p.image ? [p.image] : []),
                  price: p.price || 0,
                  rating: computedRating,
                  ratingCount: ratingCount,
                  sales: p.sales || p.salesCount || 0, // sync actual sales data
                  isBestSeller: true, // All curated top products get best seller badge
                  inStock: typeof p.stock === 'number' ? p.stock > 0 : true,
                  stock: p.stock,
                };
              });
              setServerTopProducts(mapped);
              return;
            }
          }

          // Fallback to server-calculated top products if no curated ones available
          const fallbackRes = await fetch(`${apiBase}/api/product/top?metric=orders&limit=12`, { credentials: 'include' });
          if (!mounted) return;
          if (!fallbackRes.ok) return;
          const body = await fallbackRes.json();
          if (body && Array.isArray(body.data)) {
            // Map server product shape to the slider's expected minimal shape
            // Compute rating from reviews for real-time accuracy (same as ProductListing)
            const mapped = body.data.map(p => {
              let computedRating = 0;
              let ratingCount = 0;
              if (Array.isArray(p.reviews) && p.reviews.length > 0) {
                ratingCount = p.reviews.length;
                const totalRating = p.reviews.reduce((sum, r) => sum + (r.rating || 0), 0);
                computedRating = totalRating / ratingCount;
              }
              return {
                id: p._id || p.id,
                name: p.name,
                category: p.catName || p.category || '',
                images: p.images || (p.image ? [p.image] : []),
                price: p.price || 0,
                rating: computedRating,
                ratingCount: ratingCount,
                sales: p.sales || p.salesCount || 0, // sync actual sales data
                isBestSeller: !!p.isBestSeller,
                inStock: typeof p.stock === 'number' ? p.stock > 0 : true,
                stock: p.stock,
                // expose server metrics so UI can annotate cards
                orderCount: p.orderCount || 0,
                unitsSold: p.unitsSold || 0,
              };
            });
            setServerTopProducts(mapped);
          }
        } catch (err) {
          // ignore; keep demo products
          console.debug('Home: failed to fetch top products', err);
        }
      })();
      return () => { mounted = false; };
    }, [value, categories]);

   // Socket.io listener for curated products updates
   useEffect(() => {
     let mounted = true;
     try {
       const serverUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000';
       const sockOpts = { transports: ['websocket'], withCredentials: true };
       const sock = socketClient(serverUrl, sockOpts);

       sock.on('curated-products:updated', (payload) => {
         if (!mounted) return;
         console.log('Home: Received curated products update', payload);
         // Re-fetch curated products to reflect changes
         const apiBase = import.meta.env.VITE_API_URL || '';
         if (apiBase) {
    // Re-fetch curated products (no category param; filtering is client-side)
    fetch(`${apiBase}/api/product/curatedTop?limit=12&_=${Date.now()}`)
             .then(res => res.ok ? res.json() : null)
             .then(body => {
               if (body && Array.isArray(body.data)) {
                 const mapped = body.data.map(p => {
                   let computedRating = 0;
                   let ratingCount = 0;
                   if (Array.isArray(p.reviews) && p.reviews.length > 0) {
                     ratingCount = p.reviews.length;
                     const totalRating = p.reviews.reduce((sum, r) => sum + (r.rating || 0), 0);
                     computedRating = totalRating / ratingCount;
                   }
                   return {
                     id: p._id || p.id,
                     name: p.name,
                     category: p.catName || p.category || '',
                     images: p.images || (p.image ? [p.image] : []),
                     price: p.price || 0,
                     rating: computedRating,
                     ratingCount: ratingCount,
                     sales: p.sales || p.salesCount || 0,
                     isBestSeller: true,
                     inStock: typeof p.stock === 'number' ? p.stock > 0 : true,
                     stock: p.stock,
                   };
                 });
                 setServerTopProducts(mapped);
               }
             })
             .catch(err => console.debug('Home: Failed to re-fetch curated products', err));
         }
       });

       return () => { mounted = false; sock.close(); };
     } catch (e) {
       console.warn('Home: Socket init error', e);
       return () => { mounted = false; };
     }
  }, [value]);

  // categories already holds top-level parent categories (or demo SHOP_CATEGORY_DATA)

  const handleChange = (event, newValue) => {
    setValue(newValue);
  };

  const filteredProducts = [];

  // Filter curated top products by category - now handled server-side, so just return the products
  const filteredServerTopProducts = serverTopProducts;

  return (
    <>
      {/* Hero Section */}
      <HomeSlider />
      <HomeCatSlider />

      {/* Popular Products Section */}
      <section className="relative py-10 bg-gradient-to-b from-white to-emerald-50/40">
        <div className="container">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-5">
            {/* Left */}
            <div className="leftsec text-center md:text-left">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-100 text-emerald-700 text-xs font-semibold">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                {t('trending_now')}
              </div>
              <h2 className="text-[24px] md:text-[28px] font-[700] text-gray-800 mt-2">
                {t('popular_products')}
              </h2>
              <p className="text-[14px] text-gray-600">
                Do not miss the current offers and seasonal picks.
              </p>
            </div>

            {/* Right: Styled Tabs */}
            <div className="rightsec w-full md:w-[70%]">
              <Tabs
                value={value}
                onChange={handleChange}
                variant="scrollable"
                scrollButtons="auto"
                aria-label="scrollable product categories"
                sx={{
                  minHeight: 0,
                  '& .MuiTab-root': {
                    minHeight: 0,
                    textTransform: 'none',
                    fontWeight: 600,
                    color: '#64748b',
                    borderRadius: 9999,
                    padding: '6px 12px',
                    marginRight: 8,
                  },
                  '& .Mui-selected': {
                    color: '#065f46',
                    backgroundColor: 'rgba(16,185,129,0.12)',
                  },
                  '& .MuiTabs-indicator': { display: 'none' },
                  '& .MuiTabs-scrollButtons.Mui-disabled': { opacity: 0.3 },
                }}
              >
                {categories.map((label) => (
                  <Tab key={label} label={label} />
                ))}
              </Tabs>
            </div>
          </div>

          <div className="mt-2">
              <ProductsSlider
                items={6}
                products={(serverTopProducts && serverTopProducts.length) ? serverTopProducts : filteredProducts}
              />
          </div>
        </div>
      </section>

      {/* Featured Products Section */}
      <section className="relative py-10 bg-gradient-to-b from-white to-emerald-50/40">
        <div className="container">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-5">
            {/* Left */}
            <div className="leftsec text-center md:text-left">
              
              <h2 className="text-[24px] md:text-[28px] font-[700] text-gray-800 mt-2">
                {t('featured_products')}
              </h2>
              <p className="text-[14px] text-gray-600">
                
              </p>
            </div>

            {/* Right: Styled Tabs */}
            <div className="rightsec w-full md:w-[70%]">
             
            </div>
          </div>

          <div className="mt-2">
            <ProductsSlider items={6} products={filteredProducts} />
          </div>
        </div>
      </section>

      {/* Recommended / You might also like section */}
      <section className="relative py-10 bg-white">
        <div className="container">
          <RecommendedProducts limit={8} />
        </div>
      </section>

      

      {/* Discount Banner */}
      <section className="py-10 bg-white">
        <div className="container">
          <div className="promo w-full p-6 md:p-7 border border-slate-200 shadow-sm flex flex-col md:flex-row items-center justify-between rounded-xl bg-gradient-to-r from-slate-50 via-gray-50 to-slate-100 gap-5">
           {/* Left */}
           <div className="col1 flex items-center gap-4">
             <div className="w-14 h-14 rounded-full bg-slate-600/10 flex items-center justify-center">
               <MdDiscount className="text-[34px] text-slate-700" />
             </div>
             <div>
               <span className="block text-[12px] uppercase tracking-wide text-slate-700 font-semibold">
                 Special offer
               </span>
               <span className="text-[20px] md:text-[22px] font-[700] text-slate-900">
                 Free shipping on orders over ₱500
               </span>
             </div>
           </div>

           {/* Middle */}
           <div className="col2 text-center md:text-left">
             <p className="mb-0 font-[500] text-slate-700">
               Enjoy complimentary delivery on all qualifying purchases.
             </p>
           </div>

           {/* Right */}
           <div className="col3 flex items-center gap-4">
             <button className="rounded-full px-5 py-2 text-sm font-semibold bg-slate-600 text-white hover:bg-slate-700 transition">
               Shop now
             </button>
           </div>
         </div>

          {/* Ads Banner Slider */}
          <div className="mt-6">
            <AdsBannerSlider items={4} />
          </div>
        </div>
      </section>

      {/* Blog Section 
<section className="productsSlider py-10 bg-white">
  <div className="container">
    <h2 className="text-[24px] md:text-[28px] font-[700] text-gray-800 mb-6">
      {t('latest_from_blog')}
    </h2>
    <Swiper
      slidesPerView={3}
      spaceBetween={20}
      navigation={true}
      modules={[Navigation]}
      className="mySwiper"
      breakpoints={{
        0: { slidesPerView: 1.2, spaceBetween: 12 },
        480: { slidesPerView: 2, spaceBetween: 12 },
        768: { slidesPerView: 3, spaceBetween: 14 },
        1024: { slidesPerView: 3, spaceBetween: 16 },
      }}
    >
      {[1, 2, 3, 4].map((id) => (
        <SwiperSlide key={id}>
          <BlogItem />
        </SwiperSlide>
      ))}
    </Swiper>
  </div>
</section>
*/}

      {/* Spacer 
      <div className="h-[120px]" />*/}
    </>
  );
};

export default Home;
