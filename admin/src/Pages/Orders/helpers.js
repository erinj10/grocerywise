import PRODUCT_CATALOG from '../../../../src/data/productCatalog';

export const STORAGE_KEY = 'gw_top_products';

export function salesMetric(p) {
  return (p.sales || p.salesCount || p.ratingCount || Math.round((p.rating || 0) * 10)) || 0;
}

export function autoSeedTopProducts(catalog = PRODUCT_CATALOG, seedCount = 12) {
  return [...catalog].sort((a,b) => salesMetric(b) - salesMetric(a)).slice(0, seedCount).map((p,i) => ({ id: p.id, name: p.name, image: p.images?.[0], price: p.price, featured: !!p.isBestSeller, rank: i+1 }));
}

export function importTopProductsFromJSON(text, catalog = PRODUCT_CATALOG, maxItems = 24) {
  const arr = JSON.parse(text);
  if (!Array.isArray(arr)) throw new Error('Invalid format');
  const validated = arr.map(item => {
    const found = catalog.find(c => c.id === item.id) || item;
    return { id: found.id, name: found.name || item.name, image: found.images?.[0] || item.image, price: found.price || item.price, featured: !!item.featured, rank: 0 };
  }).slice(0, maxItems).map((p,i) => ({ ...p, rank: i+1 }));
  return validated;
}
