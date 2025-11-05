import React, { useState } from "react";
import { useNavigate } from 'react-router-dom';
import { RiMenu2Line, RiArrowLeftSLine, RiArrowRightSLine } from "react-icons/ri";
import Badge from "@mui/material/Badge";
import { styled } from "@mui/material/styles";
import IconButton from "@mui/material/IconButton";
import Button from "@mui/material/Button";
import { FaRegBell } from "react-icons/fa";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Divider from "@mui/material/Divider";   // ✅ Missing import added
import { FaRegUser } from "react-icons/fa6";
import { IoLogOutOutline } from "react-icons/io5"; // ✅ Missing import added
import { MdDarkMode, MdLightMode } from "react-icons/md";
import { useAuth } from "../../context/AuthContext";
import { useDarkMode } from "../../context/DarkModeContext";

const StyledBadge = styled(Badge)(({ theme }) => ({
  "& .MuiBadge-badge": {
    right: -3,
    top: 13,
    border: `2px solid ${theme?.palette?.background?.paper || "#fff"}`,
    padding: "0 4px",
  },
}));

import { useSidebar } from "../../context/SidebarContext";

function getInitials(value) {
  if (!value) return '';
  const v = String(value).trim();
  // if email, take first two letters of prefix
  if (v.includes('@')) {
    const prefix = v.split('@')[0];
    return prefix.slice(0,2).toUpperCase();
  }
  const parts = v.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0,2).toUpperCase();
  return (parts[0][0] + (parts[1] ? parts[1][0] : '')).slice(0,2).toUpperCase();
}

function capitalize(value) {
  if (!value) return '';
  return String(value).charAt(0).toUpperCase() + String(value).slice(1);
}

