import React, { useEffect, useMemo, useState } from 'react';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import TextField from '@mui/material/TextField';
import Avatar from '@mui/material/Avatar';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import ListItemAvatar from '@mui/material/ListItemAvatar';
import Typography from '@mui/material/Typography';
import Box from '@mui/material/Box';
import { Link, useNavigate } from 'react-router-dom';
import { MdOutlineShoppingCart } from 'react-icons/md';
import { IoCloseSharp } from 'react-icons/io5';
import { FaRegBookmark } from 'react-icons/fa';
import { MdDeleteOutline } from 'react-icons/md';
import Tooltip from '@mui/material/Tooltip';
import { useNotifications } from '../../context/NotificationsContext.jsx';
import { useCart } from '../../context/CartContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLoginModal } from '../../context/LoginModalContext.jsx';
import { useSettings } from '../../context/SettingsContext.jsx';

const CART_KEY = 'app.cart';
const SAVED_KEY = 'app.saved';

const sample = [
  { id: 1, name: 'Mango', price: 4.5, qty: 2, img: 'https://images.unsplash.com/photo-1542831371-29b0f74f9713?w=160' },
  { id: 2, name: 'Salmon', price: 9.9, qty: 1, img: 'https://images.unsplash.com/photo-1553621042-f6e147245754?w=160' },
];

