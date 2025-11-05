import React, { useMemo } from "react";
import { Swiper, SwiperSlide } from "swiper/react";
import "swiper/css";
import "swiper/css/navigation";
import { Navigation } from "swiper/modules";

import ProductItem from "../ProductItem";
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useNotifications } from '../../context/NotificationsContext.jsx';
import { useCart } from '../../context/CartContext.jsx';
import { useLoginModal } from '../../context/LoginModalContext.jsx';

/**
 * ProductsSlider
 * Props:
 * - items: default slides per view on desktop
 * - products: array of product objects passed to ProductItem
 * - onAddToCart, onToggleWishlist, onCompare, onQuickView: handlers passed through
 */
const ProductsSlider = ({ items = 4, products = [], ...handlers }) => {
  // Use only products passed from parent (server data). Do not render demo/sample fallback items.
  const data = useMemo(() => {
    if (products?.length) return products;
    return [];
  }, [products]);

  const navigate = useNavigate();
  const { user } = useAuth();
  const { notify } = useNotifications();
  const { addItem } = useCart();
  const { openLogin } = useLoginModal();

  // Provide sensible defaults so parent components don't have to pass handlers
  const handlersWithDefaults = {
    ...handlers,
    onAddToCart: handlers.onAddToCart
      ? handlers.onAddToCart
      : ({ id, product, qty = 1 }) => {
          if (!user) {
            notify('Please sign in to add items to cart', 'info');
            openLogin();
            return;
          }
          const pid = product?.id ?? id;
          const title = product?.title ?? product?.name ?? pid;
          const price = product?.price ?? product?.price ?? 0;
          addItem({ id: pid, title, price, qty });
          notify(`Added ${qty} × ${title} to cart`, 'success');
        },
  };

  // If there are no actual products, render nothing (so we don't show demo/sample items).
  if (!data || data.length === 0) return null;

  return (
    <section className="productsSlider py-3">
      <div className="container">
        <Swiper
          slidesPerView={items}
          spaceBetween={15}
          navigation={true}
          // only enable loop when there are more slides than the visible slidesPerView
          loop={data.length > items}
          modules={[Navigation]}
          className="mySwiper"
          breakpoints={{
            0: { slidesPerView: 1.2, spaceBetween: 12 },
            480: { slidesPerView: 2, spaceBetween: 12 },
            768: { slidesPerView: Math.min(3, items), spaceBetween: 14 },
            1024: { slidesPerView: items, spaceBetween: 16 },
          }}
        >
          {data.map((p) => (
            <SwiperSlide key={p.id}>
              <ProductItem product={p} {...handlersWithDefaults} />
            </SwiperSlide>
          ))}
        </Swiper>
      </div>
    </section>
  );
};

export default ProductsSlider;
