import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

const SidebarContext = createContext({});

const COLLAPSED_PX = 64; // px when collapsed
const EXPANDED_RATIO = 0.18; // 18% of viewport when expanded

export const SidebarProvider = ({ children }) => {
  const [isOpen, setIsOpen] = useState(true);
  const [widthPx, setWidthPx] = useState(() => Math.round(window.innerWidth * EXPANDED_RATIO));

  const updateWidth = useCallback(() => {
    const expanded = Math.round(window.innerWidth * EXPANDED_RATIO);
    setWidthPx(expanded);
    // set css variable as px so transitions on numeric values are smooth
    document.documentElement.style.setProperty('--sidebar-width', `${isOpen ? expanded : COLLAPSED_PX}px`);
  }, [isOpen]);

  useEffect(() => {
    updateWidth();
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, [updateWidth]);

  useEffect(() => {
    // ensure var updates when isOpen toggles
    const value = isOpen ? Math.round(window.innerWidth * EXPANDED_RATIO) : COLLAPSED_PX;
    document.documentElement.style.setProperty('--sidebar-width', `${value}px`);
  }, [isOpen]);

  const toggle = () => setIsOpen((v) => !v);

  const value = { isOpen, setIsOpen, toggle, widthPx, collapsedPx: COLLAPSED_PX };

  return <SidebarContext.Provider value={value}>{children}</SidebarContext.Provider>;
};

export const useSidebar = () => useContext(SidebarContext);

export default SidebarContext;