const CartPanel = ({ open = false, onClose = () => {} }) => {
  const { items, saved, changeQty, removeItem, clearCart, saveForLater, moveToCart } = useCart();
  const { user } = useAuth();
  const [coupon, setCoupon] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [loadingCoupon, setLoadingCoupon] = useState(false);
  const { notify } = useNotifications();
  const navigate = useNavigate();
  const { openLogin } = useLoginModal();
  const { formatCurrency } = useSettings();

  const subtotal = useMemo(() => items.reduce((s, it) => s + (it.price * (it.qty || 1)), 0), [items]);
  const taxRate = 0.08; // 8%
  const shipping = subtotal > 50 || appliedCoupon === 'FREESHIP' ? 0 : 3.5;
  const discount = (() => {
    if (!appliedCoupon) return 0;
    if (appliedCoupon === 'SAVE10') return subtotal * 0.10;
    return 0;
  })();
  const tax = Math.max(0, (subtotal - discount) * taxRate);
  const total = Math.max(0, subtotal - discount + tax + shipping);

  // wrap changeQty/remove/save to provide optimistic notifications
  const optimisticChangeQty = (id, qty) => {
    try {
      changeQty(id, qty);
    } catch (err) {
      notify('Unable to update quantity', 'error');
    }
  };

  const optimisticRemove = (id) => {
    try {
      removeItem(id);
      notify('Removed item from cart', 'info');
    } catch (err) {
      notify('Unable to remove item', 'error');
    }
  };

  const optimisticSaveForLater = (id) => {
    try {
      saveForLater(id);
      notify('Saved for later', 'info');
    } catch (err) {
      notify('Unable to save for later', 'error');
    }
  };

  const applyCoupon = async () => {
    if (!coupon) return notify('Enter a coupon code', 'error');
    setLoadingCoupon(true);
    // simulate async verification
    await new Promise((r) => setTimeout(r, 600));
    const code = String(coupon || '').trim().toUpperCase();
    if (code === 'SAVE10' || code === 'FREESHIP') {
      setAppliedCoupon(code);
      notify('Coupon applied', 'success');
    } else {
      setAppliedCoupon(null);
      notify('Invalid coupon', 'error');
    }
    setLoadingCoupon(false);
  };

  const totalCount = items?.reduce((s, i) => s + (i.qty || 1), 0) || 0;

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      PaperProps={{
        sx: {
          width: 420,
          maxWidth: '100vw',
          p: 0,
          borderRadius: 2,
          // keep the drawer shell mostly transparent so inner glass panel shows
          background: 'transparent',
          boxShadow: (theme) => theme.palette.mode === 'dark' ? '0 12px 40px rgba(2,6,23,0.6)' : '0 16px 48px rgba(2,6,23,0.12)',
          // ensure overflow hidden so rounded corners clip inner frosted element
          overflow: 'hidden',
        }
      }}
    >
      {/* inner frosted glass panel */}
  <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', borderRadius: 1.5, overflow: 'hidden', position: 'relative', p: 0,
    // glass-morphism core
    bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(6,10,20,0.44)' : 'rgba(255,255,255,0.38)',
    border: (theme) => theme.palette.mode === 'dark' ? '1px solid rgba(255,255,255,0.06)' : '1px solid rgba(255,255,255,0.12)',
    backdropFilter: 'saturate(120%) blur(10px)',
    WebkitBackdropFilter: 'saturate(120%) blur(10px)',
    boxShadow: (theme) => theme.palette.mode === 'dark' ? '0 8px 30px rgba(2,6,23,0.6)' : '0 10px 30px rgba(2,6,23,0.08)'
  }}>
        <Box sx={{ p: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <MdOutlineShoppingCart size={22} />
            <Typography variant="h6">Your cart</Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary', ml: 1 }}>{totalCount} item(s)</Typography>
          </Box>
          <IconButton onClick={onClose} aria-label="Close cart"><IoCloseSharp /></IconButton>
  </Box>

  <Divider />

  <Box sx={{ p: 2, flex: 1, overflow: 'auto' }}>
          {!user ? (
            <Box sx={{ textAlign: 'center', py: 6 }}>
              <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2 }}>Please sign in to view your cart and continue shopping.</Typography>
              <Button
                onClick={() => { onClose(); openLogin(); }}
                sx={{ mt: 2 }}
                variant="contained"
              >Sign in</Button>
            </Box>
          ) : items.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 6 }}>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>Your cart is empty.</Typography>
              <Button component={Link} to="/productListing" onClick={onClose} sx={{ mt: 2 }} variant="contained">Shop now</Button>
            </Box>
          ) : (
            <List>
              {items.map((it) => (
                <ListItem key={it.id} sx={{ alignItems: 'flex-start' }}>
                  <ListItemAvatar sx={{ mr: 1.25 }}> {/* add spacing between image and text */}
                      <Avatar variant="rounded" src={it.img} alt={it.name} sx={{ width: 72, height: 64, display: { xs: 'none', sm: 'block' } }} />
                  </ListItemAvatar>
                  <ListItemText
                    primary={<Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', minWidth: 0 }}>
                      <Typography sx={{ fontWeight: 600 }}>{it.name}</Typography>
                        <Typography sx={{ fontWeight: 700 }}>{formatCurrency((it.price * (it.qty || 1)))}</Typography>
                    </Box>}
                    secondaryTypographyProps={{ component: 'div' }}
                    secondary={
                      <Box sx={{ mt: 1 }}>
                          <Typography variant="body2" sx={{ color: 'text.secondary' }}>{formatCurrency(it.price)} each</Typography>
                          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', mt: 1 }}>
                              <TextField inputProps={{ 'aria-label': `Quantity for ${it.name}`, min: 1 }} size="small" type="number" value={it.qty} onChange={(e) => optimisticChangeQty(it.id, e.target.value)} sx={{ width: 96 }} />
                              <Tooltip title="Save for later">
                                <IconButton onClick={() => optimisticSaveForLater(it.id)} aria-label={`Save ${it.name} for later`} sx={{
                                  bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.02)' : 'rgba(16,185,129,0.06)',
                                  color: (theme) => theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.9)' : 'rgba(16,185,129,0.96)',
                                  p: 0.7,
                                  borderRadius: 1.2,
                                  transition: 'transform 140ms ease, box-shadow 140ms ease, background 140ms ease',
                                  '&:hover': {
                                    transform: 'translateY(-2px)',
                                    background: (theme) => theme.palette.mode === 'dark' ? 'linear-gradient(90deg, rgba(16,185,129,0.14), rgba(59,130,246,0.08))' : 'linear-gradient(90deg, rgba(16,185,129,0.12), rgba(16,185,129,0.04))'
                                  }
                                }}>
                                  <FaRegBookmark />
                                </IconButton>
                              </Tooltip>
                              <Tooltip title="Remove">
                                <IconButton onClick={() => optimisticRemove(it.id)} aria-label={`Remove ${it.name}`} sx={{
                                  bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.02)' : 'rgba(239,68,68,0.06)',
                                  color: (theme) => theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.9)' : 'rgba(239,68,68,0.9)',
                                  p: 0.7,
                                  borderRadius: 1.2,
                                  transition: 'transform 140ms ease, box-shadow 140ms ease, background 140ms ease',
                                  '&:hover': {
                                    transform: 'translateY(-2px)',
                                    background: (theme) => theme.palette.mode === 'dark' ? 'linear-gradient(90deg, rgba(239,68,68,0.14), rgba(255,255,255,0.02))' : 'linear-gradient(90deg, rgba(239,68,68,0.12), rgba(239,68,68,0.04))'
                                  }
                                }}>
                                  <MdDeleteOutline />
                                </IconButton>
                              </Tooltip>
                          </Box>
                      </Box>
                    }
                  />
                </ListItem>
              ))}
            </List>
          )}
        </Box>

        <Divider />

        <Box sx={{ p: 2 }}>
          <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>
            <TextField size="small" value={coupon} onChange={(e) => setCoupon(e.target.value)} placeholder="Coupon code" sx={{ flex: 1 }} />
            <Button variant="contained" disabled={loadingCoupon} onClick={applyCoupon}>Apply</Button>
          </Box>

          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>Subtotal</Typography>
            <Typography variant="body2">{formatCurrency(subtotal)}</Typography>
          </Box>
          {appliedCoupon && (
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>Discount ({appliedCoupon})</Typography>
              <Typography variant="body2">-{formatCurrency(discount)}</Typography>
            </Box>
          )}
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>Tax</Typography>
            <Typography variant="body2">{formatCurrency(tax)}</Typography>
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>Shipping</Typography>
            <Typography variant="body2">{formatCurrency(shipping)}</Typography>
          </Box>

          <Divider sx={{ my: 1 }} />

          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
            <Typography variant="h6">Total</Typography>
            <Typography variant="h6">{formatCurrency(total)}</Typography>
          </Box>

          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button variant="outlined" fullWidth onClick={clearCart}>Clear</Button>
            <Button
              variant="contained"
              fullWidth
              onClick={() => { onClose(); navigate('/cart'); }}
              startIcon={<MdOutlineShoppingCart />}
              sx={(theme) => ({
                background: theme.palette.mode === 'dark' ? 'linear-gradient(90deg, rgba(59,130,246,0.14), rgba(99,102,241,0.12))' : 'linear-gradient(90deg, rgba(16,185,129,0.06), rgba(59,130,246,0.06))',
                color: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.92)' : 'rgba(16,30,25,0.9)',
                border: theme.palette.mode === 'dark' ? '1px solid rgba(255,255,255,0.06)' : '1px solid rgba(16,185,129,0.12)',
                backdropFilter: 'blur(6px)',
                WebkitBackdropFilter: 'blur(6px)',
                px: 2,
                py: 1.1,
                borderRadius: 1,
                textTransform: 'none',
                fontWeight: 600,
                transition: 'transform 150ms ease, box-shadow 150ms ease',
                '&:hover': {
                  transform: 'translateY(-3px)',
                  boxShadow: theme.palette.mode === 'dark' ? '0 8px 24px rgba(2,6,23,0.6)' : '0 8px 20px rgba(16,185,129,0.08)'
                },
                '&:focus': {
                  outline: '2px solid',
                  outlineColor: theme.palette.mode === 'dark' ? 'rgba(59,130,246,0.22)' : 'rgba(16,185,129,0.16)'
                }
              })}
            >View cart</Button>
            <Button
              variant="contained"
              fullWidth
              disabled={items.length === 0}
              onClick={() => { onClose(); navigate('/checkout'); }}
              className="btn-gradient"
              sx={{
                boxShadow: (theme) => theme.palette.mode === 'dark' ? '0 6px 18px rgba(59,130,246,0.12)' : '0 8px 22px rgba(16,185,129,0.16)',
                transition: 'transform 160ms ease, box-shadow 160ms ease, filter 160ms ease',
                '&:hover': {
                  transform: 'translateY(-2px)',
                  boxShadow: (theme) => theme.palette.mode === 'dark' ? '0 10px 30px rgba(59,130,246,0.18)' : '0 14px 40px rgba(16,185,129,0.22)',
                  filter: 'brightness(1.03)'
                },
                // small accent glow matching the gradient
                '&::after': {
                  content: '""',
                  position: 'absolute',
                  inset: 0,
                  borderRadius: 1,
                  boxShadow: (theme) => theme.palette.mode === 'dark' ? '0 4px 18px rgba(59,130,246,0.12)' : '0 6px 24px rgba(16,185,129,0.12)',
                  zIndex: -1,
                }
              }}
            >Checkout</Button>
          </Box>

          {saved.length > 0 && (
            <Box sx={{ mt: 2 }}>
              <Typography variant="subtitle2">Saved for later</Typography>
              <List>
                {saved.map((s) => (
                  <ListItem key={s.id} secondaryAction={
                    <Tooltip title="Move to cart">
                      <IconButton onClick={() => moveToCart(s.id)} aria-label={`Move ${s.name} to cart`} sx={{
                        bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.02)' : 'rgba(16,185,129,0.06)',
                        color: (theme) => theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.9)' : 'rgba(16,185,129,0.96)',
                        p: 0.7,
                        borderRadius: 1.2,
                        transition: 'transform 140ms ease, box-shadow 140ms ease, background 140ms ease',
                        '&:hover': {
                          transform: 'translateY(-2px)',
                          background: (theme) => theme.palette.mode === 'dark' ? 'linear-gradient(90deg, rgba(16,185,129,0.14), rgba(59,130,246,0.08))' : 'linear-gradient(90deg, rgba(16,185,129,0.12), rgba(16,185,129,0.04))'
                        }
                      }}>
                        <MdOutlineShoppingCart />
                      </IconButton>
                    </Tooltip>
                  }>
                      <ListItemAvatar sx={{ mr: 1.25 }}>
                        <Avatar src={s.img} variant="rounded" />
                      </ListItemAvatar>
                      <ListItemText primary={s.name} secondary={formatCurrency(s.price)} sx={{ minWidth: 0 }} />
                  </ListItem>
                ))}
              </List>
            </Box>
          )}
        </Box>
      </Box>
    </Drawer>
  );
};

export default CartPanel;
