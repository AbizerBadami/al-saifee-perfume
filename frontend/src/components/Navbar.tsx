import React, { useState, useEffect } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { FiShoppingBag, FiHeart, FiSearch, FiMenu, FiX, FiMoon, FiSun, FiUser } from 'react-icons/fi';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import styles from './Navbar.module.css';

export const Navbar: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { itemCount, openCart } = useCart();
  const { wishlist, settings } = useStore();
  const { isCustomer, customer } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [isMobileMenuOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setIsMobileMenuOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    navigate(query.trim() ? `/shop?q=${encodeURIComponent(query.trim())}` : '/shop');
    setIsMobileMenuOpen(false);
  };

  const linkCls = ({ isActive }: { isActive: boolean }) => (isActive ? `${styles.navLink} ${styles.active}` : styles.navLink);

  const requireAuth = (to: string) => {
    if (!isCustomer) navigate(`/login?redirect=${encodeURIComponent(to)}`);
    else navigate(to);
  };

  return (
    <>
      {settings.promoMessage ? <div className={styles.banner} role="note">{settings.promoMessage}</div> : null}
      <header className={styles.header}>
        <div className={styles.container}>
          <Link to="/" className={styles.brand} aria-label="Al-Saifee Perfumes home">
            <span className={styles.mark} aria-hidden="true">A</span>
            <span className={styles.brandText}>
              <span className={styles.brandName}>Al-Saifee</span>
              <span className={styles.brandSub}>Perfumes · Attar & Oud</span>
            </span>
          </Link>

          <nav aria-label="Primary" className={styles.desktopNav}>
            <NavLink to="/" end className={linkCls}>Home</NavLink>
            <NavLink to="/shop" end className={linkCls}>Shop all</NavLink>
            <NavLink to="/shop?category=Pure%20Attars" className={linkCls}>Pure Attars</NavLink>
            <NavLink to="/shop?category=Oud%20Specials" className={linkCls}>Oud</NavLink>
            <NavLink to="/tracking" className={linkCls}>Track order</NavLink>
          </nav>

          <div className={styles.actions}>
            <form className={styles.search} onSubmit={submitSearch} role="search">
              <FiSearch aria-hidden="true" />
              <label htmlFor="site-search" className="sr-only">Search fragrances</label>
              <input
                id="site-search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search rose, oud, vanilla…"
                autoComplete="off"
              />
            </form>
            <button
              type="button"
              className={styles.iconBtn}
              onClick={() => requireAuth('/wishlist')}
              aria-label={isCustomer ? `Wishlist, ${wishlist.length} items` : 'Sign in to use wishlist'}
            >
              <FiHeart aria-hidden="true" />
              {isCustomer && wishlist.length > 0 && <span className={styles.badge} aria-hidden="true">{wishlist.length}</span>}
            </button>
            <button
              className={styles.iconBtn}
              onClick={() => { if (!isCustomer) navigate('/login?redirect=%2Fcheckout'); else openCart(); }}
              aria-label={isCustomer ? `Open cart, ${itemCount} items` : 'Sign in to use cart'}
            >
              <FiShoppingBag aria-hidden="true" />
              {isCustomer && itemCount > 0 && <span className={styles.badge} aria-hidden="true" aria-live="polite">{itemCount}</span>}
            </button>
            <Link to={isCustomer ? '/account' : '/login'} className={styles.iconBtn} aria-label={isCustomer ? `Account (${customer?.email})` : 'Sign in'}>
              <FiUser aria-hidden="true" />
            </Link>
            <button className={styles.iconBtn} onClick={toggleTheme} aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}>
              {isDark ? <FiSun aria-hidden="true" /> : <FiMoon aria-hidden="true" />}
            </button>
            <button
              className={styles.menuBtn}
              onClick={() => setIsMobileMenuOpen((v) => !v)}
              aria-expanded={isMobileMenuOpen}
              aria-controls="mobile-nav"
              aria-label={isMobileMenuOpen ? 'Close menu' : 'Open menu'}
            >
              {isMobileMenuOpen ? <FiX aria-hidden="true" /> : <FiMenu aria-hidden="true" />}
            </button>
          </div>
        </div>
      </header>

      {isMobileMenuOpen && (
        <div className={styles.mobileWrap}>
          <div className={styles.scrim} onClick={() => setIsMobileMenuOpen(false)} aria-hidden="true" />
          <nav id="mobile-nav" aria-label="Mobile" className={styles.mobileNav}>
            <div className={styles.mobileHeader}>
              <span className={styles.mobileTitle}>Menu</span>
              <button
                type="button"
                className={styles.mobileClose}
                onClick={() => setIsMobileMenuOpen(false)}
                aria-label="Close menu"
              >
                <FiX aria-hidden="true" />
              </button>
            </div>
            <form className={styles.mobileSearch} onSubmit={submitSearch} role="search">
              <label htmlFor="mobile-search" className="sr-only">Search fragrances</label>
              <input id="mobile-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search fragrances…" />
              <button type="submit" className="btn btn-primary">Search</button>
            </form>
            <Link to="/" className={styles.mobileLink}>Home</Link>
            <Link to="/shop" className={styles.mobileLink}>Shop all</Link>
            <Link to="/shop?category=Pure%20Attars" className={styles.mobileLink}>Pure Attars</Link>
            <Link to="/shop?category=Oud%20Specials" className={styles.mobileLink}>Oud Specials</Link>
            <Link to="/shop?category=Perfumes" className={styles.mobileLink}>Perfumes</Link>
            <Link to="/tracking" className={styles.mobileLink}>Track order</Link>
            <Link to="/contact" className={styles.mobileLink}>Contact us</Link>
            {isCustomer ? (
              <>
                <Link to="/wishlist" className={styles.mobileLink}>Wishlist</Link>
                <Link to="/account" className={styles.mobileLink}>My account</Link>
              </>
            ) : (
              <Link to="/login" className={styles.mobileLink}>Sign in / Register</Link>
            )}
          </nav>
        </div>
      )}
    </>
  );
};
