import React from 'react';
import Link from 'next/link';
import styles from './blocks.module.css';

export interface BlockRendererProps {
  blocks?: any[];
  locale?: string;
}

export function BlockRenderer({ blocks, locale = 'ar' }: BlockRendererProps) {
  if (!blocks || !Array.isArray(blocks) || blocks.length === 0) {
    return null;
  }

  const isArabic = locale === 'ar';

  return (
    <div className="cms-page-layout">
      {blocks.map((block, index) => {
        const key = block.id || `${block.blockType}-${index}`;

        switch (block.blockType) {
          case 'hero':
            return <HeroBlockComponent key={key} block={block} isArabic={isArabic} />;
          case 'servicesGrid':
            return <ServicesGridComponent key={key} block={block} isArabic={isArabic} />;
          case 'portfolioShowcase':
            return <PortfolioShowcaseComponent key={key} block={block} isArabic={isArabic} />;
          case 'clientsLogo':
            return <ClientsLogoComponent key={key} block={block} isArabic={isArabic} />;
          case 'stats':
            return <StatsComponent key={key} block={block} isArabic={isArabic} />;
          case 'faq':
            return <FAQComponent key={key} block={block} isArabic={isArabic} />;
          case 'cta':
            return <CTAComponent key={key} block={block} isArabic={isArabic} />;
          case 'formBlock':
            return <FormBlockComponent key={key} block={block} isArabic={isArabic} />;
          default:
            return null;
        }
      })}
    </div>
  );
}

