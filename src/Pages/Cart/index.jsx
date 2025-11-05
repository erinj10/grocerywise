import React, { useMemo, useState } from 'react';
import { Box, Typography, List, ListItem, ListItemAvatar, Avatar, ListItemText, TextField, IconButton, Button, Divider, InputAdornment } from '@mui/material';
import { MdDeleteOutline, MdOutlineShoppingCart, MdRemove, MdAdd } from 'react-icons/md';
import { FaRegBookmark } from 'react-icons/fa';
import Tooltip from '@mui/material/Tooltip';
import { useCart } from '../../context/CartContext.jsx';
import { useSettings } from '../../context/SettingsContext.jsx';
import { useNavigate, Link } from 'react-router-dom';
import { useNotifications } from '../../context/NotificationsContext.jsx';

const Cart = () => {
    const { items, saved, changeQty, removeItem, clearCart, saveForLater, moveToCart } = useCart();
    const { formatCurrency } = useSettings();
    const navigate = useNavigate();

        const [coupon, setCoupon] = useState('');
        const [applied, setApplied] = useState(null);
        const { notify } = useNotifications();

        const subtotal = useMemo(() => items.reduce((s, it) => s + (it.price * (it.qty || 1)), 0), [items]);
        const taxRate = 0.08;
        const shipping = subtotal > 50 || applied === 'FREESHIP' ? 0 : 3.5;
        const discount = (() => {
            if (!applied) return 0;
            if (applied === 'SAVE10') return subtotal * 0.1;
            return 0;
        })();
        const tax = Math.max(0, (subtotal - discount) * taxRate);
        const total = Math.max(0, subtotal - discount + tax + shipping);

        if (!items || items.length === 0) {
        return (
            <Box sx={{ maxWidth: 1100, mx: 'auto', p: 4 }}>
                <Typography variant="h4" sx={{ mb: 2 }}>Your cart</Typography>
                <Box sx={{ py: 8, textAlign: 'center' }}>
                    <MdOutlineShoppingCart size={44} />
                    <Typography variant="body1" sx={{ mt: 2, color: 'text.secondary' }}>Your cart is empty.</Typography>
                    <Button component={Link} to="/" variant="contained" sx={{ mt: 3 }}>Continue shopping</Button>
                </Box>
            </Box>
        );
    }

        return (
        <Box sx={{ maxWidth: 1100, mx: 'auto', p: 4 }}>
          <Typography variant="h4" sx={{ mb: 2 }}>Your cart</Typography>

          <Box sx={{ borderRadius: 2, p: '2px', background: 'linear-gradient(90deg, rgba(16,185,129,0.12), rgba(59,130,246,0.12), rgba(168,85,247,0.12))', '&:hover': { transform: 'translateY(-4px)', boxShadow: (theme) => theme.shadows[6] }, transition: 'transform 220ms ease, box-shadow 220ms ease' }}>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '2fr 360px' }, gap: 3, borderRadius: 2, p: 3,
              bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(6,10,20,0.44)' : 'rgba(255,255,255,0.38)',
              border: (theme) => theme.palette.mode === 'dark' ? '1px solid rgba(255,255,255,0.06)' : '1px solid rgba(255,255,255,0.12)',
              backdropFilter: 'saturate(120%) blur(10px)', WebkitBackdropFilter: 'saturate(120%) blur(10px)', boxShadow: (theme) => theme.palette.mode === 'dark' ? '0 8px 30px rgba(2,6,23,0.6)' : '0 10px 30px rgba(2,6,23,0.08)',
              '@keyframes itemEnter': { '0%': { opacity: 0, transform: 'translateY(14px) scale(0.995)' }, '60%': { opacity: 0.6, transform: 'translateY(6px) scale(0.998)' }, '100%': { opacity: 1, transform: 'translateY(0) scale(1)' } }
            }}>

              {/* left: items list */}
              <Box>
                <List>
                  {items.map((it, idx) => (
                    <ListItem key={it.id} sx={{ alignItems: 'flex-start', py: 2, animation: `itemEnter 420ms ease ${idx * 40}ms both` }}>
                      <ListItemAvatar sx={{ mr: 2 }}>
                        <Avatar variant="rounded" src={it.img} alt={it.name} sx={{ width: 96, height: 80 }} />
                      </ListItemAvatar>
                      <ListItemText
                        primary={<Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', minWidth: 0 }}>
                          <Typography sx={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{it.name}</Typography>
                          <Typography sx={{ fontWeight: 700 }}>{formatCurrency((it.price * (it.qty || 1)))}</Typography>
                        </Box>}
                        secondaryTypographyProps={{ component: 'div' }}
                        secondary={
                          <Box sx={{ mt: 1 }}>
                            <Typography variant="body2" sx={{ color: 'text.secondary' }}>{formatCurrency(it.price)} each</Typography>
                            <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', mt: 1 }}>
                              <Box sx={{ display: 'flex', alignItems: 'center', border: (theme) => `1px solid ${theme.palette.divider}`, borderRadius: 1 }}>
                                <IconButton size="small" onClick={() => { changeQty(it.id, (it.qty || 1) - 1); notify('Quantity updated', 'info'); }} aria-label="decrease"><MdRemove /></IconButton>
                                <TextField inputProps={{ 'aria-label': `Quantity for ${it.name}`, min: 1 }} size="small" type="number" value={it.qty} onChange={(e) => changeQty(it.id, e.target.value)} sx={{ width: 76 }} />
                                <IconButton size="small" onClick={() => { changeQty(it.id, (it.qty || 1) + 1); notify('Quantity updated', 'info'); }} aria-label="increase"><MdAdd /></IconButton>
                              </Box>
                              <Tooltip title="Save for later"><IconButton onClick={() => { saveForLater(it.id); notify('Saved for later', 'info'); }} aria-label={`Save ${it.name} for later`} size="small" sx={{ borderRadius: 1 }}><FaRegBookmark /></IconButton></Tooltip>
                              <Tooltip title="Remove"><IconButton onClick={() => { removeItem(it.id); notify('Removed from cart', 'info'); }} aria-label={`Remove ${it.name}`}><MdDeleteOutline /></IconButton></Tooltip>
                            </Box>
                          </Box>
                        }
                      />
                    </ListItem>
                  ))}
                </List>

                {saved.length > 0 && (
                  <Box sx={{ mt: 4 }}>
                    <Typography variant="h6" sx={{ mb: 1 }}>Saved for later</Typography>
                    <List>
                      {saved.map((s) => (
                        <ListItem key={s.id} secondaryAction={<Tooltip title="Move to cart"><IconButton onClick={() => { moveToCart(s.id); notify('Moved to cart', 'info'); }} aria-label={`Move ${s.name} to cart`}><MdOutlineShoppingCart /></IconButton></Tooltip>}>
                          <ListItemAvatar sx={{ mr: 2 }}><Avatar src={s.img} variant="rounded" /></ListItemAvatar>
                          <ListItemText primary={s.name} secondary={formatCurrency(s.price)} />
                        </ListItem>
                      ))}
                    </List>
                  </Box>
                )}
              </Box>

              {/* right: order summary (gradient + glass, sticky) */}
              <Box sx={{ p: '2px', borderRadius: 2, background: 'linear-gradient(90deg, rgba(16,185,129,0.12), rgba(59,130,246,0.12), rgba(168,85,247,0.12))', transition: 'transform 220ms ease, box-shadow 220ms ease', '&:hover': { transform: 'translateY(-4px)', boxShadow: (theme) => theme.shadows[6] } }}>
                <Box sx={{ borderRadius: 1.5, p: 2, height: 'fit-content', bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(6,10,20,0.44)' : 'rgba(255,255,255,0.38)', border: (theme) => theme.palette.mode === 'dark' ? '1px solid rgba(255,255,255,0.06)' : '1px solid rgba(255,255,255,0.12)', backdropFilter: 'saturate(120%) blur(10px)', WebkitBackdropFilter: 'saturate(120%) blur(10px)', boxShadow: (theme) => theme.palette.mode === 'dark' ? '0 8px 30px rgba(2,6,23,0.6)' : '0 10px 30px rgba(2,6,23,0.08)', position: { md: 'sticky' }, top: { md: 96 }, zIndex: 3 }}>
                  <Typography variant="subtitle1" sx={{ mb: 1 }}>Order summary</Typography>
                  <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>
                    <TextField size="small" placeholder="Coupon code" value={coupon} onChange={(e) => setCoupon(e.target.value)} sx={{ flex: 1 }} InputProps={{ endAdornment: <InputAdornment position="end"><Button size="small" onClick={() => { const code = String(coupon || '').trim().toUpperCase(); if (!code) return notify('Enter a coupon code', 'error'); if (code === 'SAVE10' || code === 'FREESHIP') { setApplied(code); notify('Coupon applied', 'success'); } else { setApplied(null); notify('Invalid coupon', 'error'); } }}>Apply</Button></InputAdornment> }} />
                  </Box>

                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}><Typography variant="body2" sx={{ color: 'text.secondary' }}>Subtotal</Typography><Typography variant="body2">{formatCurrency(subtotal)}</Typography></Box>
                  {applied && (<Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}><Typography variant="body2" sx={{ color: 'text.secondary' }}>Discount ({applied})</Typography><Typography variant="body2">-{formatCurrency(discount)}</Typography></Box>)}
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}><Typography variant="body2" sx={{ color: 'text.secondary' }}>Tax</Typography><Typography variant="body2">{formatCurrency(tax)}</Typography></Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}><Typography variant="body2" sx={{ color: 'text.secondary' }}>Shipping</Typography><Typography variant="body2">{formatCurrency(shipping)}</Typography></Box>

                  <Divider sx={{ my: 1 }} />

                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}><Typography variant="h6">Total</Typography><Typography variant="h6">{formatCurrency(total)}</Typography></Box>

                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Button variant="contained" onClick={() => navigate('/checkout')}>Checkout</Button><Button variant="outlined" onClick={clearCart}>Clear cart</Button></Box>
                </Box>
              </Box>

            </Box>
          </Box>
        </Box>
    );
};

export default Cart;