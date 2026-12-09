import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { FiMail, FiTruck, FiShield } from 'react-icons/fi';
import { useStore } from '../context/StoreContext';
import styles from './OrderTracking.module.css';

export const Contact: React.FC = () => {
  const { settings } = useStore();

  useEffect(() => {
    document.title = `Contact & Support — ${settings.storeName}`;
    return () => { document.title = 'Al-Saifee Perfumes — Modern Attars, Oud & Fine Fragrance'; };
  }, [settings.storeName]);

  return (
    <div className={styles.page}>
      <div className="container" style={{ maxWidth: '780px' }}>
        <p className="eyebrow">Concierge</p>
        <h1 className={styles.h1}>Contact Al-Saifee Perfumes</h1>
        <p className={styles.sub}>Questions about oud concentration, attar layering, or an existing order? Reach our atelier team directly.</p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
          <div className="card" style={{ padding: '1.25rem' }}>
            <p className="eyebrow" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}><FiMail /> Email Concierge</p>
            <p style={{ fontWeight: 600, marginBottom: '0.35rem' }}>
              <a href={`mailto:${settings.supportEmail}`} style={{ textDecoration: 'underline', textUnderlineOffset: '3px' }}>
                {settings.supportEmail}
              </a>
            </p>
            <p className="muted" style={{ fontSize: '0.86rem' }}>Typically replies within 1 business day (Mon–Sat, 10 AM – 7 PM IST).</p>
          </div>

          <div className="card" style={{ padding: '1.25rem' }}>
            <p className="eyebrow" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}><FiTruck /> Order Status</p>
            <p style={{ fontWeight: 600, marginBottom: '0.35rem' }}>Live Shipment Lookup</p>
            <p className="muted" style={{ fontSize: '0.86rem', marginBottom: '0.6rem' }}>Check dispatch status anytime with your order number and email.</p>
            <Link to="/tracking" style={{ fontWeight: 650, textDecoration: 'underline', textUnderlineOffset: '3px', fontSize: '0.88rem' }}>
              Track an order →
            </Link>
          </div>

          <div className="card" style={{ padding: '1.25rem' }}>
            <p className="eyebrow" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}><FiShield /> Policies</p>
            <p style={{ fontWeight: 600, marginBottom: '0.35rem' }}>Shipping & Returns</p>
            <p className="muted" style={{ fontSize: '0.86rem', marginBottom: '0.6rem' }}>
              Free shipping on orders over ₹{settings.freeShippingThreshold.toLocaleString('en-IN')}.
            </p>
            <Link to="/policies/refunds" style={{ fontWeight: 650, textDecoration: 'underline', textUnderlineOffset: '3px', fontSize: '0.88rem' }}>
              View return policy →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
