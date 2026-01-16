// src/pages/PublicMarket.jsx
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

// Public marketplace (read-only list view)
// • Fetches all active products and lists them in a table-like layout
// • No CRUD/cart/details here; clicking a row redirects to /login
// • Clean, fast, light/dark friendly

const API = process.env.REACT_APP_API_BASE || 'http://localhost:5000';

function imgSrc(url) {
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  return `${API}${url}`;
}

function rupee(n) {
  const v = Number(n || 0);
  return v.toLocaleString('en-IN', { maximumFractionDigits: 0 });
}

export default function PublicMarket() {
  const nav = useNavigate();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const r = await fetch(`${API}/products?onlyActive=true`);
        const data = await r.json();
        if (!mounted || !data?.success) throw new Error('Failed');
        setProducts(Array.isArray(data.products) ? data.products : []);
      } catch (e) {
        console.error('Public market fetch failed:', e);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products;
    return products.filter(p => `${p?.name || ''} ${p?.category || ''} ${p?.email || ''}`.toLowerCase().includes(q));
  }, [products, query]);

  const handleRowClick = () => nav('/login');

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 transition-colors">
      {/* Header */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-50">All Products</h1>
            <p className="mt-1 text-slate-600 dark:text-slate-400">Public listing. Click any product to login and continue.</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-sm text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-900 rounded-xl px-3 py-1.5">
              {loading ? 'Loading…' : `${filtered.length} item${filtered.length === 1 ? '' : 's'}`}
            </div>
          </div>
        </div>

        {/* Search (visual, client-side) */}
        <div className="mt-4">
          <label htmlFor="q" className="sr-only">Search</label>
          <input
            id="q"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search products by name, category, or farmer"
            className="w-full sm:max-w-xl rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 px-4 py-2.5 outline-none focus:ring-2 focus:ring-emerald-400"
          />
        </div>
      </div>

      {/* List header */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="hidden md:grid grid-cols-12 items-center px-4 py-3 text-xs font-medium uppercase tracking-wider text-slate-600 dark:text-slate-300 border-y border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 rounded-t-2xl">
          <div className="col-span-5">Product</div>
          <div className="col-span-2">Category</div>
          <div className="col-span-2">Price</div>
          <div className="col-span-3">Farmer</div>
        </div>
      </div>

      {/* Rows */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-24">
        <ul className="divide-y divide-slate-200 dark:divide-slate-800 border-x border-b border-slate-200 dark:border-slate-800 rounded-b-2xl bg-white dark:bg-slate-950/30">
          {(loading ? Array.from({ length: 8 }).map((_, i) => ({ _id: `ph-${i}` })) : filtered).map((p) => (
            <li
              key={p._id || p.name}
              onClick={handleRowClick}
              onKeyDown={(e) => (e.key === 'Enter' ? handleRowClick() : null)}
              role="button"
              tabIndex={0}
              className="group grid grid-cols-12 gap-3 items-center px-4 py-4 hover:bg-slate-50 dark:hover:bg-slate-900 cursor-pointer transition-colors"
            >
              {/* Product */}
              <div className="col-span-12 md:col-span-5 flex items-center gap-3">
                <div className={`h-16 w-20 flex-shrink-0 overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800 ${p._id?.startsWith('ph-') ? 'animate-pulse' : ''}`}>
                  {p._id?.startsWith('ph-') ? (
                    <div className="h-full w-full" />
                  ) : (
                    <img src={imgSrc(p.imageUrl)} alt={p.name} className="h-full w-full object-cover" loading="lazy" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100" title={p.name || 'Product'}>
                    {p.name || 'Product'}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">{p.unit ? `Unit: ${p.unit}` : ''}</p>
                </div>
              </div>

              {/* Category */}
              <div className="col-span-6 md:col-span-2 text-sm text-slate-700 dark:text-slate-200">
                {p.category || (p._id?.startsWith('ph-') ? <span className="inline-block h-4 w-20 rounded bg-slate-100 dark:bg-slate-800 animate-pulse" /> : '—')}
              </div>

              {/* Price */}
              <div className="col-span-6 md:col-span-2 text-sm font-medium text-slate-900 dark:text-slate-100">
                {p._id?.startsWith('ph-') ? (
                  <span className="inline-block h-4 w-24 rounded bg-slate-100 dark:bg-slate-800 animate-pulse" />
                ) : (
                  <>
                    ₹{rupee(p.pricePerUnit)} <span className="text-slate-500 dark:text-slate-400 font-normal">/ {p.unit || 'unit'}</span>
                  </>
                )}
              </div>

              {/* Farmer */}
              <div className="col-span-12 md:col-span-3 flex items-center justify-between md:justify-start gap-3">
                <p className="truncate text-sm text-slate-700 dark:text-slate-300" title={p.email || ''}>
                  {p._id?.startsWith('ph-') ? <span className="inline-block h-4 w-36 rounded bg-slate-100 dark:bg-slate-800 animate-pulse" /> : (p.email || 'Farmer')}
                </p>
                <span className="ml-auto inline-flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-400 opacity-0 group-hover:opacity-100 transition-opacity">
                  View • Login
                </span>
              </div>
            </li>
          ))}
        </ul>

        {!loading && filtered.length === 0 && (
          <div className="text-center text-slate-600 dark:text-slate-400 py-12">No matching products.</div>
        )}
      </div>
    </div>
  );
}
