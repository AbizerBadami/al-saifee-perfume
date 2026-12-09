// HeroSlide.tsx — Full-bleed background slide with contained 1200px editorial overlay.

import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import styles from './HeroSlide.module.css';
import { HeroSlideData } from './types';

interface Props {
  slide: HeroSlideData;
  index: number;
  active: boolean;
  priority: boolean;
}

export const HeroSlide: React.FC<Props> = ({ slide, index, active, priority }) => {
  const HeadingTag = index === 0 ? 'h1' : 'h2';

  return (
    <div
      className={`${styles.slide}${active ? ' ' + styles.active : ''}`}
      role="group"
      aria-roledescription="slide"
      aria-label={`${index + 1}: ${slide.heading}`}
      aria-hidden={!active}
    >
      {/* Full-bleed screen-width image layer */}
      <div className={styles.bg}>
        <img
          src={slide.image}
          alt={slide.imageAlt}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'low'}
          referrerPolicy="no-referrer"
          decoding="async"
        />
        <div className={styles.scrim} aria-hidden="true" />
      </div>

      {/* Properly aligned 1200px editorial container */}
      <div className={styles.container}>
        <div className={styles.copy}>
          <p className={styles.eyebrow}>
            <span className={styles.eyebrowLine} aria-hidden="true" />
            {slide.eyebrow}
          </p>

          <HeadingTag className={styles.heading}>{slide.heading}</HeadingTag>

          <p className={styles.sub}>{slide.subheading}</p>

          <div className={styles.ctaRow}>
            <Link
              to={slide.ctaTo}
              className={styles.ctaPrimary}
              tabIndex={active ? 0 : -1}
            >
              <span>{slide.ctaLabel}</span>
              <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
            </Link>
            {slide.ctaSecondaryLabel && slide.ctaSecondaryTo && (
              <Link
                to={slide.ctaSecondaryTo}
                className={styles.ctaSecondary}
                tabIndex={active ? 0 : -1}
              >
                {slide.ctaSecondaryLabel}
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