function HeroBlockComponent({ block }: { block: any; isArabic: boolean }) {
  const isDark = block.theme === 'dark';
  const isMuted = block.theme === 'muted';
  const themeClass = isDark ? styles.sectionDark : isMuted ? styles.sectionSecondary : styles.sectionPrimary;

  return (
    <section
      data-block-type="hero"
      className={`${styles.section} ${styles.heroSection} ${themeClass}`}
    >
      <div className={`container ${styles.containerHero}`}>
        {block.badge && (
          <span className={`${styles.heroBadge}${isDark ? ` ${styles.heroBadgeDark}` : ''}`}>
            {block.badge}
          </span>
        )}

        <h1 className={`${styles.heroTitle}${isDark ? ` ${styles.heroTitleDark}` : ''}`}>
          {block.headline}
        </h1>

        {block.subtitle && (
          <p className={`${styles.heroSubtitle}${isDark ? ` ${styles.heroSubtitleDark}` : ''}`}>
            {block.subtitle}
          </p>
        )}

        {(block.primaryCta?.label || block.secondaryCta?.label) && (
          <div className={styles.ctaRow}>
            {block.primaryCta?.label && (
              <Link
                href={block.primaryCta.url || '#'}
                className={`btn-primary btn-lg ${styles.ctaPrimary}${isDark ? ` ${styles.ctaPrimaryDark}` : ''}`}
              >
                {block.primaryCta.label}
              </Link>
            )}

            {block.secondaryCta?.label && (
              <Link
                href={block.secondaryCta.url || '#'}
                className={`btn-secondary btn-lg ${styles.ctaSecondary}${isDark ? ` ${styles.ctaSecondaryDark}` : ''}`}
              >
                {block.secondaryCta.label}
              </Link>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

function ServicesGridComponent({ block }: { block: any; isArabic: boolean }) {
  return (
    <section
      data-block-type="servicesGrid"
      className={`${styles.section} ${styles.sectionSecondary}`}
    >
      <div className="container">
        <header className={styles.headerCentered}>
          {block.eyebrow && <span className={styles.eyebrow}>{block.eyebrow}</span>}
          <h2 className={styles.sectionTitle}>{block.title}</h2>
          {block.subtitle && <p className={styles.sectionSubtitle}>{block.subtitle}</p>}
        </header>

        {block.services && Array.isArray(block.services) && (
          <div className={styles.gridServices}>
            {block.services.map((service: any, idx: number) => (
              <div key={idx} className={styles.serviceCard}>
                <div>
                  <div className={styles.serviceNum}>0{idx + 1}</div>
                  <h3 className={styles.serviceTitle}>{service.title}</h3>
                  <p className={styles.serviceDesc}>{service.description}</p>
                </div>
                {service.linkUrl && (
                  <div className={styles.serviceLinkWrap}>
                    <Link href={service.linkUrl} className={styles.serviceLink}>
                      {service.linkText || 'المزيد ←'}
                    </Link>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function PortfolioShowcaseComponent({ block }: { block: any; isArabic: boolean }) {
  return (
    <section
      data-block-type="portfolioShowcase"
      className={`${styles.section} ${styles.sectionPrimary}`}
    >
      <div className="container">
        <header className={styles.headerLeft}>
          {block.eyebrow && <span className={styles.eyebrow}>{block.eyebrow}</span>}
          <h2 className={`${styles.sectionTitle} ${styles.sectionTitleTight}`}>{block.title}</h2>
          {block.description && <p className={styles.sectionSubtitle}>{block.description}</p>}
        </header>

        {block.projects && Array.isArray(block.projects) && (
          <div className={styles.gridProjects}>
            {block.projects.map((proj: any, idx: number) => (
              <div key={idx} className={styles.projectCard}>
                <div className={styles.projectMedia}>
                  {proj.image?.url ? (
                    <img src={proj.image.url} alt={proj.title} className={styles.projectImg} />
                  ) : (
                    <span>🖼️ {proj.clientName}</span>
                  )}
                </div>
                <div className={styles.projectBody}>
                  {proj.category && <span className={styles.projectCategory}>{proj.category}</span>}
                  <h3 className={styles.projectTitle}>{proj.title}</h3>
                  {proj.summary && <p className={styles.projectSummary}>{proj.summary}</p>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function ClientsLogoComponent({ block }: { block: any; isArabic: boolean }) {
  return (
    <section
      data-block-type="clientsLogo"
      className={`${styles.section} ${styles.sectionCompact} ${styles.sectionSecondary}`}
    >
      <div className={`container ${styles.textCenter}`}>
        {block.eyebrow && <span className={styles.eyebrow}>{block.eyebrow}</span>}
        {block.title && <h2 className={styles.sectionTitleLogos}>{block.title}</h2>}

        {block.logos && Array.isArray(block.logos) && (
          <div className={styles.logosRow}>
            {block.logos.map((logo: any, idx: number) => (
              <div key={idx} className={styles.logoPill}>
                {logo.clientName}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function StatsComponent({ block }: { block: any; isArabic: boolean }) {
  return (
    <section
      data-block-type="stats"
      className={`${styles.section} ${styles.sectionStats} ${styles.sectionPrimary}`}
    >
      <div className="container">
        {block.title && <h2 className={styles.sectionTitleStats}>{block.title}</h2>}

        {block.stats && Array.isArray(block.stats) && (
          <div className={styles.statsGrid}>
            {block.stats.map((st: any, idx: number) => (
              <div key={idx} className={styles.statItem}>
                <div className={styles.statValue}>{st.value}</div>
                <div className={styles.statLabel}>{st.label}</div>
                {st.description && <div className={styles.statDesc}>{st.description}</div>}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function FAQComponent({ block }: { block: any; isArabic: boolean }) {
  return (
    <section
      data-block-type="faq"
      className={`${styles.section} ${styles.sectionSecondary}`}
    >
      <div className={`container ${styles.containerNarrow}`}>
        <header className={styles.headerCenteredCompact}>
          {block.eyebrow && <span className={styles.eyebrow}>{block.eyebrow}</span>}
          <h2 className={`${styles.sectionTitle} ${styles.sectionTitleSm}`}>{block.title}</h2>
          {block.description && <p className={styles.sectionSubtitleSm}>{block.description}</p>}
        </header>

        {block.items && Array.isArray(block.items) && (
          <div className={styles.faqList}>
            {block.items.map((item: any, idx: number) => (
              <details key={idx} className={styles.faqItem}>
                <summary className={styles.faqQuestion}>{item.question}</summary>
                <p className={styles.faqAnswer}>{item.answer}</p>
              </details>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function CTAComponent({ block }: { block: any; isArabic: boolean }) {
  const isDark = block.theme === 'dark';

  return (
    <section
      data-block-type="cta"
      className={`${styles.section} ${styles.ctaSection} ${isDark ? styles.sectionDark : styles.sectionSurface}`}
    >
      <div className={`container ${styles.containerNarrow}`}>
        {block.eyebrow && (
          <span className={`${styles.eyebrow} ${isDark ? styles.eyebrowInverted : styles.eyebrowLight}`}>
            {block.eyebrow}
          </span>
        )}
        <h2 className={`${styles.ctaTitle}${isDark ? ` ${styles.ctaTitleDark}` : ''}`}>
          {block.title}
        </h2>
        {block.description && (
          <p className={`${styles.ctaDesc}${isDark ? ` ${styles.ctaDescDark}` : ''}`}>
            {block.description}
          </p>
        )}

        {(block.primaryCta?.label || block.secondaryCta?.label) && (
          <div className={styles.ctaRow}>
            {block.primaryCta?.label && (
              <Link
                href={block.primaryCta.url || '#'}
                className={`btn-primary btn-lg ${styles.ctaPrimary}${isDark ? ` ${styles.ctaPrimaryDark}` : ''}`}
              >
                {block.primaryCta.label}
              </Link>
            )}
            {block.secondaryCta?.label && (
              <Link
                href={block.secondaryCta.url || '#'}
                className={`btn-secondary btn-lg ${styles.ctaSecondary}${isDark ? ` ${styles.ctaSecondaryDark}` : ''}`}
              >
                {block.secondaryCta.label}
              </Link>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

function FormBlockComponent({ block, isArabic }: { block: any; isArabic: boolean }) {
  return (
    <section
      data-block-type="formBlock"
      className={`${styles.section} ${styles.sectionSecondary}`}
    >
      <div className={`container ${styles.containerForm}`}>
        <header className={styles.headerCenteredForm}>
          {block.eyebrow && <span className={styles.eyebrow}>{block.eyebrow}</span>}
          <h2 className={`${styles.sectionTitle} ${styles.sectionTitleSm}`}>{block.title}</h2>
          {block.description && <p className={styles.sectionSubtitleSm}>{block.description}</p>}
        </header>

        <div className={styles.formCard}>
          <div className={styles.formStack}>
            <div>
              <label className={styles.formLabel}>
                {isArabic ? 'الاسم بالكامل / اسم المؤسسة *' : 'Full Name / Entity Name *'}
              </label>
              <input
                type="text"
                disabled
                placeholder={isArabic ? 'استمارة CMS-01 تجريبية' : 'CMS-01 Demo Form'}
                className={styles.formInput}
              />
            </div>
            <div>
              <label className={styles.formLabel}>
                {isArabic ? 'البريد الإلكتروني المؤسسي *' : 'Corporate Email Address *'}
              </label>
              <input
                type="email"
                disabled
                placeholder="name@company.com"
                className={styles.formInput}
              />
            </div>
            <div>
              <label className={styles.formLabel}>
                {isArabic ? 'تفاصيل الطلب أو الاستفسار *' : 'Inquiry / Project Details *'}
              </label>
              <textarea
                disabled
                rows={3}
                placeholder={isArabic ? 'سيتم ربط معالجة الإرسال والتحقق في CMS-05' : 'Submission workflow handled in CMS-05'}
                className={styles.formInput}
              />
            </div>
            <button
              type="button"
              disabled
              className={`btn-primary ${styles.formSubmitBtn}`}
            >
              {block.submitButtonLabel || (isArabic ? 'إرسال الطلب (CMS-05 Workflow) ←' : 'Submit Inquiry (CMS-05) →')}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
