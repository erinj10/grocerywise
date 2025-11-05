// Simple in-memory cache for admin metrics with TTL
const cache = {
  metrics: null,
  updatedAt: 0,
  ttlMs: 60 * 1000 // 60 seconds by default
};

export function getCachedMetrics() {
  if (!cache.metrics) return null;
  if (Date.now() - cache.updatedAt > cache.ttlMs) return null;
  return cache.metrics;
}

export function setCachedMetrics(metrics) {
  cache.metrics = metrics;
  cache.updatedAt = Date.now();
}

export function invalidateMetricsCache() {
  cache.metrics = null;
  cache.updatedAt = 0;
}

export function setMetricsTTL(ms) {
  cache.ttlMs = Number(ms) || cache.ttlMs;
}

export default {
  getCachedMetrics,
  setCachedMetrics,
  invalidateMetricsCache,
  setMetricsTTL,
};
