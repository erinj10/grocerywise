import React, { createContext, useCallback, useContext, useState } from 'react';
import { Snackbar, Alert } from '@mui/material';

const NotificationsContext = createContext(null);

export const NotificationsProvider = ({ children }) => {
  const [snack, setSnack] = useState({ open: false, message: '', severity: 'info' });

  const notify = useCallback((message, severity = 'info', duration = 3000) => {
    setSnack({ open: true, message, severity, duration });
  }, []);

  const handleClose = () => setSnack(s => ({ ...s, open: false }));

  return (
    <NotificationsContext.Provider value={{ notify }}>
      {children}
      <Snackbar open={snack.open} autoHideDuration={snack.duration || 3000} onClose={handleClose}>
        <Alert onClose={handleClose} severity={snack.severity} sx={{ width: '100%' }}>
          {snack.message}
        </Alert>
      </Snackbar>
    </NotificationsContext.Provider>
  );
};

export const useNotifications = () => {
  const ctx = useContext(NotificationsContext);
  if (!ctx) throw new Error('useNotifications must be used within NotificationsProvider');
  return ctx;
};

export default NotificationsContext;
