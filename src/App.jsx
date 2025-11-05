
import React, { useState } from 'react';
import './App.css'
import Header from "./components/Header/Header";
import { AuthProvider } from './context/AuthContext.jsx';
import Home from './Pages/Home'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import ProductListing from './Pages/ProductListing';
import Footer from './components/Footer';
import ProductDetails from './Pages/ProductDetails';
import Login from './Pages/Login';
import Register from './Pages/Register';
import CartPanel from './components/CartPanel';
import Cart from './Pages/Cart';
import Verify from './Pages/Verify';
import ResetPassword from './Pages/ResetPassword';
import PasswordChange from './Pages/PasswordChange';
import toast, { Toaster } from 'react-hot-toast';
import ForgotPassword from './Pages/ForgotPassword';
import Checkout from './Pages/Checkout';
import OrderDetail from './Pages/OrderDetail';
import { LoginModalProvider } from './context/LoginModalContext.jsx'
import MyAccount from './Pages/MyAccount/index.jsx';
import Dashboard from './Pages/Dashboard';

function App() {

  const apiUrl = import.meta.env.VITE_API_URL;
  
  const [openCartPanel, setOpenCartPanel] = useState(false);

  const setCartOpen = (open) => setOpenCartPanel(open);

  const openAlertBox=(status)=>{
    if(status==="success"){
      toast.success(msg)
  }
  if(status==="Error"){
      toast.error(msg)
}
  }

  const values = {
    openAlertBox
  }

  return (
    <>
      <BrowserRouter>
        <AuthProvider>
          <LoginModalProvider>
            <Header onOpenCart={() => setCartOpen(true)} />
            <Routes>
            <Route path={'/'} exact={true} element={<Home/>}/>
            <Route path={'/productListing'} exact={true} element={<ProductListing/>}/>
            <Route path={'/product/:id'} exact={true} element={<ProductDetails/>}/>
            <Route path={'/login'} exact={true} element={<Login/>}/>
            <Route path={'/register'} exact={true} element={<Register/>}/>
            <Route path={'/cart'} exact={true} element={<Cart/>}/>
            <Route path={'/verify'} exact={true} element={<Verify/>}/>
            <Route path={'/forgot-password'} exact={true} element={<ForgotPassword/>}/>
            <Route path={'/reset-password'} exact={true} element={<ResetPassword/>}/>
            <Route path={'/password-change'} exact={true} element={<PasswordChange/>}/>
            <Route path={'/checkout'} exact={true} element={<Checkout/>}/>
            <Route path={'/order/:id'} exact={true} element={<OrderDetail/>}/>
            <Route path={'/account/dashboard'} exact={true} element={<Dashboard/>}/>
            <Route path={'/my-purchases'} exact={true} element={<MyAccount/>}/>
            <Route path={'/wishlist'} exact={true} element={<MyAccount/>}/>
            <Route path={'/myAccount'} exact={true} element={<MyAccount/>}/>
            <Route path={'/myAccount/:section'} exact={true} element={<MyAccount/>}/>
            <Route path={'/myAccount/:section/:sub'} exact={true} element={<MyAccount/>}/>
            </Routes>
            <Footer />
            <CartPanel open={openCartPanel} onClose={() => setCartOpen(false)} />
          </LoginModalProvider>
        </AuthProvider>
      </BrowserRouter>
      <Toaster />
    </>
  )
}

export default App;
