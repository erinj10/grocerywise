import React, { useState } from "react";
import { useSidebar } from "../../context/SidebarContext";
import { useAuth } from "../../context/AuthContext";
import { RxDashboard } from "react-icons/rx";
import { FaRegImage, FaAngleDown, FaTicketAlt } from "react-icons/fa";
import { FiUsers, FiRefreshCw, FiUser, FiShield } from "react-icons/fi";
import { BiCategoryAlt } from "react-icons/bi";
import { io as ioClient } from 'socket.io-client';
import { MdOutlineProductionQuantityLimits } from "react-icons/md";
import { HiOutlineShoppingBag } from "react-icons/hi";
import { IoLogOutOutline } from "react-icons/io5";
import { Collapse } from "react-collapse";
import { Link } from "react-router-dom";

const Sidebar = () => {
  const [submenuIndex, setSubmenuIndex] = useState(null);
  const { isOpen, toggle } = useSidebar();
  const { logout } = useAuth();

  const [cats, setCats] = useState([]);

  React.useEffect(() => {
    let mounted = true;
    const fetchCats = async () => {
      try {
        const API_BASE = import.meta.env.VITE_API_URL || '';
        if (!API_BASE) return;
        const res = await fetch(`${API_BASE}/api/category`, { credentials: 'include' });
        if (!res.ok) return;
        const body = await res.json();
        if (!mounted) return;
        const flat = [];
        const walk = (nodes) => {
          (nodes || []).forEach(n => {
            flat.push({ id: n._id || n.id, name: n.name });
            if (Array.isArray(n.children) && n.children.length) walk(n.children);
          });
        };
        walk(body?.data || []);
        setCats(flat);
      } catch (e) {
        // ignore
      }
    };
    fetchCats();
    const API_BASE = import.meta.env.VITE_API_URL || '';
    if (!API_BASE) return () => { mounted = false; };
    const socket = ioClient(API_BASE, { withCredentials: true });
    const handler = () => fetchCats();
    socket.on('categories:changed', handler);
    return () => { mounted = false; try { socket.off('categories:changed', handler); socket.close(); } catch (e) {} };
  }, []);

  const toggleSubMenu = (index) => {
    setSubmenuIndex(submenuIndex === index ? null : index);
  };

  const handleClick = (label) => {
    console.log(`${label} clicked`);
  };

  return (
  <div className={`sidebar fixed top-0 left-0 bg-white dark:bg-slate-800 h-full border-r border-[rgba(0,0,0,0.1)] dark:border-slate-700 py-4 shadow-lg z-[70]`} style={{ width: 'var(--sidebar-width)', transition: 'width 320ms cubic-bezier(.2,.8,.2,1)' }}>
      {/* Logo */}
      <div className={`py-2 w-full flex justify-center`}>
        <button
          onClick={() => handleClick("Logo")}
          className="flex items-center focus:outline-none"
        >
          <img src="logo.png" alt="Logo" style={{ width: isOpen ? '120px' : '36px', transition: 'width 260ms' }} />
        </button>
      </div>

      {/* sidebar internal toggle removed; header provides the RiMenu2Line toggle */}

      {/* Menu */}
      <ul className="mt-6 space-y-2">
        <li>
          <Link to="/">
          <button
            onClick={() => handleClick("Dashboard")}
            title="Dashboard"
            className={`flex items-center text-slate-900 dark:text-slate-100 ${isOpen ? 'gap-3 px-3 py-2 rounded-md w-full text-left' : 'justify-center px-2 py-3'} hover:bg-gray-200 dark:hover:bg-slate-700 transition-colors duration-200`}
          >
            <RxDashboard className="text-[20px]" />
            <span style={{ display: 'inline-block', transition: 'opacity 220ms, transform 220ms', opacity: isOpen ? 1 : 0, transform: isOpen ? 'translateX(0)' : 'translateX(-6px)', width: isOpen ? 'auto' : 0, overflow: 'hidden' }}>{isOpen ? 'Dashboard' : ''}</span>
          </button>
          </Link>
        </li>

        {/* Products with submenu */}
        <li>
          <button
            className={`flex items-center text-slate-900 dark:text-slate-100 ${isOpen ? 'px-3 py-2 rounded-md w-full text-left gap-3' : 'px-2 py-3 justify-center'} hover:bg-gray-200 dark:hover:bg-slate-700 transition-colors duration-200`}
            onClick={() => toggleSubMenu(1)}
          >
            <HiOutlineShoppingBag className="text-[20px]" />
            <span style={{ display: 'inline-block', transition: 'opacity 220ms, transform 220ms', opacity: isOpen ? 1 : 0, transform: isOpen ? 'translateX(0)' : 'translateX(-6px)', width: isOpen ? 'auto' : 0, overflow: 'hidden' }}>{isOpen ? 'Products' : ''}</span>
            {isOpen && (
              <FaAngleDown
                className={`ml-auto text-[16px] transition-transform duration-300 ${
                  submenuIndex === 1 ? "rotate-180" : ""
                }`}
              />
            )}
          </button>

          <Collapse isOpened={submenuIndex === 1 && isOpen}>
            <ul
              className={`pl-10 mt-2 space-y-2 transition-all duration-500 ease-in-out transform ${
                submenuIndex === 1
                  ? "opacity-100 translate-y-0"
                  : "opacity-0 -translate-y-2"
              }`}
            >
              <li>
                <Link to="/products">
                <button
                  onClick={() => handleClick("Product Management")}
                  className="flex items-center gap-2 px-3 py-2 rounded-md w-full text-left text-slate-900 dark:text-slate-100 hover:bg-gray-200 dark:hover:bg-slate-700 transition-colors duration-200"
                >
                  <span className="block w-[8px] h-[8px] rounded-full bg-gray-600"></span>
                  Product Management
                </button>
                </Link>
              </li>
              <li>
                <Link to="/product/top">
                <button
                  onClick={() => handleClick("Top Products")}
                  className="flex items-center gap-2 px-3 py-2 rounded-md w-full text-left text-slate-900 dark:text-slate-100 hover:bg-gray-200 dark:hover:bg-slate-700 transition-colors duration-200"
                >
                  <span className="block w-[8px] h-[8px] rounded-full bg-gray-600"></span>
                  Top Products
                </button>
                </Link>
              </li>
            </ul>
          </Collapse>
        </li>

        <li>
          <Link to="/orders">
          <button
            onClick={() => handleClick("Orders")}
            title="Orders"
            className={`flex items-center text-slate-900 dark:text-slate-100 ${isOpen ? 'px-3 py-2 rounded-md w-full text-left gap-3' : 'justify-center px-2 py-3'} hover:bg-gray-200 dark:hover:bg-slate-700 transition-colors duration-200`}
          >
            <MdOutlineProductionQuantityLimits className="text-[20px]" />
            <span style={{ display: 'inline-block', transition: 'opacity 220ms, transform 220ms', opacity: isOpen ? 1 : 0, transform: isOpen ? 'translateX(0)' : 'translateX(-6px)', width: isOpen ? 'auto' : 0, overflow: 'hidden' }}>{isOpen ? 'Orders' : ''}</span>
          </button>
          </Link>
        </li>

        <li>
          <Link to="/returns">
            <button
              onClick={() => handleClick("Returns")}
              title="Returns & Refunds"
              className={`flex items-center text-slate-900 dark:text-slate-100 ${isOpen ? 'px-3 py-2 rounded-md w-full text-left gap-3' : 'justify-center px-2 py-3'} hover:bg-gray-200 dark:hover:bg-slate-700 transition-colors duration-200`}
            >
              <FiRefreshCw className="text-[20px]" />
              <span style={{ display: 'inline-block', transition: 'opacity 220ms, transform 220ms', opacity: isOpen ? 1 : 0, transform: isOpen ? 'translateX(0)' : 'translateX(-6px)', width: isOpen ? 'auto' : 0, overflow: 'hidden' }}>{isOpen ? 'Returns' : ''}</span>
            </button>
          </Link>
        </li>

        <li>
          <button
            className={`flex items-center text-slate-900 dark:text-slate-100 ${isOpen ? 'px-3 py-2 rounded-md w-full text-left gap-3' : 'px-2 py-3 justify-center'} hover:bg-gray-200 dark:hover:bg-slate-700 transition-colors duration-200`}
            onClick={() => toggleSubMenu(2)}
          >
            <BiCategoryAlt className="text-[20px]" />
            <span style={{ display: 'inline-block', transition: 'opacity 220ms, transform 220ms', opacity: isOpen ? 1 : 0, transform: isOpen ? 'translateX(0)' : 'translateX(-6px)', width: isOpen ? 'auto' : 0, overflow: 'hidden' }}>{isOpen ? 'Categories' : ''}</span>
            {isOpen && (
              <FaAngleDown
                className={`ml-auto text-[16px] transition-transform duration-300 ${
                  submenuIndex === 2 ? "rotate-180" : ""
                }`}
              />
            )}
          </button>

          <Collapse isOpened={submenuIndex === 2 && isOpen}>
            <ul className={`pl-10 mt-2 space-y-2`}>
              <li>
                <Link to="/categories">
                  <button
                    onClick={() => handleClick("Manage Categories")}
                    className="flex items-center gap-2 px-3 py-2 rounded-md w-full text-left text-slate-900 dark:text-slate-100 hover:bg-gray-200 dark:hover:bg-slate-700 transition-colors duration-200"
                  >
                    <span className="block w-[8px] h-[8px] rounded-full bg-gray-600"></span>
                    Manage Categories
                  </button>
                </Link>
              </li>
              <li>
                <Link to="/side-menu-categories">
                  <button
                    onClick={() => handleClick("Side Menu Categories")}
                    className="flex items-center gap-2 px-3 py-2 rounded-md w-full text-left text-slate-900 dark:text-slate-100 hover:bg-gray-200 dark:hover:bg-slate-700 transition-colors duration-200"
                  >
                    <span className="block w-[8px] h-[8px] rounded-full bg-gray-600"></span>
                    Side Menu Categories
                  </button>
                </Link>
              </li>
            </ul>
          </Collapse>
        </li>

        <li>
          <button
            className={`flex items-center text-slate-900 dark:text-slate-100 ${isOpen ? 'px-3 py-2 rounded-md w-full text-left gap-3' : 'px-2 py-3 justify-center'} hover:bg-gray-200 dark:hover:bg-slate-700 transition-colors duration-200`}
            onClick={() => toggleSubMenu(3)}
            aria-expanded={submenuIndex === 3}
          >
            <FiUsers className="text-[20px]" />
            <span style={{ display: 'inline-block', transition: 'opacity 220ms, transform 220ms', opacity: isOpen ? 1 : 0, transform: isOpen ? 'translateX(0)' : 'translateX(-6px)', width: isOpen ? 'auto' : 0, overflow: 'hidden' }}>{isOpen ? 'Users & Accounts' : ''}</span>
            {isOpen && (
              <FaAngleDown
                className={`ml-auto text-[16px] transition-transform duration-300 ${
                  submenuIndex === 3 ? "rotate-180" : ""
                }`}
              />
            )}
          </button>

          <Collapse isOpened={submenuIndex === 3 && isOpen}>
            <ul className={`pl-10 mt-2 space-y-2`}>
              <li>
                <Link to="/users/customers">
                  <button
                    onClick={() => handleClick("Customers")}
                    className="flex items-center gap-2 px-3 py-2 rounded-md w-full text-left text-slate-900 dark:text-slate-100 hover:bg-gray-200 dark:hover:bg-slate-700 transition-colors duration-200"
                  >
                    <FiUser className="w-4 h-4 text-slate-600" />
                    <span className="ml-2">Customers</span>
                  </button>
                </Link>
              </li>
              <li>
                <Link to="/users/admins">
                  <button
                    onClick={() => handleClick("Admin Accounts")}
                    className="flex items-center gap-2 px-3 py-2 rounded-md w-full text-left text-slate-900 dark:text-slate-100 hover:bg-gray-200 dark:hover:bg-slate-700 transition-colors duration-200"
                  >
                    <FiShield className="w-4 h-4 text-slate-600" />
                    <span className="ml-2">Admin Accounts</span>
                  </button>
                </Link>
              </li>
            </ul>
          </Collapse>
        </li>

        <li>
          <Link to="/banners">
          <button
            onClick={() => handleClick("Banners")}
            title="Banners"
            className={`flex items-center text-slate-900 dark:text-slate-100 ${isOpen ? 'px-3 py-2 rounded-md w-full text-left gap-3' : 'justify-center px-2 py-3'} hover:bg-gray-200 dark:hover:bg-slate-700 transition-colors duration-200`}
          >
            <FaRegImage className="text-[20px]" />
            <span style={{ display: 'inline-block', transition: 'opacity 220ms, transform 220ms', opacity: isOpen ? 1 : 0, transform: isOpen ? 'translateX(0)' : 'translateX(-6px)', width: isOpen ? 'auto' : 0, overflow: 'hidden' }}>{isOpen ? 'Banners' : ''}</span>
          </button>
          </Link>
        </li>

        <li>
          <Link to="/coupons">
            <button
              onClick={() => handleClick("Coupons")}
              title="Coupons"
              className={`flex items-center text-slate-900 dark:text-slate-100 ${isOpen ? 'px-3 py-2 rounded-md w-full text-left gap-3' : 'justify-center px-2 py-3'} hover:bg-gray-200 dark:hover:bg-slate-700 transition-colors duration-200`}
            >
              <FaTicketAlt className="text-[20px]" />
              <span style={{ display: 'inline-block', transition: 'opacity 220ms, transform 220ms', opacity: isOpen ? 1 : 0, transform: isOpen ? 'translateX(0)' : 'translateX(-6px)', width: isOpen ? 'auto' : 0, overflow: 'hidden' }}>{isOpen ? 'Coupons' : ''}</span>
            </button>
          </Link>
        </li>

        <li>
          <button
            onClick={logout}
            title="Logout"
            className={`flex items-center text-red-600 dark:text-red-400 ${isOpen ? 'px-3 py-2 rounded-md w-full text-left gap-3' : 'justify-center px-2 py-3'} hover:bg-red-100 dark:hover:bg-red-900/30 transition-colors duration-200`}
          >
            <IoLogOutOutline className="text-[20px]" />
            <span style={{ display: 'inline-block', transition: 'opacity 220ms, transform 220ms', opacity: isOpen ? 1 : 0, transform: isOpen ? 'translateX(0)' : 'translateX(-6px)', width: isOpen ? 'auto' : 0, overflow: 'hidden' }}>{isOpen ? 'Logout' : ''}</span>
          </button>
        </li>
      </ul>
    </div>
  );
};

export default Sidebar;
