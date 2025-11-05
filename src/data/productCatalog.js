// Shared demo product catalog shaped to match ProductItem props
const categoriesSeed = [
  "Vegetables",
  "Fruits",
  "Meat",
  "Dairy",
  "Bakery",
  "Beverages",
  "Snacks",
  "Seafood",
  "Frozen",
  "Pantry",
];

export const buildDemoProducts = () => {
  const products = [];
  let id = 1;

  // Add a couple of hand-picked demo products that users may search for explicitly
  products.push({
    id: `prod-${id++}`,
    name: 'Piatos Cheese 80g',
    category: 'Snacks',
    images: [`https://picsum.photos/seed/piatos/640/480`],
    price: 49.0,
    oldPrice: 59.0,
    rating: 4.4,
    ratingCount: 124,
    inStock: true,
    isNew: false,
    isBestSeller: true,
    isWished: false,
    stock: 120,
    dateAdded: Date.now() - 5 * 86400000,
    description: 'Piatos cheese flavored potato crisps — crunchy and cheesy.',
    brand: 'Piatos',
    keywords: ['piatos', 'chips', 'crisps', 'cheese']
  });

  products.push({
    id: `prod-${id++}`,
    name: 'Organic Fuji Apple (1kg)',
    category: 'Fruits',
    images: [`https://picsum.photos/seed/fujiapple/640/480`],
    price: 199.0,
    oldPrice: undefined,
    rating: 4.7,
    ratingCount: 86,
    inStock: true,
    isNew: true,
    isBestSeller: false,
    isWished: false,
    stock: 50,
    dateAdded: Date.now() - 2 * 86400000,
    description: 'Crisp and sweet organic Fuji apples sourced from local orchards.',
    brand: 'Orchard Farms',
    keywords: ['fuji', 'apple', 'organic', 'organic fuji apple']
  });

  for (const c of categoriesSeed) {
    for (let i = 0; i < 8; i++) {
      const priceBase = i % 2 === 0 ? 129.0 : 35.95;
      const discount = i % 4 === 0 ? 10 : 0;
      const price = Math.max(5, priceBase - discount);
      const oldPrice = i % 4 === 0 ? price + (i % 2 === 0 ? 20 : 36) : undefined;
      const rating = 3 + (i % 5) * 0.5;
      const ratingCount = 25 + i * 7;
      const inStock = i % 6 !== 0; // some out of stock
      const images = [
        `https://picsum.photos/seed/${encodeURIComponent(c + i + '-1')}/640/480`,
        `https://picsum.photos/seed/${encodeURIComponent(c + i + '-2')}/640/480`,
      ];
      const name = `${c} Item ${i + 1}`;
      products.push({
        id: `prod-${id++}`,
        name,
        category: c,
        images,
        price,
        oldPrice,
        rating,
        ratingCount,
        inStock,
        isNew: i % 7 === 0,
        isBestSeller: i % 9 === 0,
        isWished: false,
        stock: inStock ? Math.max(1, (i % 12) * 3) : 0,
        dateAdded: Date.now() - ((id % 30) * 86400000),
        description: `High-quality ${c.toLowerCase()} product — demo data.`,
        brand: 'Generic',
        keywords: name.toLowerCase().split(/\s+/)
      });
    }
  }
  return products;
};

export const PRODUCT_CATALOG = buildDemoProducts();
export default PRODUCT_CATALOG;
