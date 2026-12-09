import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { FiMail, FiCheck } from 'react-icons/fi';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { newsletterAPI } from '../lib/api';
import styles from './Footer.module.css';

export const Footer: React.FC = () => {
  const [email, setEmail] = useState('');
  const [done, setDone] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { isAdmin } = useAuth();
  const { settings } = useStore();

  const subscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) return;
    setBusy(true);
    setError('');
    setDone('');
    try {
      const res = await newsletterAPI.subscribe(trimmed);
      setDone(res.message || "Thanks — you're on the list for updates.");
      setEmail('');
      setTimeout(() => setDone(''), 6000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not subscribe right now.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.brand}>
          <p className={styles.name}>{settings.storeName}</p>
          <p className={styles.desc}>Pure attars, oud specials and artisanal extracts — with clear sizes, pricing and stock.</p>
          <p className={styles.contact}>Support: <a href={`mailto:${settings.supportEmail}`}>{settings.supportEmail}</a></p>
        </div>
        <nav aria-label="Shop" className={styles.col}>
          <h2>Shop</h2>
          <Link to="/shop">All fragrances</Link>
          <Link to="/shop?category=Pure%20Attars">Pure attars</Link>
          <Link to="/shop?category=Oud%20Specials">Oud specials</Link>
          <Link to="/shop?category=Perfumes">Perfumes</Link>
        </nav>
        <nav aria-label="Help & Policies" className={styles.col}>
          <h2>Help & Policies</h2>
          <Link to="/tracking">Track order</Link>
          <Link to="/contact">Contact us</Link>
          <Link to="/policies/shipping">Shipping policy</Link>
          <Link to="/policies/refunds">Returns & refunds</Link>
          <Link to="/policies/privacy">Privacy policy</Link>
          <Link to="/policies/terms">Terms & conditions</Link>
        </nav>
        <div className={styles.col}>
          <h2>Stay in touch</h2>
          <p className={styles.small}>New arrivals and restocks. No spam.</p>
          <form className={styles.news} onSubmit={subscribe}>
            <label htmlFor="footer-email" className="sr-only">Email for updates</label>
            <input id="footer-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email address" required disabled={busy} />
            <button type="submit" aria-label="Subscribe" disabled={busy}>{done ? <FiCheck /> : <FiMail />}</button>
          </form>
          {done && <p className={styles.ok} role="status">{done}</p>}
          {error && <p style={{ color: 'var(--danger)', fontSize: '0.84rem', marginTop: '0.45rem' }} role="alert">{error}</p>}
        </div>
      </div>
      <div className={styles.bar}>
        <p>© {new Date().getFullYear()} {settings.storeName} · Free shipping over ₹{settings.freeShippingThreshold.toLocaleString('en-IN')}</p>
        <Link to="/admin" className={styles.staff}>{isAdmin ? 'Admin dashboard' : 'Staff sign in'}</Link>
      </div>
    </footer>
  );
};