const Header = () => {
  const [anchorMyAcc, setAnchorMyAcc] = useState(null);
  const { isOpen, toggle } = useSidebar();
  const { isLogin, logout, user } = useAuth();
  const { isDarkMode, toggleDarkMode } = useDarkMode();
  const openMyAcc = Boolean(anchorMyAcc);
  const navigate = useNavigate();

  const handleClickMyAcc = (event) => {
    setAnchorMyAcc(event.currentTarget);
  };

  const handleCloseMyAcc = () => {
    setAnchorMyAcc(null);
  };

  return (
  <header className="fixed top-0 left-0 right-0 h-[64px] shadow-md bg-white/95 dark:bg-slate-900/95 flex items-center z-[50]">
    {/* on large screens, push header content right so it doesn't overlay the left sidebar (sidebar width ~18%) */}
    <div className="w-full flex items-center justify-between px-4 md:px-6 lg:px-10 lg:pl-[18%]">
        {/* Left: menu + title */}
        <div className="flex items-center gap-3 relative">
          {/* fixed menu button beside the sidebar on large screens */}
          {/* Menu toggle follows the sidebar using --sidebar-width variable. Visible on all sizes. */}
          <div>
            <div style={{ position: 'fixed', left: 'calc(var(--sidebar-width) + 12px)', top: 12, zIndex: 90, transition: 'left 320ms cubic-bezier(.2,.8,.2,1)' }}>
              <IconButton
                aria-label="toggle menu"
                title={isOpen ? 'Close menu' : 'Open menu'}
                onClick={toggle}
                aria-pressed={!isOpen}
                className="w-[40px] h-[40px] rounded-full text-black/90 shadow"
                style={{ background: 'white' }}
              >
                {isOpen ? (
                  <RiArrowLeftSLine size={20} color="#111827" />
                ) : (
                  <RiArrowRightSLine size={20} color="#111827" />
                )}
              </IconButton>
            </div>
          </div>

          {/* title removed per request - only menu icon remains on left */}
        </div>

        {/* Right side: dark mode toggle + notification + profile (pinned to end) */}
        <div className="flex items-center gap-4">
        {isLogin ? (
          <>
            {/* Dark Mode Toggle */}
            <IconButton
              aria-label="toggle dark mode"
              onClick={toggleDarkMode}
              className="!w-[40px] !h-[40px] !rounded-full !text-black dark:!text-white hover:bg-gray-100 dark:hover:bg-slate-700 transition-colors"
            >
              {isDarkMode ? <MdLightMode className="text-[18px]" /> : <MdDarkMode className="text-[18px]" />}
            </IconButton>

            {/* Notifications */}
            <IconButton aria-label="notifications" className="!w-[40px] !h-[40px] !rounded-full !text-black dark:!text-white hover:bg-gray-100 dark:hover:bg-slate-700 transition-colors">
              <StyledBadge badgeContent={4} color="error">
                <FaRegBell className="text-[18px]" />
              </StyledBadge>
            </IconButton>

            {/* Profile */}
            <div className="relative">
          <button
            onClick={handleClickMyAcc}
            className="rounded-full w-[40px] h-[40px] bg-gray-100 flex items-center justify-center overflow-hidden cursor-pointer border border-gray-200"
            aria-haspopup="true"
            aria-expanded={openMyAcc ? "true" : undefined}
          >
            {user && user.avatar ? (
              <img
                src={user.avatar}
                alt="profile"
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                  const parent = e.currentTarget.parentElement;
                  if (parent) parent.innerHTML = `<span class=\"text-sm font-semibold\">${getInitials(user.name || user.firstName || user.email)}<\/span>`;
                }}
                className="w-full h-full rounded-full object-cover"
              />
            ) : (
              <span className="text-sm font-semibold">{getInitials(user?.name || user?.firstName || user?.email)}</span>
            )}
          </button>

          {/* Dropdown menu */}
          <Menu
            anchorEl={anchorMyAcc}
            id="account-menu"
            open={openMyAcc}
            onClose={handleCloseMyAcc}
            PaperProps={{
              elevation: 0,
              sx: {
                overflow: "visible",
                filter: "drop-shadow(0px 2px 8px rgba(0,0,0,0.32))",
                mt: 1.5,
                "&:before": {
                  content: '""',
                  display: "block",
                  position: "absolute",
                  top: 0,
                  right: 14,
                  width: 10,
                  height: 10,
                  bgcolor: "background.paper",
                  transform: "translateY(-50%) rotate(45deg)",
                  zIndex: 0,
                },
              },
            }}
            transformOrigin={{ horizontal: "right", vertical: "top" }}
            anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
          >
            <MenuItem onClick={handleCloseMyAcc}>
              <div className="flex items-center gap-3">
                <div className="rounded-full w-[37px] h-[37px] bg-gray-300 flex items-center justify-center overflow-hidden">
                  {user && user.avatar ? (
                    <img src={user.avatar} alt="profile" className="w-full h-full rounded-full object-cover" onError={(e)=>{ e.currentTarget.style.display='none'; }} />
                  ) : (
                    <span className="font-semibold">{getInitials(user?.name || user?.firstName || user?.email)}</span>
                  )}
                </div>
                <div className="info">
                  <h3 className="font-semibold text-[15px]">{(user && (user.name || `${user.firstName || ''} ${user.lastName || ''}`.trim())) || 'Unknown'}</h3>
                  <p className="text-[13px] text-gray-400">{(user && (user.role ? capitalize(user.role) : 'User')) || 'User'}</p>
                </div>
              </div>
            </MenuItem>

            <Divider /> {/* ✅ Divider now works */}

            <MenuItem
              onClick={() => { handleCloseMyAcc(); if (navigate) navigate('/profile'); }}
              className="flex items-center gap-3"
            >
              <FaRegUser />
              <span className="font-semibold text-[15px]">Profile</span>
            </MenuItem>
            <MenuItem
              onClick={() => { handleCloseMyAcc(); logout(); if (navigate) navigate('/'); }}
              className="flex items-center gap-3"
            >
              <IoLogOutOutline />
              <span className="font-semibold text-[15px]">Logout</span>
            </MenuItem>
          </Menu>
        </div>
            </>
          ) : (
            <Button variant="contained" color="primary" onClick={() => {/* TODO: navigate to login */}}>
              Login
            </Button>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;
