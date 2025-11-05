const stores = {
  ip: new Map(),
};

// options: { windowMs, max }
export function rateLimiter(keyPrefix, options = { windowMs: 60000, max: 60 }) {
  return (req, res, next) => {
    try {
      const ip = req.ip || req.connection?.remoteAddress || 'unknown';
      const key = `${keyPrefix}:${ip}`;
      const now = Date.now();
      const entry = stores.ip.get(key) || { count: 0, resetAt: now + options.windowMs };
      if (now > entry.resetAt) {
        entry.count = 0;
        entry.resetAt = now + options.windowMs;
      }
      entry.count += 1;
      stores.ip.set(key, entry);
      if (entry.count > options.max) {
        const retryAfter = Math.ceil((entry.resetAt - now) / 1000);
        res.set('Retry-After', String(retryAfter));
        return res.status(429).json({ success: false, error: true, message: 'Too many requests, try again later' });
      }
      return next();
    } catch (err) {
      return next();
    }
  };
}

export default rateLimiter;
