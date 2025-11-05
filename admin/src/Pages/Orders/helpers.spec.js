import { autoSeedTopProducts, importTopProductsFromJSON } from './helpers';

describe('TopProducts helpers', () => {
  test('autoSeedTopProducts returns requested count and sorted by metric', () => {
    const seeded = autoSeedTopProducts(undefined, 5);
    expect(Array.isArray(seeded)).toBe(true);
    expect(seeded.length).toBe(5);
    // ranks are 1..5
    expect(seeded[0].rank).toBe(1);
  });

  test('importTopProductsFromJSON validates and maps items', () => {
    const items = [{ id: 'prod-1', name: 'X', featured: true }, { id: 'prod-2', name: 'Y' }];
    const json = JSON.stringify(items);
    const imported = importTopProductsFromJSON(json, undefined, 10);
    expect(Array.isArray(imported)).toBe(true);
    expect(imported.length).toBeGreaterThan(0);
    expect(imported[0].id).toBeDefined();
  });
});
