import React, { useMemo, useState } from "react";
import { Slider, Rating, Switch, Button, TextField, InputAdornment, Tooltip } from "@mui/material";
import CategoryIcon from "@mui/icons-material/CategoryRounded";
import PriceIcon from "@mui/icons-material/PriceChangeRounded";
import StarIcon from "@mui/icons-material/StarRounded";
import StockIcon from "@mui/icons-material/Inventory2Rounded";
import SearchIcon from "@mui/icons-material/SearchRounded";
import TuneIcon from "@mui/icons-material/TuneRounded";

/*
  SideBar props:
    - categories: Array<{ name: string, count: number }>
    - selectedCategories: string[]
    - onToggleCategory: (name: string) => void
    - minPrice: number
    - maxPrice: number
    - priceRange: [number, number]
    - onPriceChange: (range: [number, number]) => void
    - rating: number // minimum rating
    - onRatingChange: (value: number) => void
    - inStockOnly: boolean
    - onInStockChange: (value: boolean) => void
    - searchTerm?: string
    - onSearchTermChange?: (value: string) => void
    - onClear?: () => void
*/

const Card = ({ title, icon, children }) => (
  <div className="rounded-2xl p-[1px] bg-gradient-to-r from-emerald-400 via-lime-300 to-emerald-500 shadow-[0_1px_0_rgba(16,185,129,.25),0_8px_20px_rgba(16,185,129,.18)]">
    <div className="bg-white rounded-[15px] overflow-hidden">
      <div className="px-4 py-3 bg-gradient-to-r from-white to-gray-50 border-b border-gray-100 flex items-center gap-2">
        <div className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-emerald-100 text-emerald-700">
          {icon}
        </div>
        <h3 className="text-sm font-semibold text-gray-700 tracking-wide">{title}</h3>
      </div>
      <div className="p-4">{children}</div>
    </div>
  </div>
);

