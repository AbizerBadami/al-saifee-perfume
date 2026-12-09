// HeroSlideshow.tsx — Editorial luxury carousel with accessible controls & trust bar.

import React, { useEffect, useRef, useState } from 'react';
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
    goTo,
    next,
    prev,
    pause,
    resume,
    reducedMotion,
    onKeyDown,
    dragHandlers,
  } = useCarousel(slides.length);

  const [progress, setProgress] = useState(0);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number | null>(null);
  const pausedAtRef = useRef<number>(0);
  const isPausedRef = useRef(false);

  useEffect(() => {
    if (reducedMotion) {
      setProgress(0);
      return;
    }

    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    startRef.current = null;
    pausedAtRef.current = 0;
    isPausedRef.current = false;
    setProgress(0);

    const tick = (ts: number) => {
      if (isPausedRef.current) {
        rafRef.current = requestAnimationFrame(tick);
        return;
      }
      if (startRef.current === null) {
        startRef.current = ts - pausedAtRef.current;
      }
      const elapsed = ts - startRef.current;
      const pct = Math.min((elapsed / SLIDE_INTERVAL_MS) * 100, 100);
      setProgress(pct);
      if (pct < 100) {
        rafRef.current = requestAnimationFrame(tick);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [current, reducedMotion]);

  const handlePause = () => {
    isPausedRef.current = true;
    pausedAtRef.current =
      startRef.current !== null ? (progress / 100) * SLIDE_INTERVAL_MS : 0;
    pause();
  };

  const handleResume = () => {
    isPausedRef.current = false;
    startRef.current = null;
    resume();
  };

  return (
    <section
      className={styles.heroRoot}
      aria-label="Featured fragrances carousel"
      aria-roledescription="carousel"
      onKeyDown={onKeyDown}
    >
      <div
        className={styles.stageWrap}
        onMouseEnter={handlePause}
        onMouseLeave={handleResume}
        onFocus={handlePause}
        onBlur={handleResume}
      >
        <div className={styles.container}>
          <div className={styles.stage} {...dragHandlers} aria-live="off">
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

          {/* Clean bottom control bar: counter + dots/pills + arrows */}
          <div className={styles.controls}>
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

        {/* Thin subtle progress indicator along bottom edge */}
        {!reducedMotion && (
          <div className={styles.progressTrack} aria-hidden="true">
            <div className={styles.progressBar} style={{ width: `${progress}%` }} />
          </div>
        )}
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
