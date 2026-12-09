import React, { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import styles from './OrderTracking.module.css';

type PolicyKey = 'privacy' | 'terms' | 'refunds' | 'shipping';

interface PolicySection {
  heading: string;
  body: string;
}

export const PolicyPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { settings } = useStore();
  const key = (slug as PolicyKey) || 'privacy';

  const policies: Record<PolicyKey, { title: string; eyebrow: string; updated: string; sections: PolicySection[] }> = {
    shipping: {
      eyebrow: 'Delivery & Dispatch',
      title: 'Shipping Policy',
      updated: 'Effective 2026',
      sections: [
        {
          heading: 'Dispatch & Processing',
          body: 'Orders placed before 2:00 PM IST on business days are packed and handed over to our courier partners within 1–2 business days.',
        },
        {
          heading: 'Shipping Rates & Free Delivery',
          body: `Orders of ₹${settings.freeShippingThreshold.toLocaleString('en-IN')} or above qualify for complimentary express shipping across India. Orders below ₹${settings.freeShippingThreshold.toLocaleString('en-IN')} carry a flat ₹49 shipping fee.`,
        },
        {
          heading: 'Estimated Transit Times',
          body: 'Metro cities typically receive delivery in 2–4 business days. Rest of India deliveries take 4–7 business days. International deliveries vary by destination customs.',
        },
        {
          heading: 'Order Tracking',
          body: 'Once dispatched, your tracking number is available on the Track Order page using your order number (e.g. ASP-123456) and checkout email.',
        },
      ],
    },
    refunds: {
      eyebrow: 'Returns & Cancellations',
      title: 'Refund & Cancellation Policy',
      updated: 'Effective 2026',
      sections: [
        {
          heading: 'Hygiene & Seal Integrity',
          body: 'Because pure attars, oud oils, and artisanal extracts are personal fragrance products, opened, used, or unsealed bottles cannot be returned or exchanged.',
        },
        {
          heading: 'Damaged or Incorrect Items',
          body: `If your parcel arrives damaged, leaking, or contains the wrong item, write to ${settings.supportEmail} within 48 hours of delivery with your order number and clear unboxing photos. We will arrange a replacement or full refund promptly.`,
        },
        {
          heading: 'Order Cancellations',
          body: 'Orders may be cancelled prior to dispatch by contacting support with your order reference. Approved refunds are credited back to the original Razorpay payment method within 5–7 business days.',
        },
      ],
    },
    privacy: {
      eyebrow: 'Data Protection',
      title: 'Privacy Policy',
      updated: 'Effective 2026',
      sections: [
        {
          heading: 'Information We Collect',
          body: 'We collect only the details needed to fulfill your orders and manage your account: your name, email address, delivery address, phone number, and wishlist/order records.',
        },
        {
          heading: 'Payments & Security',
          body: 'All online payments are processed directly by Razorpay using encrypted PCI-DSS compliant infrastructure. Al-Saifee Perfumes never stores your card numbers, CVV, or banking passwords.',
        },
        {
          heading: 'No Sale of Personal Data',
          body: 'We never sell or rent customer information to third parties. Order emails and addresses are shared solely with courier partners for delivery.',
        },
        {
          heading: 'Contact for Data Requests',
          body: `For account inquiries or data deletion requests, contact ${settings.supportEmail}.`,
        },
      ],
    },
    terms: {
      eyebrow: 'Store Terms',
      title: 'Terms & Conditions',
      updated: 'Effective 2026',
      sections: [
        {
          heading: 'Pricing & Taxes',
          body: 'All listed prices in Indian Rupees (₹) are final and inclusive of applicable taxes. Shipping charges, if any, are shown transparently before payment.',
        },
        {
          heading: 'Account Responsibility',
          body: 'Customers are responsible for maintaining the confidentiality of their account credentials and ensuring shipping addresses and phone numbers are accurate.',
        },
        {
          heading: 'Product Authenticity & Availability',
          body: 'All attars, oud oils, and extraits are crafted or curated by Al-Saifee Perfumes. Natural agarwood and botanical batches may exhibit subtle seasonal variations in hue and aroma.',
        },
      ],
    },
  };

  const doc = policies[key] || policies.privacy;

  useEffect(() => {
    document.title = `${doc.title} — ${settings.storeName}`;
    return () => { document.title = 'Al-Saifee Perfumes — Modern Attars, Oud & Fine Fragrance'; };
  }, [doc.title, settings.storeName]);

  return (
    <div className={styles.page}>
      <div className="container" style={{ maxWidth: '780px' }}>
        <p className="eyebrow">{doc.eyebrow}</p>
        <h1 className={styles.h1}>{doc.title}</h1>
        <p className={styles.sub}>{settings.storeName} · {doc.updated}</p>

        <div className="card" style={{ padding: '1.75rem', display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
          {doc.sections.map((sec) => (
            <section key={sec.heading}>
              <h2 style={{ fontSize: '1.1rem', marginBottom: '0.4rem' }}>{sec.heading}</h2>
              <p style={{ color: 'var(--text-secondary)', lineHeight: 1.65 }}>{sec.body}</p>
            </section>
          ))}
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginTop: '1.5rem' }}>
          <Link to="/shop" className="btn btn-primary">Browse fragrances</Link>
          <Link to="/contact" className="btn btn-secondary">Contact support</Link>
        </div>
      </div>
    </div>
  );
};
