import React, { useMemo, useState, useEffect, useRef } from 'react';
// baseLocations not required on checkout page
import { Box, TextField, Button, Divider, Radio, RadioGroup, FormControlLabel, IconButton, Checkbox, MenuItem, Autocomplete, Dialog, DialogTitle, DialogContent, DialogActions, List, ListItem, ListItemText, Tooltip } from '@mui/material';
import { useCart } from '../../context/CartContext.jsx';
import { useSettings } from '../../context/SettingsContext.jsx';
import { useNotifications } from '../../context/NotificationsContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
// useNavigate removed: not needed in checkout
import { useLoginModal } from '../../context/LoginModalContext.jsx';
import { useNavigate } from 'react-router-dom';
import { MdDeleteOutline, MdStar, MdStarBorder, MdCheck, MdCheckCircle } from 'react-icons/md';
import { motion } from 'framer-motion';

const VITE_APP_PAYPAL_CLIENT_ID = import.meta.env.VITE_APP_PAYPAL_CLIENT_ID || import.meta.env.VITE_APP_PAYPALL_CLIENT_ID || '';
const VITE_API_URL = import.meta.env.VITE_API_URL || '';
const Checkout = () => {
  const { items, changeQty, removeItem, clearCart } = useCart();
  const { formatCurrency } = useSettings();
  const { notify } = useNotifications();
  const { user } = useAuth();
  const { openLogin } = useLoginModal();
  const navigate = useNavigate();

  const [shipping, setShipping] = useState({ name: '', address: '', city: '', postal: '', phone: '' });
  // locations: not used on checkout (addresses are read from localStorage)
  const [savedAddresses, setSavedAddresses] = useState(() => {
    try {
      const raw = localStorage.getItem('app.addresses');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  // track which address is highlighted/selected in the modal (by id)
  const [currentlySelectedId, setCurrentlySelectedId] = useState(null);
  // compute default address (if any)
  const defaultAddress = useMemo(() => (savedAddresses || []).find((a) => a.isDefault) || null, [savedAddresses]);
  // require explicit selection of payment method before allowing checkout
  const [paymentMethod, setPaymentMethod] = useState('');
  const [coupon, setCoupon] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [placing, setPlacing] = useState(false);
  const [addrModalOpen, setAddrModalOpen] = useState(false);
  const paypalRef = useRef(null);
  const [paypalLoaded, setPaypalLoaded] = useState(false);
  const [successDialogOpen, setSuccessDialogOpen] = useState(false);
  const [createdOrder, setCreatedOrder] = useState(null);

  const subtotal = useMemo(() => items?.reduce((s, it) => s + (it.price || 0) * (it.qty || 1), 0) || 0, [items]);
  const shippingCost = appliedCoupon?.code === 'FREESHIP' ? 0 : subtotal > 50 ? 0 : 5;
  const tax = subtotal * 0.08;
  const discount = appliedCoupon?.code === 'SAVE10' ? subtotal * 0.1 : 0;
  const total = Math.max(0, subtotal + shippingCost + tax - discount);

  const applyCoupon = () => {
    const code = String(coupon || '').trim().toUpperCase();
    if (!code) return notify('Enter a coupon code', 'info');
    if (code === 'SAVE10') {
      setAppliedCoupon({ code: 'SAVE10', desc: '10% off' });
      notify('Coupon applied: 10% off', 'success');
    } else if (code === 'FREESHIP') {
      setAppliedCoupon({ code: 'FREESHIP', desc: 'Free shipping' });
      notify('Free shipping applied', 'success');
    } else {
      notify('Invalid coupon', 'error');
    }
  };

  const SMALL_FALLBACK = 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="100%" height="100%" fill="#f3f4f6"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-size="10" fill="#9ca3af">no image</text></svg>`);
  const handleSmallImgError = (e) => { try { if (e && e.target && e.target.src !== SMALL_FALLBACK) e.target.src = SMALL_FALLBACK; } catch (err) {} };


  // Dropdown initialization and region/province/city state are not needed on checkout

  useEffect(() => {
    localStorage.setItem('app.addresses', JSON.stringify(savedAddresses || []));
  }, [savedAddresses]);

  // saveAddress and fine-grained location handlers removed: checkout relies on the default address only


  const applyAddress = (addr) => {
    setShipping((s) => ({ ...s, name: addr.name, phone: addr.phone, address: addr.address, postal: addr.postal, city: addr.city || '' }));
  };

  const openAddrModal = () => setAddrModalOpen(true);
  const closeAddrModal = () => setAddrModalOpen(false);
  const handleSelectAddress = (addr) => {
    applyAddress(addr);
    setCurrentlySelectedId(addr.id || null);
    closeAddrModal();
  };

  // auto-fill shipping fields from default address when available
  useEffect(() => {
    if (defaultAddress) applyAddress(defaultAddress);
  }, [defaultAddress]);

  // when modal opens, pre-select the current shipping if any
  useEffect(() => {
    if (addrModalOpen) {
      if (shipping && shipping.address) {
        // try to find address id by matching address text
        const found = (savedAddresses || []).find((a) => a.address === shipping.address || a.name === shipping.name);
        setCurrentlySelectedId(found ? found.id : null);
      } else if (defaultAddress) {
        setCurrentlySelectedId(defaultAddress.id || null);
      } else {
        setCurrentlySelectedId(null);
      }
    }
  }, [addrModalOpen]);

  const persistAddresses = (next) => {
    setSavedAddresses(next);
    try {
      localStorage.setItem('app.addresses', JSON.stringify(next));
    } catch (err) {
      // ignore storage errors for now
    }
  };

  const handleSetDefault = (id) => {
    const next = (savedAddresses || []).map((a) => ({ ...a, isDefault: a.id === id }));
    persistAddresses(next);
    // update defaultAddress effect will re-apply via useMemo/useEffect
  };

  const handleDeleteAddress = (id) => {
    if (!confirm('Delete this address?')) return;
    const next = (savedAddresses || []).filter((a) => a.id !== id);
    persistAddresses(next);
    // if deleted address was selected, clear shipping
    if (currentlySelectedId === id) {
      setCurrentlySelectedId(null);
      setShipping({ name: '', address: '', city: '', postal: '', phone: '' });
    }
  };

  // toggleDefault and deleteAddress are not needed on checkout

  const validateShipping = () => {
    if (!shipping.name || !shipping.address || !shipping.city || !shipping.postal || !shipping.phone) {
      notify('Please fill in all shipping fields', 'error');
      return false;
    }
    return true;
  };

  const placeOrder = async () => {
    if (!paymentMethod) {
      notify('Please select a payment method', 'error');
      return;
    }

    if (!user) {
      notify('Please sign in to place an order', 'info');
      openLogin();
      return;
    }
    if (!validateShipping()) return;
    if (!items || items.length === 0) return notify('Your cart is empty', 'error');
    setPlacing(true);
    try {
      // If Cash on Delivery, persist an order record on the server
      if (paymentMethod === 'cod') {
        const authHeader = (user && user.token) ? { Authorization: `Bearer ${user.token}` } : {};
        const payload = {
          cartId: null,
          addressId: currentlySelectedId || null,
          totalAmount: total,
          paymentMethod: 'cod',
          items: (items || []).map((it) => ({ productId: it.productId || it.id, name: it.name, qty: it.qty || 1, price: it.price || 0, image: it.img || it.image || '' })),
          // include a shipping snapshot so order preserves address
          shippingAddress: {
            name: shipping.name || '',
            phone: shipping.phone || '',
            address: shipping.address || '',
            city: shipping.city || '',
            postal: shipping.postal || '',
            region: shipping.region || '',
            full: `${shipping.address || ''}${shipping.city ? ', ' + shipping.city : ''}${shipping.postal ? ' ' + shipping.postal : ''}`.trim(),
          }
        };
  // include shippingFee and tax so server can persist metrics correctly
  payload.shippingFee = shippingCost || 0;
  payload.tax = tax || 0;
        const res = await fetch((VITE_API_URL || '') + '/api/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeader },
          credentials: 'include',
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error((data && data.error) || 'Failed to create order');
        }
        // show success dialog and allow user to continue shopping or view orders
        notify('Order placed successfully (Cash on Delivery)', 'success');
        clearCart();
        setCreatedOrder((data && data.data) || null);
        setSuccessDialogOpen(true);
      } else {
        // For other payment methods fallback to client-side flow (e.g., PayPal handled elsewhere)
        await new Promise((res) => setTimeout(res, 1000));
        notify('Order placed successfully', 'success');
        clearCart();
        setCreatedOrder(null);
        setSuccessDialogOpen(true);
      }
    } catch (err) {
      notify(err.message || 'Failed to place order', 'error');
    } finally {
      setPlacing(false);
    }
  };

  // PayPal integration: load SDK when paymentMethod === 'paypal'
  useEffect(() => {
    if (paymentMethod !== 'paypal') return;
    if (!VITE_APP_PAYPAL_CLIENT_ID) {
      console.warn('VITE_APP_PAYPAL_CLIENT_ID is not set');
      return;
    }

    // if already loaded, render
    const existing = document.getElementById('paypal-sdk');
    if (!existing) {
      const s = document.createElement('script');
      s.id = 'paypal-sdk';
      s.src = `https://www.paypal.com/sdk/js?client-id=${VITE_APP_PAYPAL_CLIENT_ID}&currency=USD`;
      s.async = true;
      s.onload = () => setPaypalLoaded(true);
      s.onerror = () => console.error('Failed to load PayPal SDK');
      document.body.appendChild(s);
    } else {
      setPaypalLoaded(true);
    }
  }, [paymentMethod]);

  // initialize buttons when SDK is ready
  useEffect(() => {
    if (paymentMethod !== 'paypal') return;
    if (!paypalLoaded) return;
    if (!paypalRef.current) return;
    if (!window.paypal) {
      console.error('paypal sdk not present on window');
      return;
    }

    // cleanup previous render
    paypalRef.current.innerHTML = '';

  const buttons = window.paypal.Buttons({
      createOrder: function (data, actions) {
        // Call server to create order
        const authHeader = (user && user.token) ? { Authorization: `Bearer ${user.token}` } : {};
        return fetch((VITE_API_URL || '') + '/api/paypal/create-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeader },
          credentials: 'include',
          body: JSON.stringify({ total, shippingFee: shippingCost || 0, tax: tax || 0 }),
        })
          .then((res) => res.json())
          .then((data) => {
            // Surface server errors (helpful during local dev)
            if (data && data.error) {
              console.error('create_order_error', data);
              throw new Error(data.error || 'Server error creating order');
            }
            if (!data || !data.id) {
              console.error('create_order_error', data);
              throw new Error('No order id from server');
            }
            return data.id;
          });
      },
      onApprove: function (data, actions) {
        // Capture on server
        const authHeader = (user && user.token) ? { Authorization: `Bearer ${user.token}` } : {};
        return fetch((VITE_API_URL || '') + '/api/paypal/capture-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeader },
          credentials: 'include',
          body: JSON.stringify({
            orderID: data.orderID,
            // include items and shipping snapshot so server can persist order
            items: (items || []).map((it) => ({ productId: it.productId || it.id, name: it.name, qty: it.qty || 1, price: it.price || 0, image: it.img || it.image || '' })),
            addressId: currentlySelectedId || null,
            shippingAddress: {
              name: shipping.name || '',
              phone: shipping.phone || '',
              address: shipping.address || '',
              city: shipping.city || '',
              postal: shipping.postal || '',
              region: shipping.region || '',
              full: `${shipping.address || ''}${shipping.city ? ', ' + shipping.city : ''}${shipping.postal ? ' ' + shipping.postal : ''}`.trim(),
            },
            shippingFee: shippingCost || 0,
            tax: tax || 0,
          }),
        })
          .then((res) => res.json())
          .then((resp) => {
            if (resp && resp.capture) {
              notify('Payment successful', 'success');
              // persist created order returned by server when available
              try { clearCart(); } catch (e) {}
              setCreatedOrder(resp.order || null);
              setSuccessDialogOpen(true);
            } else {
              notify('Payment captured but unexpected response', 'info');
            }
          })
          .catch((err) => {
            console.error('capture error', err);
            notify('Failed to capture payment', 'error');
          });
      },
      onError: function (err) {
        console.error('PayPal Buttons error', err);
        notify('PayPal error', 'error');
      },
    });

    // Render with guard: ensure the container is still attached to the document.
    const tryRender = (attempt = 0) => {
      try {
        if (!paypalRef.current || !document.body.contains(paypalRef.current)) {
          if (attempt < 5) {
            // retry a few times in case React hasn't attached the node yet
            setTimeout(() => tryRender(attempt + 1), 150);
            return;
          }
          console.error('PayPal render aborted: container missing from DOM');
          return;
        }
        buttons.render(paypalRef.current).catch((err) => console.error('Render paypal buttons failed', err));
      } catch (err) {
        console.error('Unexpected error while rendering PayPal buttons', err);
      }
    };
    tryRender();

    return () => {
      try {
        paypalRef.current && (paypalRef.current.innerHTML = '');
      } catch (e) {}
    };
  }, [paypalLoaded, paymentMethod, paypalRef, total]);

  return (
    <div className="container py-8 force-black-text">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2">
          <div className="p-4 rounded-2xl shadow bg-white/90 backdrop-blur">
            <h3 className="text-lg font-semibold mb-3">Shipping details</h3>
            {/* Show the current shipping address (filled from default on load or selected via modal) */}
            {shipping && shipping.address ? (
              <div className="mb-3">
                <div className={["p-2 rounded-md border flex items-center justify-between border-emerald-400 bg-emerald-50"].join(' ')}>
                  <div>
                    <div className="font-medium">{shipping.name} <span className="text-xs text-emerald-600">{defaultAddress && shipping.address === (defaultAddress.address || '') ? '(Default)' : ''}</span></div>
                    <div className="text-sm text-gray-600">{shipping.address}{shipping.city ? `, ${shipping.city}` : ''}{shipping.province ? `, ${shipping.province}` : ''}{shipping.region ? `, ${shipping.region}` : ''}</div>
                    <div className="text-sm text-gray-500">{shipping.phone}</div>
                  </div>
                  <div className="ml-3">
                    <Button onClick={openAddrModal} variant="outlined" size="small">Choose another address</Button>
                  </div>
                </div>
              </div>
            ) : defaultAddress ? (
              <div className="mb-3">
                <div className={["p-2 rounded-md border flex items-center justify-between border-emerald-400 bg-emerald-50"].join(' ')}>
                  <div>
                    <div className="font-medium">{defaultAddress.name} <span className="text-xs text-emerald-600">(Default)</span></div>
                    <div className="text-sm text-gray-600">{defaultAddress.address}, {defaultAddress.barangay}, {defaultAddress.city}, {defaultAddress.province}, {defaultAddress.region}</div>
                    <div className="text-sm text-gray-500">{defaultAddress.phone}</div>
                  </div>
                  <div className="ml-3">
                    <Button onClick={openAddrModal} variant="outlined" size="small">Choose another address</Button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mb-3 text-sm text-gray-500">No default address found. Please add one in your account settings before checking out.</div>
            )}

            <Divider className="my-4" />

            <h3 className="text-lg font-semibold mb-2">Payment</h3>
            <RadioGroup row value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
              <FormControlLabel value="paypal" control={<Radio />} label="Pay pal" />
              <FormControlLabel value="cod" control={<Radio />} label="Cash on delivery" />
            </RadioGroup>

            <div className="mt-4">
              <h4 className="font-semibold mb-2">Order items</h4>
              <div className="space-y-2">
                {items && items.length > 0 ? items.map((it) => (
                  <div key={it.id || it.productId} className="flex items-center gap-3 p-2 rounded-md border border-gray-100">
                    <div className="w-14 h-14 rounded-md overflow-hidden bg-gray-100">
                      <img src={it.img || it.image || SMALL_FALLBACK} alt={it.name} onError={handleSmallImgError} className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1">
                      <div className="font-medium">{it.name}</div>
                      <div className="text-sm text-gray-500">{formatCurrency(it.price || 0)}</div>
                      <div className="mt-1 flex items-center gap-2">
                        <button className="px-2 py-1 rounded-md border" onClick={() => changeQty(it.id, Math.max(1, (it.qty || 1) - 1))}>-</button>
                        <div className="px-3">{it.qty || 1}</div>
                        <button className="px-2 py-1 rounded-md border" onClick={() => changeQty(it.id, (it.qty || 1) + 1)}>+</button>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-medium">{formatCurrency((it.price || 0) * (it.qty || 1))}</div>
                      <div className="mt-2">
                        <IconButton size="small" onClick={() => removeItem(it.id)}>
                          <MdDeleteOutline />
                        </IconButton>
                      </div>
                    </div>
                  </div>
                )) : (
                  <div className="text-sm text-gray-500">Your cart is empty</div>
                )}
              </div>
            </div>
          </div>
        </div>

        <aside>
          <div className="p-4 rounded-2xl shadow bg-white/90 backdrop-blur sticky top-24">
            <h3 className="text-lg font-semibold mb-3">Order summary</h3>
            <div className="space-y-2 max-h-40 overflow-auto">
              {items && items.length > 0 ? items.map((it) => (
                <div key={it.id || it.productId} className="flex items-center justify-between">
                  <div className="text-sm">{it.name} x {it.qty || 1}</div>
                  <div className="text-sm font-medium">{formatCurrency((it.price || 0) * (it.qty || 1))}</div>
                </div>
              )) : <div className="text-sm text-gray-500">No items</div>}
            </div>

            <Divider className="my-3" />

            <div className="text-sm flex justify-between"><span>Subtotal</span><span>{formatCurrency(subtotal)}</span></div>
            <div className="text-sm flex justify-between"><span>Shipping</span><span>{formatCurrency(shippingCost)}</span></div>
            <div className="text-sm flex justify-between"><span>Tax (8%)</span><span>{formatCurrency(tax)}</span></div>
            {discount > 0 && <div className="text-sm flex justify-between text-emerald-600"><span>Discount</span><span>-{formatCurrency(discount)}</span></div>}

            <div className="mt-3 text-lg font-semibold flex justify-between"> <span>Total</span><span>{formatCurrency(total)}</span></div>

            <div className="mt-3">
              <div className="flex gap-2">
                <TextField size="small" placeholder="Coupon code" value={coupon} onChange={(e) => setCoupon(e.target.value)} fullWidth />
                <Button variant="contained" onClick={applyCoupon}>Apply</Button>
              </div>
            </div>

            <div className="mt-4">
              {paymentMethod === 'paypal' ? (
                <div>
                  <div ref={paypalRef} id="paypal-button-container" />
                  <div className="text-xs text-gray-500 mt-2">Powered by PayPal. You will be redirected to complete payment.</div>
                </div>
              ) : paymentMethod === 'cod' ? (
                <Button variant="contained" fullWidth onClick={placeOrder} disabled={placing} className="btn-gradient">{placing ? 'Placing...' : 'Place order'}</Button>
              ) : (
                <Button variant="contained" fullWidth disabled className="btn-gradient">Select a payment method</Button>
              )}
            </div>
          </div>
        </aside>
      </div>
    
      <Dialog open={addrModalOpen} onClose={closeAddrModal} maxWidth="sm" fullWidth>
        <DialogTitle>Choose an address</DialogTitle>
        <DialogContent>
          {savedAddresses && savedAddresses.length > 0 ? (
            <List>
              {savedAddresses.map((a) => {
                const isSelected = currentlySelectedId && (a.id === currentlySelectedId);
                return (
                  <ListItem key={a.id} divider selected={isSelected} sx={{ alignItems: 'flex-start' }}>
                    <ListItemText
                      primary={
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{a.name}</span>
                          {a.isDefault && <span className="text-xs text-emerald-600">(Default)</span>}
                          {isSelected && <span className="text-xs text-sky-600">(Selected)</span>}
                        </div>
                      }
                        secondaryTypographyProps={{ component: 'div' }}
                        secondary={<div className="text-sm text-gray-600">{a.address}{a.barangay ? `, ${a.barangay}` : ''}{a.city ? `, ${a.city}` : ''}</div>}
                    />
                    <div className="flex flex-col items-end gap-2">
                      <Tooltip title={a.isDefault ? 'Default address' : 'Set as default'}>
                        <span>
                          <IconButton size="small" onClick={() => handleSetDefault(a.id)}>
                            {a.isDefault ? <MdStar className="text-amber-500" /> : <MdStarBorder />}
                          </IconButton>
                        </span>
                      </Tooltip>
                      <Tooltip title="Delete address">
                        <span>
                          <IconButton size="small" color="error" onClick={() => handleDeleteAddress(a.id)}>
                            <MdDeleteOutline />
                          </IconButton>
                        </span>
                      </Tooltip>
                      <Tooltip title="Use this address">
                        <span>
                          <IconButton size="small" onClick={() => { setCurrentlySelectedId(a.id); applyAddress(a); closeAddrModal(); }}>
                            {isSelected ? <MdCheck className="text-sky-600" /> : <MdCheck className="opacity-40" />}
                          </IconButton>
                        </span>
                      </Tooltip>
                    </div>
                  </ListItem>
                );
              })}
            </List>
          ) : (
            <div className="text-sm text-gray-500 p-2">No saved addresses found.</div>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={closeAddrModal}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Order success dialog - Modern, Creative & Professional Design */}
      <Dialog open={successDialogOpen} onClose={() => setSuccessDialogOpen(false)} maxWidth="md" fullWidth>
        <DialogContent sx={{ p: 0, overflow: 'visible', background: 'transparent' }}>
          <style>{`
            .order-success-wrap { position: relative; min-height: 500px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); border-radius: 20px; overflow: hidden; }
            .order-success-confetti { position: absolute; inset: 0; pointer-events: none; }
            .order-success-confetti-piece { position: absolute; width: 12px; height: 12px; border-radius: 50%; opacity: 0.8; animation: confetti-fall 1200ms ease-out forwards; }
            @keyframes confetti-fall {
              0% { transform: translateY(-20px) rotate(0deg) scale(1); opacity: 1; }
              100% { transform: translateY(calc(100vh + 20px)) rotate(720deg) scale(0.8); opacity: 0; }
            }
            .order-success-card {
              position: relative;
              z-index: 10;
              background: rgba(255,255,255,0.98);
              backdrop-filter: blur(20px);
              border-radius: 16px;
              margin: 30px;
              padding: 40px;
              box-shadow: 0 25px 50px rgba(0,0,0,0.15);
              border: 1px solid rgba(255,255,255,0.2);
            }
            .order-success-icon {
              width: 80px;
              height: 80px;
              border-radius: 50%;
              background: linear-gradient(135deg, #10b981 0%, #059669 100%);
              display: flex;
              align-items: center;
              justify-content: center;
              box-shadow: 0 10px 25px rgba(16,185,129,0.3);
              margin: 0 auto 24px;
            }
            .order-success-title { font-size: 32px; font-weight: 700; color: #1f2937; text-align: center; margin-bottom: 8px; }
            .order-success-subtitle { font-size: 16px; color: #6b7280; text-align: center; margin-bottom: 32px; line-height: 1.5; }
            .order-success-details { display: flex; justify-content: space-between; align-items: center; margin-bottom: 32px; padding: 24px; background: #f8fafc; border-radius: 12px; }
            .order-success-detail-item { flex: 1; text-align: center; }
            .order-success-detail-label { font-size: 12px; color: #6b7280; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 4px; }
            .order-success-detail-value { font-size: 20px; font-weight: 600; color: #1f2937; }
            .order-success-total { color: #059669 !important; font-size: 24px !important; }
            .order-success-message { background: linear-gradient(135deg, rgba(16,185,129,0.05), rgba(59,130,246,0.05)); padding: 20px; border-radius: 12px; margin-bottom: 32px; border-left: 4px solid #10b981; }
            .order-success-message p { margin: 0; color: #374151; line-height: 1.6; }
            .order-success-actions { display: flex; gap: 16px; }
            .order-success-btn { flex: 1; padding: 14px 24px; border-radius: 12px; font-weight: 600; text-transform: none; font-size: 16px; transition: all 0.3s ease; }
            .order-success-btn-outline { background: transparent; border: 2px solid #d1d5db; color: #6b7280; }
            .order-success-btn-outline:hover { background: #f9fafb; border-color: #9ca3af; transform: translateY(-2px); }
            .order-success-btn-primary { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; border: none; }
            .order-success-btn-primary:hover { transform: translateY(-2px); box-shadow: 0 10px 25px rgba(102,126,234,0.4); }
            @media (max-width: 640px) {
              .order-success-wrap { margin: 0; border-radius: 0; min-height: 100vh; }
              .order-success-card { margin: 20px; padding: 24px; }
              .order-success-actions { flex-direction: column; }
              .order-success-btn { width: 100%; }
            }
          `}</style>

          <div className="order-success-wrap">
            {/* Animated Confetti */}
            <div className="order-success-confetti" aria-hidden="true">
              {Array.from({ length: 25 }).map((_, i) => (
                <div
                  key={i}
                  className="order-success-confetti-piece"
                  style={{
                    left: `${Math.random() * 100}%`,
                    background: ['#ef4444','#f59e0b','#10b981','#3b82f6','#8b5cf6','#ec4899','#84cc16'][i % 7],
                    animationDelay: `${Math.random() * 1000}ms`,
                    animationDuration: `${800 + Math.random() * 400}ms`
                  }}
                />
              ))}
            </div>

            <motion.div
              initial={{ scale: 0.8, opacity: 0, y: 50 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: "easeOut" }}
              className="order-success-card"
            >
              {/* Success Icon */}
              <div className="order-success-icon">
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.3, duration: 0.5, type: "spring", stiffness: 200 }}
                >
                  <MdCheckCircle className="text-white" size={40} />
                </motion.div>
              </div>

              {/* Title and Subtitle */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4, duration: 0.5 }}
              >
                <h1 className="order-success-title">Order Successfully Placed!</h1>
                <p className="order-success-subtitle">
                  Thank you for your purchase. Your order has been confirmed and is being processed.
                  We'll send you shipping updates at every step.
                </p>
              </motion.div>

              {/* Order Details */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5, duration: 0.5 }}
                className="order-success-details"
              >
                <div className="order-success-detail-item">
                  <div className="order-success-detail-label">Order Number</div>
                  <div className="order-success-detail-value">
                    {createdOrder ? (createdOrder.orderNumber || createdOrder.orderId || createdOrder._id || '—') : '—'}
                  </div>
                </div>
                <div className="order-success-detail-item">
                  <div className="order-success-detail-label">Estimated Delivery</div>
                  <div className="order-success-detail-value">3-5 Business Days</div>
                </div>
                <div className="order-success-detail-item">
                  <div className="order-success-detail-label">Total Amount</div>
                  <div className="order-success-detail-value order-success-total">
                    ₱{createdOrder && createdOrder.totalAmount ? (createdOrder.totalAmount.toLocaleString ? createdOrder.totalAmount.toLocaleString() : createdOrder.totalAmount) : '0.00'}
                  </div>
                </div>
              </motion.div>

              {/* Confirmation Message */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.6, duration: 0.5 }}
                className="order-success-message"
              >
                <p>
                  A confirmation email has been sent to <strong>{user?.email || 'your email address'}</strong>.
                  You can track your order status, view delivery updates, and manage your order from your account dashboard.
                </p>
              </motion.div>

              {/* Action Buttons */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.7, duration: 0.5 }}
                className="order-success-actions"
              >
                <Button
                  fullWidth
                  onClick={() => { setSuccessDialogOpen(false); navigate('/productListing'); }}
                  className="order-success-btn order-success-btn-outline"
                >
                  Continue Shopping
                </Button>
                <Button
                  fullWidth
                  onClick={() => { setSuccessDialogOpen(false); navigate('/myAccount/purchases'); }}
                  className="order-success-btn order-success-btn-primary"
                >
                  View Order Details
                </Button>
              </motion.div>
            </motion.div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Checkout;