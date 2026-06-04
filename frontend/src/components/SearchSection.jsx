import { useState } from 'react';

const sortOptions = [
  { key: 'score', label: '潜力分' },
  { key: 'price_asc', label: '价格↑' },
  { key: 'price_desc', label: '价格↓' },
  { key: 'sales', label: '销量' },
  { key: 'new', label: '上新时间' },
];

export default function SearchSection({ onSearch, onSortChange, onPriceFilter, currentSort }) {
  const [keyword, setKeyword] = useState('');
  const [minPrice, setMinPrice] = useState('0');
  const [maxPrice, setMaxPrice] = useState('3000');

  const handleKeywordChange = (e) => {
    setKeyword(e.target.value);
    onSearch(e.target.value);
  };

  const handlePriceApply = () => {
    onPriceFilter(Number(minPrice) || 0, Number(maxPrice) || 99999);
  };

  return (
    <div className="search-section">
      <div className="search-box">
        <input
          type="text"
          placeholder="🔍 搜索商品或商户..."
          value={keyword}
          onChange={handleKeywordChange}
        />
      </div>
      <div className="sort-row">
        {sortOptions.map((opt) => (
          <button
            key={opt.key}
            className={`sort-btn ${currentSort === opt.key ? 'active' : ''}`}
            onClick={() => onSortChange(opt.key)}
          >
            {opt.label}
          </button>
        ))}
      </div>
      <div className="price-range">
        <span>💰 价格区间:</span>
        <input
          type="number"
          placeholder="最低价"
          value={minPrice}
          onChange={(e) => setMinPrice(e.target.value)}
        />
        <span>-</span>
        <input
          type="number"
          placeholder="最高价"
          value={maxPrice}
          onChange={(e) => setMaxPrice(e.target.value)}
        />
        <button onClick={handlePriceApply}>筛选</button>
      </div>
    </div>
  );
}
