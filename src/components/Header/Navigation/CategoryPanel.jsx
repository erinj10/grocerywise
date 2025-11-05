import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import Box from "@mui/material/Box";
import { io as ioClient } from 'socket.io-client';
import Drawer from "@mui/material/Drawer";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemText from "@mui/material/ListItemText";
import Collapse from "@mui/material/Collapse";
import IconButton from "@mui/material/IconButton";
import Divider from "@mui/material/Divider";
import TextField from "@mui/material/TextField";
import InputAdornment from "@mui/material/InputAdornment";
import Tooltip from "@mui/material/Tooltip";
import Chip from "@mui/material/Chip";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { IoCloseSharp } from "react-icons/io5";
import { FaRegSquarePlus } from "react-icons/fa6";
import { FiMinusSquare } from "react-icons/fi";
import { RiSearchLine, RiArrowRightSLine } from "react-icons/ri";

const CategoryPanel = ({ isOpenCatPanel, toggleCategoryPanel }) => {
  const navigate = useNavigate();

  // Multi-expand support and persistence
  const [expanded, setExpanded] = useState(() => {
    try {
      const raw = localStorage.getItem("catPanel.expanded");
      if (raw) return new Set(JSON.parse(raw));
    } catch (e) {}
    return new Set();
  });
  const [searchTerm, setSearchTerm] = useState("");

  const toggleExpanded = (index) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  useEffect(() => {
    try {
      localStorage.setItem(
        "catPanel.expanded",
        JSON.stringify(Array.from(expanded))
      );
    } catch (e) {}
  }, [expanded]);

  // Category data (loaded from API, fallback to defaults if needed)
  const [apiTree, setApiTree] = useState([]);
  const [categories, setCategories] = useState([]);
  const [catImages, setCatImages] = useState({}); // map name -> image url
  const [subImages, setSubImages] = useState({}); // map subcategory name -> image url

  useEffect(() => {
    let mounted = true;
    const fetchCats = async () => {
      try {
        const API_BASE = import.meta.env.VITE_API_URL || '';
        if (!API_BASE) return;
        const res = await fetch(`${API_BASE}/api/category`);
        if (!res.ok) return;
        const body = await res.json();
        if (!mounted) return;
        const tree = body?.data || [];
        setApiTree(tree);
        // convert tree into structure expected here: [{ name, items: [...] }]
        const groups = [];
        const imgMap = {};
        const subImgMap = {};
        // Only use top-level as categories; their children listed as items
        (tree || []).forEach(n => {
          const children = (n.children || []);
          groups.push({ name: n.name, items: children.map(c => c.name), url: n.url });
          const url = Array.isArray(n.images) && n.images.length ? (typeof n.images[0] === 'string' ? n.images[0] : n.images[0]?.secure_url || '') : '';
          imgMap[n.name] = url;
          children.forEach(c => {
            const cu = Array.isArray(c.images) && c.images.length ? (typeof c.images[0] === 'string' ? c.images[0] : c.images[0]?.secure_url || '') : '';
            subImgMap[c.name] = cu;
          });
        });
        setCategories(groups);
        setCatImages(imgMap);
        setSubImages(subImgMap);
      } catch (e) {
        console.error('CategoryPanel: failed to fetch categories', e);
      }
    };
    fetchCats();

    const API_BASE = import.meta.env.VITE_API_URL || '';
    if (!API_BASE) return () => { mounted = false; };
    const socket = ioClient(API_BASE);
    const handler = () => fetchCats();
    socket.on('categories:changed', handler);
    return () => { mounted = false; try { socket.off('categories:changed', handler); socket.close(); } catch (e) {} };
  }, []);

  const categoriesWithIndex = useMemo(
    () => categories.map((c, idx) => ({ ...c, index: idx })),
    [categories]
  );

  const term = searchTerm.trim().toLowerCase();

  const filtered = useMemo(() => {
    if (!term) return categoriesWithIndex.map((c) => ({ ...c, filteredItems: c.items }));

    const matches = categoriesWithIndex
      .map((c) => {
        const catMatch = c.name.toLowerCase().includes(term);
        const filteredItems = c.items.filter((i) => i.toLowerCase().includes(term));
        if (catMatch || filteredItems.length) {
          return { ...c, filteredItems };
        }
        return null;
      })
      .filter(Boolean);

    return matches;
  }, [term, categoriesWithIndex]);

  const totalCategories = categories.length;
  const totalVisibleCategories = filtered.length;
  const totalVisibleItems = useMemo(
    () => filtered.reduce((acc, c) => acc + (c.filteredItems?.length || c.items.length), 0),
    [filtered]
  );

  const expandAll = () => setExpanded(new Set(categoriesWithIndex.map((c) => c.index)));
  const collapseAll = () => setExpanded(new Set());

  const shouldAutoExpand = Boolean(term);

  const handleSelectCategory = (catName, catUrl) => {
    navigate(catUrl || `/?category=${encodeURIComponent(catName)}`);
    try {
      // close panel
      toggleCategoryPanel(false)();
    } catch (e) {}
  };

  const handleSelectItem = (catName, itemName) => {
    navigate(`/?category=${encodeURIComponent(catName)}&item=${encodeURIComponent(itemName)}`);
    try {
      toggleCategoryPanel(false)();
    } catch (e) {}
  };

  const DrawerList = (
    <Box
      sx={{
        width: "100%",
        bgcolor: "transparent",
        borderRadius: 2,
        minHeight: "100vh",
        p: 0,
        display: "flex",
        flexDirection: "column",
      }}
      role="presentation"
      className="categoryPanel"
    >
      {/* Header */}
      <Box
        sx={{
          position: "sticky",
          top: 0,
          zIndex: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          p: 2,
          borderBottom: 1,
          borderColor: "rgba(255,255,255,0.35)",
          bgcolor: "rgba(255,255,255,0.45)",
          backdropFilter: "blur(10px) saturate(160%)",
          WebkitBackdropFilter: "blur(10px) saturate(160%)",
        }}
      >
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 800, color: "rgba(0,0,0,0.9)", textShadow: "0 1px 1px rgba(255,255,255,0.8)" }}>
            Browse Categories
          </Typography>
          <Chip size="small" label={`${totalCategories}`} sx={{ fontWeight: 700 }} />
        </Box>
        <IconButton aria-label="Close" onClick={toggleCategoryPanel(false)} size="large">
          <IoCloseSharp className="text-2xl" />
        </IconButton>
      </Box>

      {/* Search and controls */}
      <Box sx={{ p: 2, pt: 1.5, display: "flex", flexDirection: "column", gap: 1 }}>
        <TextField
          size="small"
          variant="outlined"
          placeholder="Search categories or items..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          sx={{
            "& .MuiOutlinedInput-root": {
              background: "rgba(255,255,255,0.45)",
              backdropFilter: "blur(6px)",
              WebkitBackdropFilter: "blur(6px)",
              borderRadius: 1,
              "& fieldset": {
                borderColor: "rgba(255,255,255,0.45)",
              },
              "&:hover fieldset": {
                borderColor: "rgba(255,255,255,0.6)",
              },
              "&.Mui-focused fieldset": {
                borderColor: "primary.main",
              },
            },
          }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <RiSearchLine className="text-[18px] text-gray-600" />
              </InputAdornment>
            ),
            endAdornment: searchTerm ? (
              <InputAdornment position="end">
                <Tooltip title="Clear">
                  <IconButton size="small" onClick={() => setSearchTerm("")}> 
                    <IoCloseSharp className="text-[16px]" />
                  </IconButton>
                </Tooltip>
              </InputAdornment>
            ) : null,
          }}
        />
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, justifyContent: "space-between" }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <Button size="small" onClick={expandAll} disabled={expanded.size === categories.length}>
              Expand all
            </Button>
            <Button size="small" onClick={collapseAll} disabled={expanded.size === 0}>
              Collapse all
            </Button>
          </Box>
          <Typography variant="caption" color="text.secondary">
            {term
              ? `${totalVisibleCategories} cat • ${totalVisibleItems} items`
              : `${totalCategories} categories`}
          </Typography>
        </Box>
      </Box>
      <Divider sx={{ opacity: 0.5, borderColor: "rgba(255,255,255,0.25)" }} />

      {/* Scrollable list */}
      <Box
        sx={{
          flex: 1,
          overflowY: "auto",
          py: 1,
          overscrollBehavior: "contain",
          scrollbarGutter: "stable both-edges",
          // Custom Scrollbar (WebKit/Chromium/Edge)
          "&::-webkit-scrollbar": { width: 12, height: 12 },
          "&::-webkit-scrollbar-track": {
            background: "linear-gradient(180deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.14) 100%)",
            borderRadius: 10,
            boxShadow: "inset 0 0 6px rgba(0,0,0,0.08)",
          },
          "&::-webkit-scrollbar-thumb": {
            backgroundImage: "linear-gradient(180deg, #34D399 0%, #22C55E 100%)",
            borderRadius: 10,
            border: "3px solid rgba(255,255,255,0.45)",
            backgroundClip: "padding-box",
            boxShadow: "inset 0 0 4px rgba(0,0,0,0.12), 0 1px 0 rgba(255,255,255,0.35)",
            transition: "all 0.2s ease",
          },
          "&::-webkit-scrollbar-thumb:hover": {
            backgroundImage: "linear-gradient(180deg, #10B981 0%, #16A34A 100%)",
          },
          "&::-webkit-scrollbar-thumb:active": {
            backgroundImage: "linear-gradient(180deg, #16A34A 0%, #15803D 100%)",
            borderWidth: "2px",
          },
          "&::-webkit-scrollbar-corner": {
            background: "transparent",
          },
          // Firefox
          scrollbarWidth: "thin",
          scrollbarColor: "#22C55E transparent",
        }}
      >
        <List disablePadding>
          {filtered.length === 0 && (
            <Box sx={{ p: 2 }}>
              <Typography variant="body2" color="text.secondary">
                No results. Try a different search.
              </Typography>
            </Box>
          )}

          {filtered.map((cat) => {
            const isExpanded = shouldAutoExpand || expanded.has(cat.index);
            return (
              <React.Fragment key={cat.name}>
                <Box sx={{ display: "flex", alignItems: "center", pr: 1 }}>
                  <ListItemButton
                    component={Link}
                    to="/"
                    onClick={(e) => {
                      e.preventDefault();
                      handleSelectCategory(cat.name, cat.url);
                    }}
                    sx={{
                      borderRadius: 1,
                      px: 2,
                      py: 1.1,
                      color: "rgba(0,0,0,0.9)",
                      fontWeight: 700,
                      flex: 1,
                      bgcolor: isExpanded ? "rgba(255,255,255,0.22)" : "transparent",
                      borderLeft: isExpanded ? "4px solid" : "4px solid transparent",
                      borderLeftColor: isExpanded ? "primary.main" : "transparent",
                      transition: "all 0.2s ease",
                      textShadow: "0 1px 1px rgba(255,255,255,0.6)",
                      "&:hover": {
                        bgcolor: "rgba(255,255,255,0.28)",
                        color: "primary.main",
                        borderLeftColor: "primary.main",
                        transform: "translateX(2px)",
                      },
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, width: '100%' }}>
                      <Box sx={{ width: 36, height: 36, borderRadius: 1, overflow: 'hidden', bgcolor: 'rgba(0,0,0,0.06)', boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.06)', flexShrink: 0 }}>
                        {catImages[cat.name] ? (
                          <img src={catImages[cat.name]} alt={cat.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        ) : null}
                      </Box>
                      <ListItemText
                        primary={cat.name}
                        primaryTypographyProps={{
                          fontSize: 16,
                          fontWeight: 800,
                          sx: { color: "rgba(0,0,0,0.92)", textShadow: "0 1px 1px rgba(255,255,255,0.7)" },
                        }}
                        secondary={`${cat.items.length} items`}
                        secondaryTypographyProps={{ fontSize: 12, sx: { color: "rgba(0,0,0,0.7)", textShadow: "0 1px 1px rgba(255,255,255,0.5)" } }}
                      />
                    </Box>
                  </ListItemButton>

                  <Tooltip title={isExpanded ? `Collapse ${cat.name}` : `Expand ${cat.name}`}>
                    <IconButton
                      aria-label={isExpanded ? `Collapse ${cat.name}` : `Expand ${cat.name}`}
                      onClick={() => toggleExpanded(cat.index)}
                      size="small"
                      sx={{ ml: 1 }}
                    >
                      {isExpanded ? (
                        <FiMinusSquare className="text-lg" />
                      ) : (
                        <FaRegSquarePlus className="text-lg" />
                      )}
                    </IconButton>
                  </Tooltip>
                </Box>

                <Collapse in={isExpanded} timeout="auto" unmountOnExit>
                  <List component="div" disablePadding sx={{ pl: 4, py: 0.5 }}>
                    <ListItemButton
                      onClick={() => handleSelectCategory(cat.name)}
                      sx={{
                        borderRadius: 1,
                        px: 2,
                        py: 0.85,
                        color: "rgba(0,0,0,0.82)",
                        fontSize: 14,
                        bgcolor: "transparent",
                        borderLeft: "3px solid transparent",
                        fontStyle: "italic",
                        transition: "all 0.2s ease",
                        textShadow: "0 1px 1px rgba(255,255,255,0.6)",
                        "&:hover": {
                          bgcolor: "rgba(255,255,255,0.2)",
                          color: "primary.main",
                          borderLeftColor: "primary.main",
                          transform: "translateX(2px)",
                        },
                      }}
                    >
                      <Box sx={{ display: "flex", alignItems: "center", width: "100%", justifyContent: "space-between" }}>
                        <ListItemText
                          primary={`View all ${cat.name}`}
                          primaryTypographyProps={{ sx: { color: "rgba(0,0,0,0.82)", textShadow: "0 1px 1px rgba(255,255,255,0.6)" } }}
                        />
                        <RiArrowRightSLine className="arrow" style={{ opacity: 0, transition: "all 0.2s ease" }} />
                      </Box>
                    </ListItemButton>

                    {(cat.filteredItems || cat.items).map((item, idx) => (
                      <ListItemButton
                        key={`${cat.name}-${item}`}
                        onClick={() => handleSelectItem(cat.name, item)}
                        sx={{
                          borderRadius: 1,
                          px: 2,
                          py: 0.85,
                          color: "rgba(0,0,0,0.85)",
                          fontSize: 14,
                          bgcolor: idx % 2 === 0 ? "transparent" : "rgba(255,255,255,0.06)",
                          borderLeft: "3px solid transparent",
                          transition: "all 0.2s ease",
                          textShadow: "0 1px 1px rgba(255,255,255,0.6)",
                          "&:hover": {
                            bgcolor: "rgba(255,255,255,0.2)",
                            color: "primary.main",
                            borderLeftColor: "primary.main",
                            transform: "translateX(2px)",
                            "& .arrow": { opacity: 1, transform: "translateX(2px)" },
                          },
                        }}
                      >
                        <Box sx={{ display: "flex", alignItems: "center", width: "100%", justifyContent: "space-between", gap: 1.25 }}>
                          <Box sx={{ width: 28, height: 28, borderRadius: 0.75, overflow: 'hidden', bgcolor: 'rgba(0,0,0,0.06)', boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.06)', flexShrink: 0 }}>
                            {subImages[item] ? (
                              <img src={subImages[item]} alt={item} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            ) : null}
                          </Box>
                          <ListItemText
                            primary={item}
                            primaryTypographyProps={{ sx: { color: "rgba(0,0,0,0.9)", textShadow: "0 1px 1px rgba(255,255,255,0.6)" } }}
                          />
                          <RiArrowRightSLine className="arrow" style={{ opacity: 0, transition: "all 0.2s ease" }} />
                        </Box>
                      </ListItemButton>
                    ))}
                  </List>
                </Collapse>
                <Divider sx={{ my: 0.5, opacity: 0.4, borderColor: "rgba(255,255,255,0.25)" }} />
              </React.Fragment>
            );
          })}
        </List>
      </Box>
    </Box>
  );

  return (
    <Drawer
      open={isOpenCatPanel}
      onClose={toggleCategoryPanel(false)}
      PaperProps={{
        sx: {
          width: { xs: '88vw', sm: 460, md: 520, lg: 580 },
          maxWidth: '90vw',
          borderRadius: 3,
          boxShadow: "0 8px 30px rgba(0,0,0,0.12)",
          bgcolor: "rgba(255,255,255,0.25)",
          backdropFilter: "blur(14px) saturate(160%)",
          WebkitBackdropFilter: "blur(14px) saturate(160%)",
          border: "1px solid rgba(255,255,255,0.35)",
        },
      }}
    >
      {DrawerList}
    </Drawer>
  );
};

export default CategoryPanel;
