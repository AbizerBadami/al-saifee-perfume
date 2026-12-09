import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FiDollarSign,
  FiShoppingBag,
  FiPackage,
  FiLogOut,
  FiPlus,
  FiEdit,
  FiTrash2,
  FiX,
  FiUpload,
  FiImage,
  FiCheck,
  FiCopy,
  FiRefreshCw,
  FiMail
} from 'react-icons/fi';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { ordersAPI, reviewsAPI, mediaAPI, newsletterAPI, type MediaObject } from '../lib/api';
import { Product, Order, Review, StoreSettings } from '../types';
import styles from './AdminDashboard.module.css';

const SAMPLE_PHOTOS = [
  'https://images.unsplash.com/photo-1594035910387-fea47794261f?auto=format&fit=crop&q=80&w=800',
  'https://images.unsplash.com/photo-1547887537-6158d64c35b3?auto=format&fit=crop&q=80&w=800',
  'https://images.unsplash.com/photo-1588405748880-12d1d2a59f75?auto=format&fit=crop&q=80&w=800',
  'https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?auto=format&fit=crop&q=80&w=800',
  'https://images.unsplash.com/photo-1615397349754-cfa2066a298e?auto=format&fit=crop&q=80&w=800',
  'https://images.unsplash.com/photo-1595425970377-c9703cf48b6d?auto=format&fit=crop&q=80&w=800'
];

