import React, { createContext, useContext, useState } from 'react';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import IconButton from '@mui/material/IconButton';
import CloseIcon from '@mui/icons-material/Close';
import Login from '../Pages/Login';

const LoginModalContext = createContext(null);

export const LoginModalProvider = ({ children }) => {
  const [open, setOpen] = useState(false);

  const openLogin = () => setOpen(true);
  const closeLogin = () => setOpen(false);

  return (
    <LoginModalContext.Provider value={{ open, openLogin, closeLogin }}>
      {children}
      <Dialog open={open} onClose={closeLogin} maxWidth="xs" fullWidth>
        <DialogContent sx={{ position: 'relative', px: 2, pt: 2 }}>
          <IconButton
            aria-label="Close login"
            onClick={closeLogin}
            sx={{ position: 'absolute', top: 8, right: 8, zIndex: 10 }}
            size="large"
          >
            <CloseIcon />
          </IconButton>
          <Login onSuccess={closeLogin} />
        </DialogContent>
      </Dialog>
    </LoginModalContext.Provider>
  );
};

export const useLoginModal = () => {
  const ctx = useContext(LoginModalContext);
  if (!ctx) throw new Error('useLoginModal must be used within LoginModalProvider');
  return ctx;
};

export default LoginModalContext;
