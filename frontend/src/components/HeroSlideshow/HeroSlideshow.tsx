// HeroSlideshow.tsx — Full-width automatic luxury carousel with bottom HUD & trust strip.

import React from 'react';
import { ChevronLeft, ChevronRight, Droplets, Truck, ShieldCheck } from 'lucide-react';
import styles from './HeroSlideshow.module.css';
import { HeroSlide } from './HeroSlide';
import { useCarousel } from './useCarousel';
import { HERO_SLIDES, TRUST_ITEMS, SLIDE_INTERVAL_MS } from './constants';

const TRUST_ICONS = [Droplets, Truck, ShieldCheck];

export const HeroSlideshow: React.FC = () => {
  const slides = HERO_SLIDES;
  const {
    current,
    isPaused,
    goTo,
    next,
    prev,
    pause,
    resume,
    onKeyDown,
    dragHandlers,
  } = useCarousel(slides.length);

  return (
    <section
      className={styles.heroRoot}
      aria-label="Featured fragrances carousel"
      aria-roledescription="carousel"
      onKeyDown={onKeyDown}
    >
      <div className={styles.viewport}>
        {/* Full-bleed screen-width slide track */}
        <div className={styles.track} {...dragHandlers} aria-live="off">
          {slides.map((slide, i) => (
            <HeroSlide
              key={slide.id}
              slide={slide}
              index={i}
              active={i === current}
              priority={i === 0}
            />
          ))}
        </div>

        {/* Bottom HUD aligned cleanly to the 1200px container */}
        <div
          className={styles.hudWrap}
          onFocus={pause}
          onBlur={resume}
        >
          <div className={styles.hud}>
            <div className={styles.counter} aria-hidden="true">
              <span className={styles.counterCurrent}>
                {String(current + 1).padStart(2, '0')}
              </span>
              <span className={styles.counterSep}>/</span>
              <span>{String(slides.length).padStart(2, '0')}</span>
            </div>

            <ol className={styles.dots} aria-label="Choose a slide">
              {slides.map((slide, i) => (
                <li key={slide.id}>
                  <button
                    type="button"
                    className={`${styles.dot}${i === current ? ' ' + styles.dotActive : ''}`}
                    onClick={() => goTo(i)}
                    aria-label={`Go to slide ${i + 1}: ${slide.heading}`}
                    aria-current={i === current ? 'true' : undefined}
                  />
                </li>
              ))}
            </ol>

            <div className={styles.arrows}>
              <button
                type="button"
                className={styles.arrowBtn}
                onClick={prev}
                aria-label="Previous slide"
              >
                <ChevronLeft size={18} strokeWidth={2} aria-hidden="true" />
              </button>
              <button
                type="button"
                className={styles.arrowBtn}
                onClick={next}
                aria-label="Next slide"
              >
                <ChevronRight size={18} strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Smooth 60fps auto-advance progress bar */}
        <div className={styles.progressTrack} aria-hidden="true">
          <div
            key={current}
            className={`${styles.progressBar}${isPaused ? ' ' + styles.progressPaused : ''}`}
            style={{ animationDuration: `${SLIDE_INTERVAL_MS}ms` }}
          />
        </div>
      </div>

      {/* Trust / Proof Strip */}
      <div className={styles.trustWrapper}>
        <dl className={styles.trustStrip}>
          {TRUST_ITEMS.map((item, idx) => {
            const Icon = TRUST_ICONS[idx % TRUST_ICONS.length];
            return (
              <div key={item.term} className={styles.trustItem}>
                <span className={styles.trustIcon} aria-hidden="true">
                  <Icon size={17} strokeWidth={1.8} />
                </span>
                <div>
                  <dt className={styles.trustTerm}>{item.term}</dt>
                  <dd className={styles.trustDetail}>{item.detail}</dd>
                </div>
              </div>
            );
          })}
        </dl>
      </div>
    </section>
  );
};
