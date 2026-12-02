import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Minus,
  PackageCheck,
  Plus,
  Search,
  ShoppingBag,
  UserRound,
} from 'lucide-react';
import { MainLayout } from '../layouts/MainLayout';
import { ProductImage } from '../components/ProductImage';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { extractApiError, portalApi } from '../services/api';
import { PortalOrder, PortalProduct } from '../types';
import { formatCurrency, formatShortDate } from '../utils/formatters';

type PortalTab = 'catalog' | 'orders' | 'profile';

export const CustomerPortal: React.FC = () => {
  const { user, updateAuthenticatedUser } = useAuth();
  const { notify } = useToast();
  const [tab, setTab] = useState<PortalTab>('catalog');
  const [products, setProducts] = useState<PortalProduct[]>([]);
  const [orders, setOrders] = useState<PortalOrder[]>([]);
  const [cart, setCart] = useState<
    Record<string, { product: PortalProduct; quantity: number }>
  >({});
  const [search, setSearch] = useState('');
  const [catalogPage, setCatalogPage] = useState(1);
  const [catalogTotalPages, setCatalogTotalPages] = useState(1);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [placingOrder, setPlacingOrder] = useState(false);
  const [profile, setProfile] = useState({
    fullName: user?.fullName || '',
    contactNumber: user?.contactNumber || '',
    address: user?.address || '',
  });

  const fetchCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    try {
      const result = await portalApi.catalog({
        search,
        page: catalogPage,
        limit: 12,
      });
      setProducts(result.items);
      setCatalogTotalPages(result.totalPages);
    } catch (error) {
      notify(extractApiError(error).message, 'error');
    } finally {
      setLoadingCatalog(false);
    }
  }, [catalogPage, notify, search]);

  const fetchOrders = useCallback(async () => {
    setLoadingOrders(true);
    try {
      setOrders(await portalApi.myOrders());
    } catch (error) {
      notify(extractApiError(error).message, 'error');
    } finally {
      setLoadingOrders(false);
    }
  }, [notify]);

  useEffect(() => {
    void fetchCatalog();
  }, [fetchCatalog]);

  useEffect(() => {
    if (tab === 'orders') void fetchOrders();
  }, [fetchOrders, tab]);

  useEffect(() => {
    setProfile({
      fullName: user?.fullName || '',
      contactNumber: user?.contactNumber || '',
      address: user?.address || '',
    });
  }, [user]);

  const cartItems = useMemo(
    () => Object.values(cart),
    [cart]
  );
  const cartTotal = cartItems.reduce(
    (total, item) => total + item.product.price * item.quantity,
    0
  );
  const profileComplete = Boolean(
    user?.contactNumber?.trim() && user?.address?.trim()
  );

  const updateQuantity = (product: PortalProduct, delta: number) => {
    setCart((current) => {
      const currentItem = current[product._id];
      const nextQuantity = (currentItem?.quantity || 0) + delta;
      if (nextQuantity < 1) {
        const next = { ...current };
        delete next[product._id];
        return next;
      }
      return {
        ...current,
        [product._id]: { product, quantity: nextQuantity },
      };
    });
  };

  const saveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    setSavingProfile(true);
    try {
      const updated = await portalApi.updateProfile(profile);
      updateAuthenticatedUser(updated);
      notify('Your profile was updated.', 'success');
    } catch (error) {
      notify(extractApiError(error).message, 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const placeOrder = async () => {
    if (!profileComplete) {
      setTab('profile');
      notify('Add your phone number and address before placing an order.', 'info');
      return;
    }
    if (cartItems.length === 0) return;

    setPlacingOrder(true);
    try {
      const result = await portalApi.submitOrder(
        cartItems.map(({ product, quantity }) => ({
          productId: product._id,
          quantity,
        }))
      );
      setCart({});
      notify(result.message, 'success');
      setTab('orders');
    } catch (error) {
      notify(extractApiError(error).message, 'error');
    } finally {
      setPlacingOrder(false);
    }
  };

  const tabs: Array<{ id: PortalTab; label: string; icon: React.ReactNode }> = [
    { id: 'catalog', label: 'Shop', icon: <ShoppingBag className="w-4 h-4" /> },
    { id: 'orders', label: 'My orders', icon: <PackageCheck className="w-4 h-4" /> },
    { id: 'profile', label: 'My profile', icon: <UserRound className="w-4 h-4" /> },
  ];

  return (
    <MainLayout
      pageTitle="Customer Portal"
      breadcrumb={tab === 'catalog' ? 'Shop' : tab === 'orders' ? 'My orders' : 'My profile'}
      metaInfo={user?.fullName}
      hasNavigation={false}
    >
      <nav
        aria-label="Customer portal"
        className="mb-7 flex flex-wrap gap-2 border-b border-[var(--color-border)] pb-4"
      >
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-current={tab === item.id ? 'page' : undefined}
            onClick={() => setTab(item.id)}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors ${
              tab === item.id
                ? 'bg-[#1E3B2F] text-[#F5F0E6]'
                : 'border border-[var(--color-border)] bg-white text-[var(--color-ink-muted)] hover:text-[var(--color-forest)]'
            }`}
          >
            {item.icon}
            {item.label}
          </button>
        ))}
      </nav>

      {tab === 'catalog' ? (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
          <section aria-label="Available products">
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1 className="font-serif text-2xl font-medium text-[var(--color-forest)]">
                  Available products
                </h1>
                <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
                  Browse products and submit an order request.
                </p>
              </div>
              <label className="relative block sm:w-64">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-ink-subtle)]" />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setCatalogPage(1);
                  }}
                  placeholder="Search products"
                  aria-label="Search products"
                  className="w-full rounded-lg border border-[var(--color-border)] bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#1E3B2F]"
                />
              </label>
            </div>

            {loadingCatalog ? (
              <p className="rounded-xl border border-[var(--color-border)] bg-white p-8 text-center text-sm text-[var(--color-ink-muted)]">
                Loading catalog...
              </p>
            ) : products.length === 0 ? (
              <p className="rounded-xl border border-[var(--color-border)] bg-white p-8 text-center text-sm text-[var(--color-ink-muted)]">
                No available products match your search.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-3">
                {products.map((product) => (
                  <article
                    key={product._id}
                    className="overflow-hidden rounded-xl border border-[var(--color-border)] bg-white"
                  >
                    <ProductImage
                      src={product.image}
                      alt={product.productName}
                      className="h-52 w-full"
                    />
                    <div className="p-4">
                      <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--color-ink-subtle)]">
                        {product.category}
                      </p>
                      <h2 className="mt-1 font-serif text-lg font-medium text-[var(--color-forest)]">
                        {product.productName}
                      </h2>
                      <p className="mt-2 min-h-12 text-sm leading-relaxed text-[var(--color-ink-muted)]">
                        {product.description}
                      </p>
                      <div className="mt-4 flex items-center justify-between gap-3">
                        <span className="font-semibold tabular-nums text-[var(--color-ink)]">
                          {formatCurrency(product.price)}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(product, 1)}
                          disabled={(cart[product._id]?.quantity || 0) >= 100}
                          className="rounded-lg bg-[#1E3B2F] px-3 py-2 text-xs font-medium text-[#F5F0E6] hover:bg-[#152B22]"
                        >
                          Add to cart
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
            {!loadingCatalog && catalogTotalPages > 1 ? (
              <div className="mt-5 flex items-center justify-between border-t border-[var(--color-border)] pt-4">
                <span className="text-xs text-[var(--color-ink-subtle)]">
                  Page {catalogPage} of {catalogTotalPages}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={catalogPage <= 1}
                    onClick={() => setCatalogPage((page) => page - 1)}
                    aria-label="Previous catalog page"
                    className="rounded-lg border border-[var(--color-border)] p-2 disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={catalogPage >= catalogTotalPages}
                    onClick={() => setCatalogPage((page) => page + 1)}
                    aria-label="Next catalog page"
                    className="rounded-lg border border-[var(--color-border)] p-2 disabled:opacity-40"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ) : null}
          </section>

          <aside className="h-fit rounded-xl border border-[var(--color-border)] bg-white p-5 xl:sticky xl:top-6">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-medium text-[var(--color-forest)]">
                Your cart
              </h2>
              <span className="rounded-full bg-[#E9E3D7] px-2.5 py-1 text-xs font-medium text-[#1E3B2F]">
                {cartItems.reduce((sum, item) => sum + item.quantity, 0)}
              </span>
            </div>
            {cartItems.length === 0 ? (
              <p className="mt-4 text-sm text-[var(--color-ink-muted)]">
                Your cart is empty. Add a product to get started.
              </p>
            ) : (
              <>
                <ul className="mt-4 divide-y divide-[var(--color-border)]">
                  {cartItems.map(({ product, quantity }) => (
                    <li key={product._id} className="flex items-start justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[var(--color-ink)]">
                          {product.productName}
                        </p>
                        <p className="mt-1 text-xs tabular-nums text-[var(--color-ink-muted)]">
                          {formatCurrency(product.price)} each
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          aria-label={`Remove one ${product.productName}`}
                          onClick={() => updateQuantity(product, -1)}
                          className="rounded border border-[var(--color-border)] p-1.5"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="min-w-5 text-center text-sm">{quantity}</span>
                        <button
                          type="button"
                          aria-label={`Add one ${product.productName}`}
                          disabled={quantity >= 100}
                          onClick={() => updateQuantity(product, 1)}
                          className="rounded border border-[var(--color-border)] p-1.5 disabled:opacity-40"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
                <div className="mt-3 flex justify-between border-t border-[var(--color-border)] pt-4 text-sm font-semibold">
                  <span>Estimated total</span>
                  <span className="tabular-nums">{formatCurrency(cartTotal)}</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[var(--color-ink-subtle)]">
                  Prices and availability are confirmed at submission. Inventory is reserved while your request is pending.
                </p>
                <button
                  type="button"
                  disabled={placingOrder}
                  onClick={() => void placeOrder()}
                  className="mt-4 w-full rounded-lg bg-[#1E3B2F] px-4 py-3 text-sm font-medium text-[#F5F0E6] hover:bg-[#152B22] disabled:cursor-wait disabled:opacity-60"
                >
                  {placingOrder ? 'Submitting...' : 'Submit order request'}
                </button>
              </>
            )}
          </aside>
        </div>
      ) : tab === 'orders' ? (
        <section>
          <div className="mb-5">
            <h1 className="font-serif text-2xl font-medium text-[var(--color-forest)]">
              Order history
            </h1>
            <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
              Track the status of your order requests.
            </p>
          </div>
          {loadingOrders ? (
            <p className="rounded-xl border border-[var(--color-border)] bg-white p-8 text-center text-sm text-[var(--color-ink-muted)]">
              Loading your orders...
            </p>
          ) : orders.length === 0 ? (
            <p className="rounded-xl border border-[var(--color-border)] bg-white p-8 text-center text-sm text-[var(--color-ink-muted)]">
              You have not placed any orders yet.
            </p>
          ) : (
            <div className="space-y-3">
              {orders.map((order) => (
                <article
                  key={order._id}
                  className="rounded-xl border border-[var(--color-border)] bg-white p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-sm font-medium text-[var(--color-forest)]">
                        {order.orderNumber}
                      </p>
                      <p className="mt-1 text-xs text-[var(--color-ink-subtle)]">
                        Placed {formatShortDate(order.orderDate)}
                      </p>
                    </div>
                    <StatusBadge status={order.status} />
                  </div>
                  <ul className="mt-4 space-y-2 border-t border-[var(--color-border)] pt-4">
                    {order.orderItems.map((item) => (
                      <li
                        key={item.productId}
                        className="flex justify-between gap-3 text-sm"
                      >
                        <span className="text-[var(--color-ink-muted)]">
                          {item.productName} × {item.quantity}
                        </span>
                        <span className="shrink-0 tabular-nums">
                          {formatCurrency(item.subtotal)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-4 flex justify-between border-t border-[var(--color-border)] pt-3 text-sm font-semibold">
                    <span>Order total</span>
                    <span className="tabular-nums">{formatCurrency(order.totalAmount)}</span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      ) : (
        <section className="max-w-2xl rounded-xl border border-[var(--color-border)] bg-white p-6 sm:p-8">
          <h1 className="font-serif text-2xl font-medium text-[var(--color-forest)]">
            My profile
          </h1>
          <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
            Manage the contact details used for your order requests.
          </p>
          <form onSubmit={(event) => void saveProfile(event)} className="mt-6 space-y-4">
            <label className="block text-sm font-medium text-[var(--color-ink)]">
              Full name
              <input
                required
                minLength={2}
                maxLength={100}
                value={profile.fullName}
                onChange={(event) =>
                  setProfile((current) => ({ ...current, fullName: event.target.value }))
                }
                className="mt-1.5 w-full rounded-lg border border-[var(--color-border)] px-3 py-2.5 text-sm outline-none focus:border-[#1E3B2F]"
              />
            </label>
            <label className="block text-sm font-medium text-[var(--color-ink)]">
              Account email
              <input
                value={user?.email || ''}
                readOnly
                className="mt-1.5 w-full rounded-lg border border-[var(--color-border)] bg-[#F7F5F0] px-3 py-2.5 text-sm text-[var(--color-ink-muted)]"
              />
            </label>
            <label className="block text-sm font-medium text-[var(--color-ink)]">
              Phone number
              <input
                required
                minLength={5}
                maxLength={32}
                value={profile.contactNumber}
                onChange={(event) =>
                  setProfile((current) => ({
                    ...current,
                    contactNumber: event.target.value,
                  }))
                }
                className="mt-1.5 w-full rounded-lg border border-[var(--color-border)] px-3 py-2.5 text-sm outline-none focus:border-[#1E3B2F]"
              />
            </label>
            <label className="block text-sm font-medium text-[var(--color-ink)]">
              Address
              <textarea
                required
                minLength={5}
                maxLength={300}
                rows={3}
                value={profile.address}
                onChange={(event) =>
                  setProfile((current) => ({ ...current, address: event.target.value }))
                }
                className="mt-1.5 w-full resize-y rounded-lg border border-[var(--color-border)] px-3 py-2.5 text-sm outline-none focus:border-[#1E3B2F]"
              />
            </label>
            {!profileComplete ? (
              <p className="text-xs text-[var(--color-ink-subtle)]">
                Save a phone number and address to enable order requests.
              </p>
            ) : null}
            <button
              type="submit"
              disabled={savingProfile}
              className="rounded-lg bg-[#1E3B2F] px-5 py-3 text-sm font-medium text-[#F5F0E6] hover:bg-[#152B22] disabled:cursor-wait disabled:opacity-60"
            >
              {savingProfile ? 'Saving...' : 'Save profile'}
            </button>
          </form>
        </section>
      )}
    </MainLayout>
  );
};
