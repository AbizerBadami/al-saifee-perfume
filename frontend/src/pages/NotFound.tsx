import React from 'react';
import { Link } from 'react-router-dom';
import { FiArrowLeft } from 'react-icons/fi';

export const NotFound: React.FC = () => {
  return (
    <div className="container" style={{ padding: '5rem 1.25rem', textAlign: 'center', maxWidth: '580px' }}>
      <p className="eyebrow">404</p>
      <h1 style={{ fontSize: 'clamp(1.8rem, 4vw, 2.5rem)', marginBottom: '0.75rem' }}>Page not found</h1>
      <p className="muted" style={{ marginBottom: '1.75rem' }}>
        The page you&apos;re looking for doesn&apos;t exist or may have moved.
      </p>
      <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
        <Link to="/" className="btn btn-primary"><FiArrowLeft /> Back home</Link>
        <Link to="/shop" className="btn btn-secondary">Browse fragrances</Link>
      </div>
    </div>
  );
};
