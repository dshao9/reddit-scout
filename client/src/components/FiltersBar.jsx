import { useRef } from 'react';

const PRODUCTS = ['all', 'chase', 'contracts', 'envapp', 'mealplanner'];
const STATUSES = ['all', 'saved', 'dm_sent', 'replied', 'converted', 'closed'];
const PRODUCT_LABEL = { all: 'All', chase: 'Chase', contracts: 'Contracts', envapp: 'EnvApp', mealplanner: 'MealPlanner' };
const STATUS_LABEL  = { all: 'All', saved: 'Saved', dm_sent: "DM'd", replied: 'Replied', converted: 'Converted', closed: 'Closed' };

export default function FiltersBar({ filters, onFilterChange }) {
  const debTimer = useRef(null);

  function handleSearch(e) {
    clearTimeout(debTimer.current);
    const v = e.target.value;
    debTimer.current = setTimeout(() => onFilterChange('q', v), 280);
  }

  return (
    <div id="filtersBar">
      <div className="filter-group">
        <span className="filter-label">Product</span>
        {PRODUCTS.map(v => (
          <button
            key={v}
            className={`tab${filters.product === v ? ' on' : ''}`}
            onClick={() => onFilterChange('product', v)}
          >
            {PRODUCT_LABEL[v]}
          </button>
        ))}
      </div>
      <div className="filter-group">
        <span className="filter-label">Status</span>
        {STATUSES.map(v => (
          <button
            key={v}
            className={`tab${filters.status === v ? ' on' : ''}`}
            onClick={() => onFilterChange('status', v)}
          >
            {STATUS_LABEL[v]}
          </button>
        ))}
      </div>
      <input
        type="search"
        id="searchInput"
        placeholder="Search leads…"
        onInput={handleSearch}
      />
    </div>
  );
}