const DEFAULT_NEW_PRODUCT: Partial<Product> = {
  title: '',
  subtitle: '',
  category: 'Perfumes',
  fragranceFamily: 'Woody',
  price: 1500,
  salePrice: undefined,
  stock: 20,
  description: '',
  topNotes: ['Bergamot'],
  middleNotes: ['Grasse Rose'],
  baseNotes: ['Cambodian Oud'],
  longevity: '12–14 Hours',
  projection: 'Moderate & Enveloping',
  bottleSizes: ['12ml Attar Oil', '50ml Spray', '100ml Spray'],
  images: [SAMPLE_PHOTOS[0]],
  rating: 5.0,
  reviewCount: 0,
  isBestSeller: false,
  isFeatured: true,
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/** Downscale images larger than 1600px on longest side to crisp WebP/JPEG before R2 upload. */
async function optimizeImageForUpload(file: File): Promise<File> {
  if (file.size <= 450 * 1024 && (file.type === 'image/webp' || file.type === 'image/jpeg' || file.type === 'image/png')) {
    return file;
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Invalid image'));
      el.src = objectUrl;
    });
    const maxSide = 1600;
    const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
    if (scale === 1 && file.size <= 1.5 * 1024 * 1024) return file;

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const targetType = file.type === 'image/png' ? 'image/png' : 'image/webp';
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, targetType, 0.86)
    );
    if (!blob) return file;
    const ext = targetType === 'image/png' ? 'png' : 'webp';
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'image';
    return new File([blob], `${baseName}.${ext}`, { type: targetType });
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export const AdminDashboard: React.FC = () => {
  const { logout, isAdmin } = useAuth();
  const {
    products,
    settings,
    saveProduct,
    deleteProduct,
    updateSettings,
  } = useStore();

  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<'orders' | 'products' | 'media' | 'reviews' | 'settings'>('orders');

  // ---------- Orders State ----------
  const [adminOrders, setAdminOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState('');
  const [shippingModalOrder, setShippingModalOrder] = useState<Order | null>(null);
  const [trackingDraft, setTrackingDraft] = useState('');
  const [statusDraft, setStatusDraft] = useState<Order['status']>('Processing');
  const [paymentDraft, setPaymentDraft] = useState<Order['paymentStatus']>('Paid');
  const [orderSaving, setOrderSaving] = useState(false);
  const [orderSaveMsg, setOrderSaveMsg] = useState('');

  const fetchOrders = useCallback(async () => {
    setOrdersLoading(true);
    setOrdersError('');
    try {
      const res = await ordersAPI.list(100, 0);
      setAdminOrders(res.orders || []);
    } catch (err) {
      setOrdersError(err instanceof Error ? err.message : 'Could not load orders.');
    } finally {
      setOrdersLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) fetchOrders();
  }, [isAdmin, fetchOrders]);

  const handleOrderStatus = async (orderId: string, status: Order['status']) => {
    setOrdersError('');
    try {
      await ordersAPI.updateStatus(orderId, { status });
      setAdminOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)));
    } catch (err) {
      setOrdersError(err instanceof Error ? err.message : 'Could not update order.');
    }
  };

  const openOrderModal = (order: Order) => {
    setShippingModalOrder(order);
    setTrackingDraft(order.trackingNumber || '');
    setStatusDraft(order.status);
    setPaymentDraft(order.paymentStatus);
    setOrderSaveMsg('');
  };

  const handleSaveOrderDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shippingModalOrder) return;
    setOrderSaving(true);
    setOrderSaveMsg('');
    try {
      const trimmedTracking = trackingDraft.trim();
      await ordersAPI.updateStatus(shippingModalOrder.id, {
        status: statusDraft,
        trackingNumber: trimmedTracking || null,
        paymentStatus: paymentDraft,
      });
      const updatedOrder: Order = {
        ...shippingModalOrder,
        status: statusDraft,
        trackingNumber: trimmedTracking || null,
        paymentStatus: paymentDraft,
      };
      setAdminOrders((prev) => prev.map((o) => (o.id === shippingModalOrder.id ? updatedOrder : o)));
      setShippingModalOrder(updatedOrder);
      setOrderSaveMsg('Order dispatch details updated.');
    } catch (err) {
      setOrderSaveMsg(err instanceof Error ? err.message : 'Failed to update order.');
    } finally {
      setOrderSaving(false);
    }
  };

  // ---------- R2 Media Library State ----------
  const [mediaObjects, setMediaObjects] = useState<MediaObject[]>([]);
  const [mediaLoading, setMediaLoading] = useState(false);
  const [mediaError, setMediaError] = useState('');
  const [mediaUploading, setMediaUploading] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const fetchMedia = useCallback(async () => {
    setMediaLoading(true);
    setMediaError('');
    try {
      const res = await mediaAPI.list();
      setMediaObjects(res.objects || []);
    } catch (err) {
      setMediaError(err instanceof Error ? err.message : 'Could not load R2 media library.');
    } finally {
      setMediaLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAdmin && (activeTab === 'media' || activeTab === 'products')) {
      fetchMedia();
    }
  }, [isAdmin, activeTab, fetchMedia]);

  const handleDirectR2Upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setMediaError('');
    setMediaUploading(true);
    try {
      for (const rawFile of Array.from(files)) {
        if (!rawFile.type.startsWith('image/')) {
          throw new Error(`"${rawFile.name}" is not an image file.`);
        }
        if (rawFile.size > 10 * 1024 * 1024) {
          throw new Error(`"${rawFile.name}" exceeds 10MB.`);
        }
        const optimized = await optimizeImageForUpload(rawFile);
        await mediaAPI.upload(optimized, 'products');
      }
      await fetchMedia();
    } catch (err) {
      setMediaError(err instanceof Error ? err.message : 'Upload to R2 failed.');
    } finally {
      setMediaUploading(false);
      e.target.value = '';
    }
  };

  const handleDeleteR2Object = async (key: string) => {
    setMediaError('');
    try {
      await mediaAPI.remove(key);
      setMediaObjects((prev) => prev.filter((m) => m.key !== key));
    } catch (err) {
      setMediaError(err instanceof Error ? err.message : 'Could not delete media file.');
    }
  };

  // ---------- Reviews Moderation State ----------
  const [adminReviews, setAdminReviews] = useState<Review[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [adminReviewsError, setAdminReviewsError] = useState('');

  const fetchAdminReviews = useCallback(async () => {
    setReviewsLoading(true);
    setAdminReviewsError('');
    try {
      const [pending, approved, rejected] = await Promise.all([
        reviewsAPI.adminList('Pending'),
        reviewsAPI.adminList('Approved'),
        reviewsAPI.adminList('Rejected'),
      ]);
      const merged = [...pending.reviews, ...approved.reviews, ...rejected.reviews].sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      );
      setAdminReviews(merged);
    } catch (err) {
      setAdminReviewsError(err instanceof Error ? err.message : 'Could not load reviews.');
    } finally {
      setReviewsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) fetchAdminReviews();
  }, [isAdmin, fetchAdminReviews]);

  const handleReviewStatus = async (reviewId: string, status: 'Approved' | 'Rejected') => {
    setAdminReviewsError('');
    try {
      await reviewsAPI.moderate(reviewId, status);
      setAdminReviews((prev) => prev.map((x) => (x.id === reviewId ? { ...x, status } : x)));
    } catch (err) {
      setAdminReviewsError(err instanceof Error ? err.message : 'Could not update review.');
    }
  };

  const handleDeleteReview = async (reviewId: string) => {
    setAdminReviewsError('');
    try {
      await reviewsAPI.delete(reviewId);
      setAdminReviews((prev) => prev.filter((x) => x.id !== reviewId));
    } catch (err) {
      setAdminReviewsError(err instanceof Error ? err.message : 'Could not delete review.');
    }
  };

  // ---------- Product Editor State ----------
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [editingProduct, setEditingProduct] = useState<Partial<Product>>(DEFAULT_NEW_PRODUCT);
  const [imageError, setImageError] = useState('');
  const [uploadingProductImage, setUploadingProductImage] = useState(false);
  const [productSaving, setProductSaving] = useState(false);
  const [productError, setProductError] = useState('');

  const handleProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct.title?.trim()) return;
    setProductError('');
    setProductSaving(true);
    try {
      await saveProduct(editingProduct);
      setProductModalOpen(false);
      setImageError('');
    } catch (err) {
      setProductError(err instanceof Error ? err.message : 'Could not save product.');
    } finally {
      setProductSaving(false);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    if (!window.confirm(`Delete "${product.title}"? This cannot be undone.`)) return;
    try {
      await deleteProduct(product.id);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Could not delete product.');
    }
  };

  // Upload product image directly to Cloudflare R2 (`al-saifee-media`)
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setImageError('');

    const current = editingProduct.images || [];
    if (current.length + files.length > 6) {
      setImageError(`Gallery holds max 6 photos (you have ${current.length}). Remove one first.`);
      e.target.value = '';
      return;
    }

    setUploadingProductImage(true);
    try {
      const uploadedUrls: string[] = [];
      for (const rawFile of Array.from(files)) {
        if (!rawFile.type.startsWith('image/')) {
          throw new Error(`"${rawFile.name}" is not an image file.`);
        }
        if (rawFile.size > 10 * 1024 * 1024) {
          throw new Error(`"${rawFile.name}" exceeds 10MB.`);
        }
        const optimized = await optimizeImageForUpload(rawFile);
        const res = await mediaAPI.upload(optimized, 'products');
        uploadedUrls.push(res.url);
      }
      setEditingProduct((prev) => ({
        ...prev,
        images: [...(prev.images || []), ...uploadedUrls].slice(0, 6),
      }));
      fetchMedia();
    } catch (err) {
      setImageError(err instanceof Error ? err.message : 'Could not upload image to R2.');
    } finally {
      setUploadingProductImage(false);
      e.target.value = '';
    }
  };

  const handleAddImageUrl = () => {
    const url = imageUrlInput.trim();
    if (!url) return;
    setImageError('');
    if (!/^https?:\/\/.+/.test(url)) {
      setImageError('Enter a full http(s) image URL.');
      return;
    }
    if (url.length > 2000) {
      setImageError('That URL exceeds 2000 characters.');
      return;
    }
    if ((editingProduct.images || []).length >= 6) {
      setImageError('Gallery holds max 6 photos. Remove one first.');
      return;
    }
    setEditingProduct((prev) => ({
      ...prev,
      images: [...(prev.images || []), url].slice(0, 6),
    }));
    setImageUrlInput('');
  };

  const handleRemoveImage = (indexToRemove: number) => {
    setEditingProduct((prev) => ({
      ...prev,
      images: (prev.images || []).filter((_, idx) => idx !== indexToRemove)
    }));
  };

  // ---------- Store Settings & Newsletter State ----------
  const [settingsDraft, setSettingsDraft] = useState<StoreSettings>(settings);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [subscribers, setSubscribers] = useState<Array<{ id: string; email: string; createdAt: string }>>([]);
  const [subscribersTotal, setSubscribersTotal] = useState(0);

  useEffect(() => {
    setSettingsDraft(settings);
  }, [settings]);

  useEffect(() => {
    if (!isAdmin || activeTab !== 'settings') return;
    newsletterAPI.list(100, 0)
      .then((res) => {
        setSubscribers(res.subscribers || []);
        setSubscribersTotal(res.total || 0);
      })
      .catch(() => {});
  }, [isAdmin, activeTab]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsSaving(true);
    setSettingsMsg(null);
    try {
      await updateSettings(settingsDraft);
      setSettingsMsg({ type: 'success', text: 'Store settings saved.' });
    } catch (err) {
      setSettingsMsg({ type: 'error', text: err instanceof Error ? err.message : 'Failed to save settings.' });
    } finally {
      setSettingsSaving(false);
    }
  };

  const totalRevenue = adminOrders.filter((o) => o.status !== 'Cancelled').reduce((sum, o) => sum + o.total, 0);
  const pendingOrdersCount = adminOrders.filter((o) => o.status === 'Processing').length;
  const pendingReviewsCount = adminReviews.filter((r) => r.status === 'Pending').length;

  return (
    <div className={styles.page}>
      <div className={styles.topBar}>
        <div>
          <h1 className={styles.title}>Atelier Control Portal</h1>
          <p className="muted" style={{ fontSize: '0.85rem' }}>
            Manage Al-Saifee Perfumes inventory, R2 media, client acquisitions & reviews
          </p>
        </div>

        <button className={styles.logoutBtn} onClick={() => { logout(); navigate('/'); }}>
          <FiLogOut /> Logout
        </button>
      </div>

      {/* Statistics Cards */}
      <div className={styles.statsGrid}>
        <div className={styles.statCard}>
          <div className={styles.statIcon}><FiDollarSign /></div>
          <div>
            <div className={styles.statValue}>₹{totalRevenue.toLocaleString('en-IN')}</div>
            <div className={styles.statLabel}>Total Sales Revenue</div>
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={styles.statIcon}><FiShoppingBag /></div>
          <div>
            <div className={styles.statValue}>{adminOrders.length}</div>
            <div className={styles.statLabel}>Orders ({pendingOrdersCount} Processing)</div>
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={styles.statIcon}><FiPackage /></div>
          <div>
            <div className={styles.statValue}>{products.length}</div>
            <div className={styles.statLabel}>Active Fragrances</div>
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={styles.statIcon}><FiImage /></div>
          <div>
            <div className={styles.statValue}>{mediaObjects.length}</div>
            <div className={styles.statLabel}>R2 Media Assets</div>
          </div>
        </div>
      </div>

      {/* Tab Controls */}
      <div className={styles.tabs}>
        <button className={`${styles.tabBtn} ${activeTab === 'orders' ? styles.activeTab : ''}`} onClick={() => setActiveTab('orders')}>
          Orders ({adminOrders.length})
        </button>
        <button className={`${styles.tabBtn} ${activeTab === 'products' ? styles.activeTab : ''}`} onClick={() => setActiveTab('products')}>
          Catalog ({products.length})
        </button>
        <button className={`${styles.tabBtn} ${activeTab === 'media' ? styles.activeTab : ''}`} onClick={() => setActiveTab('media')}>
          R2 Media ({mediaObjects.length})
        </button>
        <button className={`${styles.tabBtn} ${activeTab === 'reviews' ? styles.activeTab : ''}`} onClick={() => setActiveTab('reviews')}>
          Reviews ({pendingReviewsCount ? `${pendingReviewsCount} pending` : adminReviews.length})
        </button>
        <button className={`${styles.tabBtn} ${activeTab === 'settings' ? styles.activeTab : ''}`} onClick={() => setActiveTab('settings')}>
          Store Config
        </button>
      </div>

      {/* Orders Tab */}
      {activeTab === 'orders' && (
        <div className={styles.contentCard}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.75rem' }}>
            <h3>Acquisition Orders ({adminOrders.length})</h3>
            <button type="button" className={styles.actionBtn} onClick={fetchOrders} disabled={ordersLoading}>
              <FiRefreshCw /> Refresh
            </button>
          </div>
          {ordersLoading && <p className="muted">Loading orders…</p>}
          {ordersError && (
            <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <p className="alert alert-error" role="alert">{ordersError}</p>
              <button type="button" className="btn btn-secondary" onClick={fetchOrders}>Retry</button>
            </div>
          )}
          {!ordersLoading && !ordersError && adminOrders.length === 0 && (
            <div className="empty">
              <h3 style={{ fontSize: '1.1rem', margin: '0 0 0.5rem' }}>No orders yet</h3>
              <p>New paid orders will appear here automatically.</p>
            </div>
          )}
          {!ordersLoading && !ordersError && adminOrders.length > 0 && (
            <div className={styles.tableWrapper}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Order Ref</th>
                    <th>Customer</th>
                    <th>Items</th>
                    <th>Total</th>
                    <th>Tracking</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {adminOrders.map((order) => (
                    <tr key={order.id}>
                      <td><strong>{order.orderNumber}</strong></td>
                      <td>
                        <div>{order.customerName}</div>
                        <div className="muted" style={{ fontSize: '0.75rem' }}>{order.customerEmail}</div>
                      </td>
                      <td>{order.items.length} item(s)</td>
                      <td>₹{order.total.toLocaleString('en-IN')}</td>
                      <td>{order.trackingNumber || <span className="muted">—</span>}</td>
                      <td>
                        <select
                          value={order.status}
                          onChange={(e) => handleOrderStatus(order.id, e.target.value as Order['status'])}
                          aria-label={`Status for order ${order.orderNumber}`}
                          style={{ minWidth: '130px', minHeight: '40px' }}
                        >
                          <option value="Processing">Processing</option>
                          <option value="Shipped">Shipped</option>
                          <option value="Delivered">Delivered</option>
                          <option value="Cancelled">Cancelled</option>
                        </select>
                      </td>
                      <td>
                        <button className={styles.actionBtn} onClick={() => openOrderModal(order)}>
                          Manage Dispatch
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Products Tab */}
      {activeTab === 'products' && (
        <div className={styles.contentCard}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.75rem' }}>
            <h3>Fragrance Catalog Inventory ({products.length})</h3>
            <button
              className="btn btn-primary"
              onClick={() => {
                setEditingProduct({ ...DEFAULT_NEW_PRODUCT });
                setProductError('');
                setImageError('');
                setProductModalOpen(true);
              }}
            >
              <FiPlus /> Add Fragrance
            </button>
          </div>

          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Image</th>
                  <th>Title</th>
                  <th>Category</th>
                  <th>Price</th>
                  <th>Stock</th>
                  <th>Best Seller</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <img
                        src={p.images[0] || SAMPLE_PHOTOS[0]}
                        alt=""
                        style={{ width: '44px', height: '44px', objectFit: 'cover', borderRadius: '6px', border: '1px solid var(--line)' }}
                        referrerPolicy="no-referrer"
                      />
                    </td>
                    <td><strong>{p.title}</strong></td>
                    <td>{p.category}</td>
                    <td>
                      ₹{(p.salePrice && p.salePrice > 0 ? p.salePrice : p.price).toLocaleString('en-IN')}
                      {p.salePrice ? <span className="muted" style={{ fontSize: '0.75rem', marginLeft: '0.35rem', textDecoration: 'line-through' }}>₹{p.price.toLocaleString('en-IN')}</span> : null}
                    </td>
                    <td>{p.stock}</td>
                    <td>{p.isBestSeller ? 'Yes' : 'No'}</td>
                    <td>
                      <button
                        className={styles.actionBtn}
                        onClick={() => {
                          setEditingProduct(p);
                          setProductError('');
                          setImageError('');
                          setProductModalOpen(true);
                        }}
                      >
                        <FiEdit /> Edit
                      </button>
                      <button
                        className={styles.actionBtn}
                        style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}
                        onClick={() => handleDeleteProduct(p)}
                        aria-label={`Delete ${p.title}`}
                      >
                        <FiTrash2 />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* R2 Media Library Tab */}
      {activeTab === 'media' && (
        <div className={styles.contentCard}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.75rem' }}>
            <div>
              <h3>Cloudflare R2 Media Library (al-saifee-media)</h3>
              <p className="muted" style={{ fontSize: '0.84rem' }}>
                Images uploaded here are served from <code>/api/media/*</code> with global edge caching.
              </p>
            </div>
            <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
              <button type="button" className={styles.actionBtn} onClick={fetchMedia} disabled={mediaLoading}>
                <FiRefreshCw /> Refresh
              </button>
              <label className="btn btn-primary" style={{ cursor: mediaUploading ? 'wait' : 'pointer' }}>
                <FiUpload /> {mediaUploading ? 'Uploading to R2…' : 'Upload to R2'}
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={mediaUploading}
                  onChange={handleDirectR2Upload}
                  style={{ display: 'none' }}
                />
              </label>
            </div>
          </div>

          {mediaError && <p className="alert alert-error" role="alert" style={{ marginBottom: '1rem' }}>{mediaError}</p>}

          {mediaLoading && <p className="muted">Loading R2 bucket objects…</p>}

          {!mediaLoading && mediaObjects.length === 0 && (
            <div className="empty">
              <h4 style={{ fontSize: '1.05rem', margin: '0 0 0.4rem' }}>No media uploaded to R2 yet</h4>
              <p>Upload product or banner photos using the button above or inside the Product Editor.</p>
            </div>
          )}

          {!mediaLoading && mediaObjects.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '1rem', marginTop: '1rem' }}>
              {mediaObjects.map((obj) => (
                <div
                  key={obj.key}
                  style={{
                    border: '1px solid var(--line)',
                    borderRadius: '10px',
                    overflow: 'hidden',
                    background: 'var(--bg-secondary)',
                    display: 'flex',
                    flexDirection: 'column',
                  }}
                >
                  <div style={{ aspectRatio: '1', background: 'var(--bg-card)', overflow: 'hidden' }}>
                    <img src={obj.url} alt={obj.key} style={{ width: '100%', height: '100%', objectFit: 'cover' }} loading="lazy" />
                  </div>
                  <div style={{ padding: '0.65rem', fontSize: '0.78rem', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                    <div style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={obj.key}>
                      {obj.key}
                    </div>
                    <div className="muted">{formatBytes(obj.size)}</div>
                    <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.2rem' }}>
                      <button
                        type="button"
                        className={styles.actionBtn}
                        style={{ flex: 1, margin: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.25rem' }}
                        onClick={() => {
                          navigator.clipboard?.writeText(obj.url).catch(() => {});
                          setCopiedKey(obj.key);
                          setTimeout(() => setCopiedKey(null), 2000);
                        }}
                      >
                        {copiedKey === obj.key ? <><FiCheck /> Copied</> : <><FiCopy /> URL</>}
                      </button>
                      <button
                        type="button"
                        className={styles.actionBtn}
                        style={{ margin: 0, borderColor: 'var(--danger)', color: 'var(--danger)' }}
                        onClick={() => handleDeleteR2Object(obj.key)}
                        aria-label={`Delete ${obj.key}`}
                      >
                        <FiTrash2 />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Reviews Moderation Tab */}
      {activeTab === 'reviews' && (
        <div className={styles.contentCard}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
            <div>
              <h3>Verified Review Moderation</h3>
              <p className="muted" style={{ fontSize: '0.85rem' }}>
                Only paid, non-cancelled orders containing the product can submit. Public storefront displays Approved reviews only.
              </p>
            </div>
            <button type="button" className={styles.actionBtn} onClick={fetchAdminReviews} disabled={reviewsLoading}>
              <FiRefreshCw /> Refresh
            </button>
          </div>
          {adminReviewsError && <p className="alert alert-error" role="alert" style={{ marginTop: '1rem' }}>{adminReviewsError}</p>}
          {reviewsLoading && <p className="muted" style={{ marginTop: '1rem' }}>Loading reviews…</p>}
          {!reviewsLoading && adminReviews.length === 0 ? (
            <div className="empty" style={{ marginTop: '1rem' }}>
              <p>No reviews submitted yet.</p>
            </div>
          ) : (
            <div className={styles.tableWrapper} style={{ marginTop: '1rem' }}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Order</th>
                    <th>Rating</th>
                    <th>Comment</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {adminReviews.map((r) => (
                    <tr key={r.id}>
                      <td>
                        {r.userName}
                        {r.userEmail ? <><br /><span className="muted" style={{ fontSize: '0.78rem' }}>{r.userEmail}</span></> : null}
                      </td>
                      <td>
                        {r.orderNumber || '—'}
                        {r.verifiedPurchase ? <><br /><span style={{ color: 'var(--success)', fontSize: '0.75rem', fontWeight: 700 }}>✓ Verified</span></> : null}
                      </td>
                      <td>{r.rating} / 5</td>
                      <td style={{ maxWidth: '280px' }}>{r.comment}</td>
                      <td><strong>{r.status}</strong></td>
                      <td>
                        {r.status !== 'Approved' && (
                          <button className={styles.actionBtn} onClick={() => handleReviewStatus(r.id, 'Approved')}>Approve</button>
                        )}
                        {r.status !== 'Rejected' && (
                          <button
                            className={styles.actionBtn}
                            style={{ borderColor: 'var(--warning)', color: 'var(--warning)' }}
                            onClick={() => handleReviewStatus(r.id, 'Rejected')}
                          >
                            Reject
                          </button>
                        )}
                        <button
                          className={styles.actionBtn}
                          style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}
                          onClick={() => handleDeleteReview(r.id)}
                          aria-label="Delete review"
                        >
                          <FiTrash2 />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Settings Tab */}
      {activeTab === 'settings' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <form className={styles.contentCard} onSubmit={handleSaveSettings}>
            <h3>Global Store Settings</h3>
            <p className="muted" style={{ fontSize: '0.84rem', marginTop: '0.25rem' }}>
              Tax rate is fixed at 0% store-wide (prices are tax-inclusive).
            </p>
            {settingsMsg && (
              <p className={`alert ${settingsMsg.type === 'success' ? 'alert-success' : 'alert-error'}`} role="status" style={{ marginTop: '0.9rem' }}>
                {settingsMsg.text}
              </p>
            )}
            <div className={styles.formGrid}>
              <div>
                <label htmlFor="st-name">Store Name</label>
                <input
                  id="st-name"
                  type="text"
                  value={settingsDraft.storeName}
                  onChange={(e) => setSettingsDraft((s) => ({ ...s, storeName: e.target.value }))}
                  required
                  maxLength={100}
                />
              </div>

              <div>
                <label htmlFor="st-email">Support Email</label>
                <input
                  id="st-email"
                  type="email"
                  value={settingsDraft.supportEmail}
                  onChange={(e) => setSettingsDraft((s) => ({ ...s, supportEmail: e.target.value }))}
                  required
                  maxLength={255}
                />
              </div>

              <div>
                <label htmlFor="st-ship">Free Shipping Order Minimum (₹)</label>
                <input
                  id="st-ship"
                  type="number"
                  min={0}
                  value={settingsDraft.freeShippingThreshold}
                  onChange={(e) => setSettingsDraft((s) => ({ ...s, freeShippingThreshold: Number(e.target.value) }))}
                  required
                />
              </div>

              <div className={styles.formGridFull}>
                <label htmlFor="st-promo">Promo Banner Announcement</label>
                <input
                  id="st-promo"
                  type="text"
                  value={settingsDraft.promoMessage}
                  onChange={(e) => setSettingsDraft((s) => ({ ...s, promoMessage: e.target.value }))}
                  maxLength={500}
                  placeholder="Leave blank to hide top banner"
                />
              </div>
            </div>
            <button type="submit" className={styles.submitBtn} disabled={settingsSaving}>
              {settingsSaving ? 'Saving settings…' : 'Save Store Settings'}
            </button>
          </form>

          <div className={styles.contentCard}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
              <FiMail />
              <h3>Newsletter Subscribers ({subscribersTotal})</h3>
            </div>
            {subscribers.length === 0 ? (
              <p className="muted" style={{ fontSize: '0.88rem' }}>No newsletter signups recorded yet.</p>
            ) : (
              <div className={styles.tableWrapper}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Email</th>
                      <th>Subscribed On</th>
                    </tr>
                  </thead>
                  <tbody>
                    {subscribers.map((sub) => (
                      <tr key={sub.id}>
                        <td>{sub.email}</td>
                        <td>{new Date(sub.createdAt).toLocaleDateString('en-IN')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Product Edit Modal */}
      {productModalOpen && (
        <div className={styles.modalOverlay} onClick={() => setProductModalOpen(false)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3>{editingProduct.id ? 'Edit Fragrance Formulation' : 'New Fragrance Formulation'}</h3>
              <button type="button" onClick={() => setProductModalOpen(false)} aria-label="Close modal"><FiX /></button>
            </div>

            {productError && <p className="alert alert-error" role="alert" style={{ marginTop: '0.75rem' }}>{productError}</p>}

            <form onSubmit={handleProductSubmit} className={styles.formGrid}>
              <div className={styles.formGridFull}>
                <label htmlFor="pr-title">Title / Fragrance Name *</label>
                <input
                  id="pr-title"
                  type="text"
                  value={editingProduct.title || ''}
                  onChange={(e) => setEditingProduct({ ...editingProduct, title: e.target.value })}
                  placeholder="e.g. Royal Oud Impérial"
                  required
                  minLength={2}
                  maxLength={160}
                />
              </div>

              <div>
                <label htmlFor="pr-sub">Subtitle / Concentration</label>
                <input
                  id="pr-sub"
                  type="text"
                  value={editingProduct.subtitle || ''}
                  onChange={(e) => setEditingProduct({ ...editingProduct, subtitle: e.target.value })}
                  placeholder="e.g. Extrait de Parfum"
                />
              </div>

              <div>
                <label htmlFor="pr-cat">Category</label>
                <select
                  id="pr-cat"
                  value={editingProduct.category || 'Perfumes'}
                  onChange={(e) => setEditingProduct({ ...editingProduct, category: e.target.value as Product['category'] })}
                >
                  <option value="Perfumes">Perfumes</option>
                  <option value="Pure Attars">Pure Attars</option>
                  <option value="Artisanal Extracts">Artisanal Extracts</option>
                  <option value="Oud Specials">Oud Specials</option>
                </select>
              </div>

              <div>
                <label htmlFor="pr-fam">Fragrance Family</label>
                <select
                  id="pr-fam"
                  value={editingProduct.fragranceFamily || 'Woody'}
                  onChange={(e) => setEditingProduct({ ...editingProduct, fragranceFamily: e.target.value as Product['fragranceFamily'] })}
                >
                  <option value="Woody">Woody</option>
                  <option value="Amber">Amber</option>
                  <option value="Floral">Floral</option>
                  <option value="Oriental">Oriental</option>
                  <option value="Fresh">Fresh</option>
                  <option value="Spicy">Spicy</option>
                </select>
              </div>

              <div>
                <label htmlFor="pr-price">Regular Price (₹) *</label>
                <input
                  id="pr-price"
                  type="number"
                  min={0}
                  value={editingProduct.price ?? 0}
                  onChange={(e) => setEditingProduct({ ...editingProduct, price: Number(e.target.value) })}
                  required
                />
              </div>

              <div>
                <label htmlFor="pr-sale">Sale Price (₹, Optional)</label>
                <input
                  id="pr-sale"
                  type="number"
                  min={0}
                  value={editingProduct.salePrice ?? ''}
                  onChange={(e) => setEditingProduct({ ...editingProduct, salePrice: e.target.value ? Number(e.target.value) : undefined })}
                  placeholder="e.g. 2450"
                />
              </div>

              <div>
                <label htmlFor="pr-stock">In-Stock Inventory Count</label>
                <input
                  id="pr-stock"
                  type="number"
                  min={0}
                  value={editingProduct.stock ?? 20}
                  onChange={(e) => setEditingProduct({ ...editingProduct, stock: Number(e.target.value) })}
                />
              </div>

              <div>
                <label htmlFor="pr-long">Longevity</label>
                <input
                  id="pr-long"
                  type="text"
                  value={editingProduct.longevity || ''}
                  onChange={(e) => setEditingProduct({ ...editingProduct, longevity: e.target.value })}
                  placeholder="e.g. 14–16 Hours"
                />
              </div>

              <div>
                <label htmlFor="pr-proj">Projection</label>
                <input
                  id="pr-proj"
                  type="text"
                  value={editingProduct.projection || ''}
                  onChange={(e) => setEditingProduct({ ...editingProduct, projection: e.target.value })}
                  placeholder="e.g. Enveloping & Powerful"
                />
              </div>

              <div className={styles.formGridFull}>
                <label htmlFor="pr-desc">Fragrance Description</label>
                <textarea
                  id="pr-desc"
                  value={editingProduct.description || ''}
                  onChange={(e) => setEditingProduct({ ...editingProduct, description: e.target.value })}
                  style={{ minHeight: '75px' }}
                  placeholder="Describe the notes, origin, and olfactory profile..."
                />
              </div>

              {/* Fragrance Badges */}
              <div className={styles.formGridFull} style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap', background: 'var(--bg-secondary)', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid var(--line)' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.86rem' }}>
                  <input
                    type="checkbox"
                    style={{ width: 'auto' }}
                    checked={editingProduct.isBestSeller || false}
                    onChange={(e) => setEditingProduct({ ...editingProduct, isBestSeller: e.target.checked })}
                  />
                  Mark as Best Seller
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.86rem' }}>
                  <input
                    type="checkbox"
                    style={{ width: 'auto' }}
                    checked={editingProduct.isFeatured ?? true}
                    onChange={(e) => setEditingProduct({ ...editingProduct, isFeatured: e.target.checked })}
                  />
                  Feature on Homepage
                </label>
              </div>

              <div>
                <label>Top Notes (comma-separated)</label>
                <input
                  type="text"
                  value={(editingProduct.topNotes || []).join(', ')}
                  onChange={(e) => setEditingProduct({ ...editingProduct, topNotes: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) })}
                  placeholder="e.g. Taif Rose, Cardamom, Bergamot"
                />
              </div>

              <div>
                <label>Middle Notes (comma-separated)</label>
                <input
                  type="text"
                  value={(editingProduct.middleNotes || []).join(', ')}
                  onChange={(e) => setEditingProduct({ ...editingProduct, middleNotes: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) })}
                  placeholder="e.g. Saffron, Wild Oud, Orris"
                />
              </div>

              <div>
                <label>Base Notes (comma-separated)</label>
                <input
                  type="text"
                  value={(editingProduct.baseNotes || []).join(', ')}
                  onChange={(e) => setEditingProduct({ ...editingProduct, baseNotes: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) })}
                  placeholder="e.g. Ambergris, Sandalwood, Musk"
                />
              </div>

              <div>
                <label>Available Bottle Sizes (comma-separated)</label>
                <input
                  type="text"
                  value={(editingProduct.bottleSizes || []).join(', ')}
                  onChange={(e) => setEditingProduct({ ...editingProduct, bottleSizes: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) })}
                  placeholder="e.g. 50ml Spray, 100ml Extrait"
                />
              </div>

              {/* Product Photos & R2 Gallery Management */}
              <div className={styles.formGridFull} style={{ marginTop: '0.5rem', borderTop: '1px solid var(--line)', paddingTop: '1rem' }}>
                <label style={{ fontSize: '0.88rem', color: 'var(--text-primary)', fontWeight: 650, display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.75rem' }}>
                  <FiImage /> Product Photos & R2 Cloud Gallery ({(editingProduct.images || []).length}/6)
                </label>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem', minHeight: '85px', background: 'var(--bg-secondary)', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--line)' }}>
                  {(editingProduct.images || []).map((imgUrl, index) => (
                    <div
                      key={index}
                      style={{
                        position: 'relative',
                        width: '80px',
                        height: '80px',
                        borderRadius: '6px',
                        overflow: 'hidden',
                        border: index === 0 ? '2px solid var(--accent)' : '1px solid var(--line-strong)',
                      }}
                    >
                      <img src={imgUrl} alt={`Product ${index + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} referrerPolicy="no-referrer" />
                      {index === 0 && (
                        <span style={{ position: 'absolute', bottom: 0, left: 0, right: 0, background: 'var(--accent)', color: 'var(--accent-text)', fontSize: '0.55rem', textAlign: 'center', fontWeight: 700, padding: '1px 0' }}>
                          COVER
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRemoveImage(index)}
                        style={{
                          position: 'absolute',
                          top: '3px',
                          right: '3px',
                          background: 'var(--bg-card)',
                          color: 'var(--danger)',
                          border: '1px solid var(--danger)',
                          borderRadius: '50%',
                          width: '22px',
                          height: '22px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '0.75rem'
                        }}
                        title="Remove photo"
                      >
                        <FiX />
                      </button>
                    </div>
                  ))}
                  {(!editingProduct.images || editingProduct.images.length === 0) && (
                    <div className="muted" style={{ width: '100%', textAlign: 'center', padding: '1rem', fontSize: '0.85rem' }}>
                      No photos attached. Upload a photo to R2 or enter an image URL below.
                    </div>
                  )}
                </div>

                {imageError && <p className="alert alert-error" role="alert" style={{ marginBottom: '0.75rem' }}>{imageError}</p>}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', alignItems: 'center' }}>
                  <label
                    style={{
                      background: 'var(--accent-soft)',
                      color: 'var(--text-primary)',
                      border: '1px dashed var(--accent)',
                      borderRadius: '8px',
                      padding: '0.65rem 1rem',
                      textAlign: 'center',
                      cursor: uploadingProductImage ? 'wait' : 'pointer',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.5rem',
                    }}
                  >
                    <FiUpload /> {uploadingProductImage ? 'Uploading to R2…' : 'Upload Photo to R2'}
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={uploadingProductImage}
                      onChange={handleFileUpload}
                      style={{ display: 'none' }}
                    />
                  </label>

                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                    <input
                      type="url"
                      placeholder="Paste image URL..."
                      value={imageUrlInput}
                      onChange={(e) => setImageUrlInput(e.target.value)}
                      style={{ fontSize: '0.82rem', padding: '0.55rem', flex: 1 }}
                    />
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={handleAddImageUrl}
                      style={{ padding: '0.4rem 0.85rem', minHeight: '40px', whiteSpace: 'nowrap' }}
                    >
                      + Add URL
                    </button>
                  </div>
                </div>

                {/* Quick Pick from R2 Media Bucket */}
                {mediaObjects.length > 0 && (
                  <div style={{ marginTop: '0.85rem' }}>
                    <span className="muted" style={{ fontSize: '0.75rem' }}>Pick from R2 Media (al-saifee-media): </span>
                    <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.35rem', flexWrap: 'wrap' }}>
                      {mediaObjects.slice(0, 12).map((m) => (
                        <img
                          key={m.key}
                          src={m.url}
                          alt={m.key}
                          onClick={() => {
                            if ((editingProduct.images || []).length < 6 && !editingProduct.images?.includes(m.url)) {
                              setEditingProduct((prev) => ({
                                ...prev,
                                images: [...(prev.images || []), m.url].slice(0, 6)
                              }));
                            }
                          }}
                          style={{
                            width: '44px',
                            height: '44px',
                            borderRadius: '6px',
                            objectFit: 'cover',
                            cursor: 'pointer',
                            border: '1px solid var(--line-strong)',
                          }}
                          title={`Add ${m.key}`}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {/* Sample Stock Photos Picker */}
                <div style={{ marginTop: '0.85rem' }}>
                  <span className="muted" style={{ fontSize: '0.75rem' }}>Or add sample stock photo: </span>
                  <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.35rem', flexWrap: 'wrap' }}>
                    {SAMPLE_PHOTOS.map((sampleUrl, sIdx) => (
                      <img
                        key={sIdx}
                        src={sampleUrl}
                        alt="Sample"
                        onClick={() => {
                          if ((editingProduct.images || []).length < 6 && !editingProduct.images?.includes(sampleUrl)) {
                            setEditingProduct((prev) => ({
                              ...prev,
                              images: [...(prev.images || []), sampleUrl].slice(0, 6)
                            }));
                          }
                        }}
                        style={{
                          width: '40px',
                          height: '40px',
                          borderRadius: '6px',
                          objectFit: 'cover',
                          cursor: 'pointer',
                          border: '1px solid var(--line-strong)',
                        }}
                        title="Click to add sample photo"
                        referrerPolicy="no-referrer"
                      />
                    ))}
                  </div>
                </div>
              </div>

              <button type="submit" className={styles.submitBtn} disabled={productSaving || uploadingProductImage}>
                {productSaving ? 'Saving formulation…' : 'Save Product Formulation'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Order Dispatch & Tracking Modal */}
      {shippingModalOrder && (
        <div className={styles.modalOverlay} onClick={() => setShippingModalOrder(null)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid var(--line)', paddingBottom: '0.75rem' }}>
              <h3>Order Dispatch Details ({shippingModalOrder.orderNumber})</h3>
              <button type="button" onClick={() => setShippingModalOrder(null)} aria-label="Close modal"><FiX /></button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', fontSize: '0.88rem', marginBottom: '1.25rem' }}>
              <div>
                <span className="muted" style={{ fontSize: '0.75rem' }}>Recipient Name</span>
                <div style={{ fontWeight: 600, marginTop: '0.2rem' }}>{shippingModalOrder.customerName}</div>
              </div>

              <div>
                <span className="muted" style={{ fontSize: '0.75rem' }}>Email Address</span>
                <div style={{ fontWeight: 600, marginTop: '0.2rem' }}>{shippingModalOrder.customerEmail}</div>
              </div>

              <div>
                <span className="muted" style={{ fontSize: '0.75rem' }}>Contact Phone</span>
                <div style={{ fontWeight: 600, marginTop: '0.2rem' }}>{shippingModalOrder.shippingAddress?.phone || 'Not provided'}</div>
              </div>

              <div>
                <span className="muted" style={{ fontSize: '0.75rem' }}>Order Total</span>
                <div style={{ fontWeight: 600, marginTop: '0.2rem' }}>
                  ₹{shippingModalOrder.total.toLocaleString('en-IN')} ({shippingModalOrder.paymentMethod || 'Razorpay'})
                </div>
              </div>

              <div style={{ gridColumn: '1 / -1', background: 'var(--bg-secondary)', padding: '0.9rem 1rem', borderRadius: '8px', border: '1px solid var(--line)' }}>
                <span style={{ color: 'var(--accent)', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase' }}>Shipping Address</span>
                <div style={{ marginTop: '0.4rem', lineHeight: '1.5', color: 'var(--text-primary)' }}>
                  {shippingModalOrder.shippingAddress?.addressLine1 ? (
                    <>
                      <div>{shippingModalOrder.shippingAddress.addressLine1}</div>
                      {shippingModalOrder.shippingAddress.addressLine2 && <div>{shippingModalOrder.shippingAddress.addressLine2}</div>}
                      <div>
                        {shippingModalOrder.shippingAddress.city}, {shippingModalOrder.shippingAddress.state} - {shippingModalOrder.shippingAddress.postalCode}
                      </div>
                      <div>{shippingModalOrder.shippingAddress.country}</div>
                    </>
                  ) : (
                    <div className="muted">No detailed shipping address recorded for this order.</div>
                  )}
                </div>
              </div>
            </div>

            <form onSubmit={handleSaveOrderDetails} className={styles.formGrid} style={{ borderTop: '1px solid var(--line)', paddingTop: '1rem' }}>
              <div>
                <label htmlFor="ord-status">Fulfillment Status</label>
                <select id="ord-status" value={statusDraft} onChange={(e) => setStatusDraft(e.target.value as Order['status'])}>
                  <option value="Processing">Processing</option>
                  <option value="Shipped">Shipped</option>
                  <option value="Delivered">Delivered</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </div>
              <div>
                <label htmlFor="ord-pay">Payment Status</label>
                <select id="ord-pay" value={paymentDraft} onChange={(e) => setPaymentDraft(e.target.value as Order['paymentStatus'])}>
                  <option value="Paid">Paid</option>
                  <option value="Pending">Pending</option>
                  <option value="Failed">Failed</option>
                </select>
              </div>
              <div className={styles.formGridFull}>
                <label htmlFor="ord-track">Courier / Tracking Number</label>
                <input
                  id="ord-track"
                  type="text"
                  value={trackingDraft}
                  onChange={(e) => setTrackingDraft(e.target.value)}
                  placeholder="e.g. BLUEDART-98431209"
                  maxLength={120}
                />
              </div>
              {orderSaveMsg && (
                <p className={`alert ${orderSaveMsg.includes('Failed') ? 'alert-error' : 'alert-success'} ${styles.formGridFull}`} role="status">
                  {orderSaveMsg}
                </p>
              )}
              <button type="submit" className={`${styles.submitBtn} ${styles.formGridFull}`} style={{ marginTop: '0.25rem' }} disabled={orderSaving}>
                {orderSaving ? 'Updating order…' : 'Save Dispatch Details'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