const SideBar = ({
  categories = [],
  selectedCategories = [],
  onToggleCategory = () => {},
  minPrice = 0,
  maxPrice = 1000,
  priceRange = [minPrice, maxPrice],
  onPriceChange = () => {},
  rating = 0,
  onRatingChange = () => {},
  inStockOnly = false,
  onInStockChange = () => {},
  searchTerm = "",
  onSearchTermChange = () => {},
  onClear = () => {},
}) => {
  const [localMin, setLocalMin] = useState(priceRange[0]);
  const [localMax, setLocalMax] = useState(priceRange[1]);

  React.useEffect(() => {
    setLocalMin(priceRange[0]);
    setLocalMax(priceRange[1]);
  }, [priceRange[0], priceRange[1]]);

  const clamp = (val, min, max) => Math.min(max, Math.max(min, val));
  const applyInputPrice = () => {
    const minV = clamp(Number(localMin || 0), minPrice, maxPrice);
    const maxV = clamp(Number(localMax || 0), minPrice, maxPrice);
    if (minV <= maxV) {
      onPriceChange([minV, maxV]);
    } else {
      onPriceChange([maxV, minV]);
    }
  };

  const categoryList = useMemo(() => {
    return categories.sort((a, b) => a.name.localeCompare(b.name));
  }, [categories]);

  return (
    <aside className="sidebar w-full sticky top-4 flex flex-col gap-4">
      {/* Header & Clear */}
      <div className="rounded-xl bg-gradient-to-r from-emerald-500/15 to-lime-400/15 border border-emerald-200/60 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-emerald-700">
          <TuneIcon fontSize="small" />
          <span className="text-sm font-semibold">Filters</span>
        </div>
        <Tooltip title="Reset all filters">
          <Button size="small" variant="contained" onClick={onClear} className="!normal-case !rounded-full bg-gradient-to-r from-emerald-500 to-lime-500 hover:from-emerald-600 hover:to-lime-600 shadow">
            Clear
          </Button>
        </Tooltip>
      </div>

      {/* Search */}
      <Card title="Search" icon={<SearchIcon fontSize="small" />}> 
        <TextField
          size="small"
          fullWidth
          placeholder="Search products"
          value={searchTerm}
          onChange={(e) => onSearchTermChange?.(e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon className="text-emerald-600" />
              </InputAdornment>
            ),
          }}
          sx={{
            '& .MuiOutlinedInput-root': {
              borderRadius: '12px',
              transition: 'box-shadow .2s ease',
            },
          }}
        />
      </Card>

      {/* Categories */}
      <Card title="Categories" icon={<CategoryIcon fontSize="small" />}> 
        <ul className="space-y-2 max-h-60 overflow-auto pr-1">
          {categoryList.map((c) => {
            const selected = selectedCategories.includes(c.name);
            return (
              <li key={c.name}>
                <button
                  type="button"
                  onClick={() => onToggleCategory(c.name)}
                  className={`w-full text-left flex items-center gap-3 px-3 py-2 rounded-lg border transition-all duration-200 group ${
                    selected
                      ? 'bg-gradient-to-r from-emerald-50 to-lime-50 border-emerald-300'
                      : 'bg-white hover:bg-emerald-50/50 border-gray-200 hover:border-emerald-300'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full shadow ${
                      selected ? 'bg-emerald-500' : 'bg-gray-300 group-hover:bg-emerald-300'
                    }`}
                  />
                  <span className={`text-sm ${selected ? 'text-emerald-800' : 'text-gray-700 group-hover:text-gray-900'}`}>
                    {c.name}
                  </span>
                  <span className={`ml-auto text-xs ${selected ? 'text-emerald-700' : 'text-gray-500'}`}>{c.count}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </Card>

      {/* Price */}
      <Card title="Price range" icon={<PriceIcon fontSize="small" />}> 
        <div className="px-1">
          <Slider
            value={priceRange}
            onChange={(_, value) => onPriceChange(value)}
            valueLabelDisplay="auto"
            min={Math.floor(minPrice)}
            max={Math.ceil(maxPrice)}
            disableSwap
            sx={{
              color: '#10B981',
              '& .MuiSlider-rail': { opacity: 0.5 },
              '& .MuiSlider-track': {
                border: 'none',
                background: 'linear-gradient(90deg, #10B981, #84CC16)'
              },
              '& .MuiSlider-thumb': {
                backgroundColor: '#10B981',
                boxShadow: '0 3px 8px rgba(16,185,129,0.35)'
              }
            }}
          />
          <div className="flex items-center gap-2 mt-3">
            <TextField
              size="small"
              type="number"
              label="Min"
              value={localMin}
              onChange={(e) => setLocalMin(e.target.value)}
              onBlur={applyInputPrice}
            />
            <span className="text-gray-400">—</span>
            <TextField
              size="small"
              type="number"
              label="Max"
              value={localMax}
              onChange={(e) => setLocalMax(e.target.value)}
              onBlur={applyInputPrice}
            />
            <Button size="small" variant="outlined" onClick={applyInputPrice} className="!normal-case !rounded-full">
              Apply
            </Button>
          </div>
        </div>
      </Card>

      {/* Rating */}
      <Card title="Minimum rating" icon={<StarIcon fontSize="small" />}> 
        <div className="flex items-center gap-2">
          <Rating
            value={Number(rating) || 0}
            precision={0.5}
            onChange={(_, val) => onRatingChange(val || 0)}
          />
          <span className="text-sm text-gray-600">{Number(rating) || 0}+ stars</span>
        </div>
        <div className="flex flex-wrap gap-2 mt-3">
          {[4, 3, 2, 1, 0].map((v) => (
            <button
              key={v}
              onClick={() => onRatingChange(v)}
              className={`px-3 py-1 rounded-full text-sm transition ${
                rating === v
                  ? 'bg-gradient-to-r from-emerald-500 to-lime-500 text-white shadow'
                  : 'bg-white text-gray-700 border border-gray-300 hover:border-emerald-400'
              }`}
            >
              {v}+ ⭐
            </button>
          ))}
        </div>
      </Card>

      {/* Availability */}
      <Card title="Availability" icon={<StockIcon fontSize="small" />}> 
        <label className="flex items-center justify-between w-full">
          <div>
            <div className="text-sm font-medium text-gray-800">In stock only</div>
            <div className="text-xs text-gray-500">Hide out-of-stock items</div>
          </div>
          <Switch checked={inStockOnly} onChange={(e) => onInStockChange(e.target.checked)} />
        </label>
      </Card>
    </aside>
  );
};

export default SideBar;
