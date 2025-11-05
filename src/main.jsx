import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { SettingsProvider } from './context/SettingsContext.jsx'
import { NotificationsProvider } from './context/NotificationsContext.jsx'
import { CartProvider } from './context/CartContext.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
      <SettingsProvider>
      <NotificationsProvider>
        <CartProvider>
            <App />
        </CartProvider>
      </NotificationsProvider>
    </SettingsProvider>
  </StrictMode>,
)
