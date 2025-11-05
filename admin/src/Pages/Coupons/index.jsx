import React from 'react';

export default function Coupons() {
  return (
    <div className="p-4 md:p-6 lg:p-8">
      <div className="bg-white/90 dark:bg-slate-800 rounded-3xl shadow p-6">
        <h1 className="text-2xl font-bold mb-2">Coupons</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">Manage discount coupons and promo codes.</p>
        <div className="border rounded p-6 bg-gradient-to-br from-slate-50 to-white dark:from-slate-900 dark:to-slate-800">
          <p className="text-slate-600 dark:text-slate-300">No coupons yet. This is a placeholder page. Implement coupon listing, create/edit forms, and analytics here.</p>
        </div>
      </div>
    </div>
  );
}
