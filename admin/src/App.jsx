import "./App.css";
import { createBrowserRouter, RouterProvider, Outlet, Link } from "react-router-dom";
import Header from "./Components/Header";
import Sidebar from "./Components/Sidebar";
import Dashboard from "./Pages/Dashboard";
import Products from "./Pages/Products";
import Login from "./Pages/Login";
import ForgotPassword from "./Pages/ForgotPassword";
import VerifyAccount from "./Pages/VerifyAccount";
import ChangePassword from "./Pages/ChangePassword";
import Signup from "./Pages/Signup";
import Profile from "./Pages/Profile";
import { SidebarProvider, useSidebar } from "./context/SidebarContext";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { DarkModeProvider } from "./context/DarkModeContext";
import HomeSliderBanners from "./Pages/HomeSliderBanners";
import ManageCategories from "./Pages/Category";
import Users from "./Pages/Users";
import Customers from "./Pages/Users/Customers";
import Admins from "./Pages/Users/Admins";
import TopProducts from "./Pages/Products/TopProducts";
import Coupons from "./Pages/Coupons";
import Orders from "./Pages/Orders";
import Returns from "./Pages/Returns";
import SideMenuCategories from "./Pages/SideMenuCategories";

const Layout = () => {
  const { isOpen } = useSidebar();
  const { isLogin } = useAuth();

  if (!isLogin) {
    return <Login />;
  }

  return (
    <section className="main pt-[60px]">
      <Header />
      <div className="contentMain flex" style={{ gap: 0 }}>
        <div
          className={`sidebarWrapper transition-all duration-300 ease-in-out`}
          style={{ width: 'var(--sidebar-width)' }}
        >
          <Sidebar />
        </div>

        <div
          className="contentRight py-4 px-5 transition-all duration-300"
          style={{ width: `calc(100% - var(--sidebar-width))` }}
        >
          <Outlet />
        </div>
      </div>
    </section>
  );
};

function App() {
  const router = createBrowserRouter([
    {
      path: "/forgot-password",
      element: (
        <DarkModeProvider>
          <AuthProvider>
            <ForgotPassword />
          </AuthProvider>
        </DarkModeProvider>
      ),
    },
    {
      path: "/signup",
      element: (
        <DarkModeProvider>
          <AuthProvider>
            <Signup />
          </AuthProvider>
        </DarkModeProvider>
      ),
    },
    {
      path: "/verify-account",
      element: (
        <DarkModeProvider>
          <AuthProvider>
            <VerifyAccount />
          </AuthProvider>
        </DarkModeProvider>
      ),
    },
    {
      path: "/change-password",
      element: (
        <DarkModeProvider>
          <AuthProvider>
            <ChangePassword />
          </AuthProvider>
        </DarkModeProvider>
      ),
    },
    {
      path: "/",
      // show a friendly error element for unknown routes
      errorElement: (
        <div className="p-6 text-center">
          <h2 className="text-2xl font-bold mb-2">Page not found (404)</h2>
          <p className="mb-4 text-slate-600">The page you requested could not be found.</p>
          <Link to="/" className="px-4 py-2 bg-blue-600 text-white rounded">Go home</Link>
        </div>
      ),
      element: (
        <DarkModeProvider>
          <AuthProvider>
            <SidebarProvider>
              <Layout />
            </SidebarProvider>
          </AuthProvider>
        </DarkModeProvider>
      ),
      children: [
        {
          index: true,
          element: <Dashboard />,
        },
        {
          path: "products",
          element: <Products />,
        },
        {
          path: "product/top",
          element: <TopProducts />,
        },
        {
          path: "orders",
          element: <Orders />,
        },
        {
          path: "returns",
          element: <Returns />,
        },
        {
          path: "categories",
          element: <ManageCategories />,
        },
        {
          path: "side-menu-categories",
          element: <SideMenuCategories />,
        },
        {
          path: "banners",
          element: <HomeSliderBanners />,
        },
        {
          path: "coupons",
          element: <Coupons />,
        },
        {
          path: "users/admins",
          element: <Admins />,
        },
        {
          path: "users/customers",
          element: <Customers />,
        },
        {
          path: "profile",
          element: <Profile />,
        },
      ],
    },
  ]);

  return <RouterProvider router={router} />;
}

export default App;
