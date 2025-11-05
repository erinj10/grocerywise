import React, { useState, useEffect, useRef, useMemo } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useLocation } from "react-router-dom";
import Button from "@mui/material/Button";
import { IoSearch } from "react-icons/io5";
import { AiOutlineClose } from "react-icons/ai";
import { useNotifications } from "../../context/NotificationsContext";

const Search = ({ inputRef, onClose }) => {
    const navigate = useNavigate();
    const location = useLocation();
    const { notify } = useNotifications();
    const [query, setQuery] = useState("");
    const [showSuggestions, setShowSuggestions] = useState(false);
    const [selectedIndex, setSelectedIndex] = useState(-1);
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const containerRef = useRef(null);
    const suggestionsRef = useRef(null);
    const [portalRect, setPortalRect] = useState(null);

    // Popular search suggestions
    const popularSuggestions = [
        "Fruits",
        "Vegetables",
        "Meat",
        "Dairy",
        "Snacks",
        "Drinks",
        "Banana",
        "Apple",
        "Milk",
        "Bread"
    ];

    // Recent searches from localStorage
    const [recentSearches, setRecentSearches] = useState(() => {
        try {
            const stored = localStorage.getItem('search.recentSearches');
            return stored ? JSON.parse(stored) : [];
        } catch {
            return [];
        }
    });

    // Save search to recent searches
    const saveToRecentSearches = (searchTerm) => {
        if (!searchTerm.trim()) return;
        const trimmed = searchTerm.trim();
        setRecentSearches(prev => {
            const filtered = prev.filter(item => item !== trimmed);
            const newList = [trimmed, ...filtered].slice(0, 5); // Keep only 5 recent searches
            try {
                localStorage.setItem('search.recentSearches', JSON.stringify(newList));
            } catch {
                // ignore storage errors
            }
            return newList;
        });
    };

    // Sync query with URL search param when on /productListing
    useEffect(() => {
        if (location.pathname === '/productListing') {
            const params = new URLSearchParams(location.search);
            const searchParam = params.get('search') || '';
            setQuery(searchParam);
        }
    }, [location.pathname, location.search]);

    // Fetch real products from server
    useEffect(() => {
        const fetchProducts = async () => {
            try {
                const API_BASE = import.meta.env.VITE_API_URL || '';
                if (!API_BASE) {
                    setLoading(false);
                    return;
                }
                const res = await fetch(`${API_BASE}/api/product/getProducts?page=1&perPage=100`);
                if (!res.ok) {
                    setLoading(false);
                    return;
                }
                const body = await res.json();
                if (body && body.data && Array.isArray(body.data)) {
                    const mapped = body.data.map(p => ({
                        id: p._id,
                        name: p.name,
                        title: p.name,
                        price: p.price,
                        images: Array.isArray(p.images) ? p.images : [],
                        category: p.catName || (p.catId && p.catId.name) || '',
                        brand: p.brand || '',
                        description: p.description || '',
                        isBestSeller: p.isBestSeller || false,
                        rating: p.rating || 0,
                        sales: p.sales || p.salesCount || 0
                    }));
                    setProducts(mapped);
                }
            } catch (e) {
                console.error('Failed to fetch products for search:', e);
            } finally {
                setLoading(false);
            }
        };

        fetchProducts();
    }, []);

    // Filter products based on search query
    const suggestions = useMemo(() => {
        // Show popular suggestions and recent searches when no query or just clicked
        if (!query.trim()) {
            const recent = recentSearches.map(term => ({ type: 'recent', term }));
            const popular = popularSuggestions.map(term => ({ type: 'suggestion', term }));
            return [...recent, ...popular].slice(0, 6);
        }

        if (loading) return [];

        const searchTerm = query.toLowerCase().trim();
        const results = products.filter(product => {
            // Check if the search term matches the start of the product name for better suggestions
            const nameMatch = product.name.toLowerCase().startsWith(searchTerm);
            const categoryMatch = product.category.toLowerCase().includes(searchTerm);
            const brandMatch = (product.brand || '').toLowerCase().includes(searchTerm);
            const descriptionMatch = (product.description || '').toLowerCase().includes(searchTerm);

            // Prioritize exact name matches, then category, brand, description
            return nameMatch || categoryMatch || brandMatch || descriptionMatch;
        }).sort((a, b) => {
            // Sort to prioritize products whose names start with the search term
            const aStartsWith = a.name.toLowerCase().startsWith(searchTerm);
            const bStartsWith = b.name.toLowerCase().startsWith(searchTerm);
            if (aStartsWith && !bStartsWith) return -1;
            if (!aStartsWith && bStartsWith) return 1;
            // If both start with the term or neither, sort alphabetically
            return a.name.localeCompare(b.name);
        });

        // Always include a search suggestion if there are products or if the search term matches popular suggestions
        const productSuggestions = results.slice(0, 5).map(product => ({ type: 'product', ...product }));

        // Add search suggestion for the current query if it's not empty
        const searchSuggestions = [];
        if (query.trim()) {
            // Check if the query matches any popular suggestion
            const matchingPopular = popularSuggestions.find(term =>
                term.toLowerCase().includes(searchTerm) || searchTerm.includes(term.toLowerCase())
            );
            if (matchingPopular || results.length === 0) {
                searchSuggestions.push({ type: 'suggestion', term: query.trim() });
            }
        }

        return [...productSuggestions, ...searchSuggestions].slice(0, 6);
    }, [query, products, loading, popularSuggestions, recentSearches]);

    // Handle search submission
    const handleSearch = (searchQuery = query) => {
        if (!searchQuery.trim()) return;

        setShowSuggestions(false);
        setSelectedIndex(-1);

        // Save to recent searches
        saveToRecentSearches(searchQuery);

        // Navigate to product listing page with search query
        navigate(`/productListing?search=${encodeURIComponent(searchQuery)}`);

        // Update local query to match
        setQuery(searchQuery);

        if (onClose) onClose();
    };

    // Handle suggestion selection
    const handleSuggestionClick = (suggestion) => {
        if (suggestion.type === 'product') {
            setQuery(suggestion.name);
            setShowSuggestions(false);
            navigate(`/product/${suggestion.id}`);
            if (onClose) onClose();
        } else if (suggestion.type === 'suggestion' || suggestion.type === 'recent') {
            setQuery(suggestion.term);
            setShowSuggestions(false);
            // Save to recent searches
            saveToRecentSearches(suggestion.term);
            // Navigate to product listing with the search term
            navigate(`/productListing?search=${encodeURIComponent(suggestion.term)}`);
            if (onClose) onClose();
        }
    };

    // Handle input changes
    const handleInputChange = (e) => {
        const value = e.target.value;
        setQuery(value);
        setShowSuggestions(true);
        setSelectedIndex(-1);
        // If on productListing page, update URL search param
        if (location.pathname === '/productListing') {
            const newUrl = value.trim()
                ? `/productListing?search=${encodeURIComponent(value)}`
                : '/productListing';
            navigate(newUrl, { replace: true });
        }
    };

    // Handle keyboard navigation
    const handleKeyDown = (e) => {
        if (!showSuggestions || suggestions.length === 0) {
            if (e.key === 'Enter') {
                handleSearch();
            }
            return;
        }

        switch (e.key) {
            case 'ArrowDown':
                e.preventDefault();
                setSelectedIndex(prev =>
                    prev < suggestions.length - 1 ? prev + 1 : 0
                );
                break;
            case 'ArrowUp':
                e.preventDefault();
                setSelectedIndex(prev =>
                    prev > 0 ? prev - 1 : suggestions.length - 1
                );
                break;
            case 'Enter':
                e.preventDefault();
                if (selectedIndex >= 0) {
                    handleSuggestionClick(suggestions[selectedIndex]);
                } else {
                    handleSearch();
                }
                break;
            case 'Escape':
                setShowSuggestions(false);
                setSelectedIndex(-1);
                break;
            default:
                break;
        }
    };

    // Clear search
    const clearSearch = () => {
        setQuery("");
        setShowSuggestions(false);
        setSelectedIndex(-1);
    };

    // Close suggestions when clicking outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            const insideInput = containerRef.current && containerRef.current.contains(event.target);
            const insidePortal = suggestionsRef.current && suggestionsRef.current.contains(event.target);
            if (!insideInput && !insidePortal) {
                setShowSuggestions(false);
                setSelectedIndex(-1);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Compute portal rect (position for fixed dropdown) and update on resize/scroll
    useEffect(() => {
        if (!showSuggestions || !containerRef.current) {
            setPortalRect(null);
            return;
        }

        const updateRect = () => {
            const r = containerRef.current.getBoundingClientRect();
            setPortalRect({ left: r.left + window.scrollX, top: r.bottom + window.scrollY, width: r.width });
        };

        updateRect();
        window.addEventListener('resize', updateRect);

        // Close suggestions on scroll to prevent them from following the user
        const handleScroll = () => {
            setShowSuggestions(false);
        };
        window.addEventListener('scroll', handleScroll, { passive: true });

        return () => {
            window.removeEventListener('resize', updateRect);
            window.removeEventListener('scroll', handleScroll);
        };
    }, [showSuggestions]);

    // Scroll selected suggestion into view
    useEffect(() => {
        if (selectedIndex >= 0 && suggestionsRef.current) {
            const selectedElement = suggestionsRef.current.children[selectedIndex];
            if (selectedElement) {
                selectedElement.scrollIntoView({
                    block: 'nearest',
                    behavior: 'smooth'
                });
            }
        }
    }, [selectedIndex]);

    return (
        <div ref={containerRef} className="searchBox w-[100%] h-[50px] bg-gray-200 rounded-[10px] relative">
            <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={handleInputChange}
                onKeyDown={handleKeyDown}
                onFocus={() => setShowSuggestions(true)}
                placeholder="Search for products..."
                className="w-full h-full focus:outline-none bg-transparent pl-4 pr-16 text-[15px] placeholder:text-gray-500"
            />

            {query && (
                <Button
                    onClick={clearSearch}
                    className="!absolute right-[45px] top-[8px] z-50 !w-[37px] h-[37px] !min-w-[37px] !rounded-full !text-gray-500 hover:!text-gray-700"
                >
                    <AiOutlineClose className="text-[18px]" />
                </Button>
            )}

            <Button
                onClick={() => handleSearch()}
                className="!absolute right-[5px] top-[8px] z-50 !w-[37px] h-[37px] !min-w-[37px] !rounded-full !text-black hover:!bg-gray-300"
            >
                <IoSearch className="text-[22px]" />
            </Button>

            {/* Suggestions Dropdown */}
            {showSuggestions && !loading && suggestions.length > 0 && portalRect && createPortal(
                <div
                    ref={suggestionsRef}
                    className="bg-white border border-gray-200 rounded-b-[10px] shadow-lg max-h-80 overflow-y-auto"
                    style={{ zIndex: 20000, position: 'fixed', left: portalRect.left, top: portalRect.top, width: portalRect.width }}
                >
                    {suggestions.map((suggestion, index) => (
                        suggestion.type === 'product' ? (
                            <div
                                key={suggestion.id}
                                onClick={() => handleSuggestionClick(suggestion)}
                                className={`flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-gray-50 transition-colors ${
                                    index === selectedIndex ? 'bg-blue-50 border-l-4 border-blue-500' : ''
                                }`}
                            >
                                <div className="w-12 h-12 rounded-md overflow-hidden bg-gray-100 flex-shrink-0">
                                    <img
                                        src={suggestion.images?.[0] || '/placeholder-image.png'}
                                        alt={suggestion.name}
                                        className="w-full h-full object-cover"
                                        onError={(e) => {
                                            e.target.src = '/placeholder-image.png';
                                        }}
                                    />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="font-medium text-gray-900 truncate">
                                        {suggestion.name}
                                    </div>
                                </div>
                            </div>
                        ) : suggestion.type === 'recent' ? (
                            <div
                                key={`recent-${suggestion.term}`}
                                onClick={() => handleSuggestionClick(suggestion)}
                                className={`flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-gray-50 transition-colors ${
                                    index === selectedIndex ? 'bg-blue-50 border-l-4 border-blue-500' : ''
                                }`}
                            >
                                <div className="w-12 h-12 rounded-md overflow-hidden bg-gray-100 flex-shrink-0 flex items-center justify-center">
                                    <svg className="w-6 h-6 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="font-medium text-gray-900 truncate">
                                        {suggestion.term}
                                    </div>
                                    <div className="text-sm text-gray-500">
                                        Recent search
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div
                                key={`suggestion-${suggestion.term}`}
                                onClick={() => handleSuggestionClick(suggestion)}
                                className={`flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-gray-50 transition-colors ${
                                    index === selectedIndex ? 'bg-blue-50 border-l-4 border-blue-500' : ''
                                }`}
                            >
                                <div className="w-12 h-12 rounded-md overflow-hidden bg-gray-100 flex-shrink-0 flex items-center justify-center">
                                    <IoSearch className="text-2xl text-gray-500" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="font-medium text-gray-900 truncate">
                                        {suggestion.term}
                                    </div>
                                    <div className="text-sm text-gray-500">
                                        Search for {suggestion.term.toLowerCase()}
                                    </div>
                                </div>
                            </div>
                        )
                    ))}

                    {suggestions.length >= 6 && (
                        <div className="px-4 py-3 border-t border-gray-200">
                            <button
                                onClick={() => handleSearch()}
                                className="w-full text-left text-blue-600 hover:text-blue-800 font-medium"
                            >
                                View all results for "{query}"
                            </button>
                        </div>
                    )}
                </div>
            , document.body)}

            {showSuggestions && !loading && suggestions.length === 0 && query.trim() && (
                <div className="absolute top-full left-0 right-0 bg-white border border-gray-200 rounded-b-[10px] shadow-lg p-4 text-center text-gray-500" style={{ zIndex: 20000 }}>
                    No products found for "{query}"
                </div>
            )}

            {showSuggestions && loading && query.trim() && (
                <div className="absolute top-full left-0 right-0 bg-white border border-gray-200 rounded-b-[10px] shadow-lg p-4 text-center text-gray-500" style={{ zIndex: 20000 }}>
                    Searching...
                </div>
            )}
        </div>
    );
};

export default Search;