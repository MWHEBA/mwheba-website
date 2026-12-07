'use client';

import React, { useState, type ChangeEvent } from 'react';
import Link from 'next/link';
import { UploadIcon, ArrowUpRightIcon } from '@/shared/ui/icons';
import styles from './studio.module.css';

export interface LiveProofStageProps {
  initialText?: string;
  className?: string;
}

type FinishType = 'blue' | 'charcoal' | 'silver';

export function LiveProofStage({ initialText = 'YOUR\nLOGO', className = '' }: LiveProofStageProps) {
  const [logoSrc, setLogoSrc] = useState<string | null>(null);
  const [activeFinish, setActiveFinish] = useState<FinishType>('blue');

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) return;
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'].includes(file.type)) return;

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setLogoSrc(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const finishClassMap: Record<FinishType, string> = {
    blue: styles.proofCardBlue,
    charcoal: styles.proofCardCharcoal,
    silver: styles.proofCardSilver,
  };

  return (
    <div className={`feature-grid studio-proof-grid ${className}`.trim()}>
      <div className="proof-stage studio-proof-stage reveal-on-scroll" data-aos="reveal-anim-left">
        <span className="corner">LIVE CONCEPT PREVIEW / 01</span>
        <div className={`proof-card studio-proof-card ${finishClassMap[activeFinish]}`}>
          {logoSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={logoSrc}
              alt="Uploaded logo preview"
              className={styles.proofLogo}
            />
          ) : (
            <span className={styles.proofInitialText}>{initialText}</span>
          )}
        </div>
      </div>

      <div className="proof-controls studio-proof-controls reveal-on-scroll" data-aos="fade-up-sm" data-aos-delay="200">
        <span className="section-number">04 / MAKE IT YOURS</span>
        <h2 className={`display ${styles.proofTitle}`}>
          YOUR LOGO.<br />
          <span className={styles.proofTitleAccent}>YOUR WAY.</span>
        </h2>
        <p className={styles.proofDesc}>
          Test how your mark might look on a branded surface. Upload a logo and try a finish before sending your corporate request.
        </p>

        <label className="upload studio-upload-btn">
          <UploadIcon size={18} />
          <span>Upload your logo</span>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            onChange={handleFileUpload}
            className={styles.proofFileInput}
          />
        </label>

        <div className={styles.proofFinishLabel}>
          CHOOSE A FINISH
        </div>

        <div className="swatches studio-proof-swatches">
          <button
            type="button"
            className={`swatch studio-swatch ${styles.swatchBlue}`}
            data-finish="blue"
            aria-label="Blue finish"
            aria-pressed={activeFinish === 'blue'}
            onClick={() => setActiveFinish('blue')}
          />
          <button
            type="button"
            className={`swatch studio-swatch ${styles.swatchCharcoal}`}
            data-finish="charcoal"
            aria-label="Charcoal finish"
            aria-pressed={activeFinish === 'charcoal'}
            onClick={() => setActiveFinish('charcoal')}
          />
          <button
            type="button"
            className={`swatch studio-swatch ${styles.swatchSilver}`}
            data-finish="silver"
            aria-label="Silver finish"
            aria-pressed={activeFinish === 'silver'}
            onClick={() => setActiveFinish('silver')}
          />
        </div>

        <Link href="#contact" className={`dark-btn magnetic ${styles.proofQuoteBtn}`}>
          <span>Request a Custom Quote</span>
          <ArrowUpRightIcon size={16} />
        </Link>
        <p className={styles.proofDisclaimer}>
          Concept preview only. Final production artwork requires approval.
        </p>
      </div>
    </div>
  );
}
