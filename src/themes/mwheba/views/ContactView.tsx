import Link from 'next/link';
import type { Locale } from '@/shared/lib/i18n';
import styles from './views.module.css';
import { ContactInquiryForm } from '@/modules/content/ui/ContactInquiryForm';
import {
  ShieldCheckIcon,
  PhoneIcon,
  MailIcon,
  MapPinIcon,
  ClockIcon,
  WhatsAppIcon,
  AwardIcon,
} from '@/shared/ui/icons';

export interface ContactViewProps {
  locale: Locale;
}

export function ContactView({ locale }: ContactViewProps) {
  const isArabic = locale === 'ar';

  return (
    <div className="contact-page-wrapper">
      {/* 1. Header Banner & Breadcrumbs */}
      <section className="service-detail-hero">
        <div className={`container ${styles.containerNarrow}`}>
          <nav aria-label="Breadcrumb">
            <ol className="breadcrumbs">
              <li className="breadcrumbs-item">
                <Link href={isArabic ? '/ar' : '/en'} className="breadcrumbs-link">
                  {isArabic ? 'الرئيسية' : 'Home'}
                </Link>
              </li>
              <li className="breadcrumbs-separator" aria-hidden="true">/</li>
              <li className="breadcrumbs-item">
                <span className="breadcrumbs-current" aria-current="page">
                  {isArabic ? 'تواصل معنا' : 'Contact Us'}
                </span>
              </li>
            </ol>
          </nav>

          <span className="service-detail-eyebrow">
            <ShieldCheckIcon size={14} />
            <span>
              {isArabic
                ? 'المقر الرئيسي وخدمة العملاء // الإسكندرية، مصر'
                : 'HEADQUARTERS & CLIENT ADVISORY // ALEXANDRIA, EGYPT'}
            </span>
          </span>

          <h1 className="service-detail-title">
            {isArabic ? 'هيا نتحدث عن مشروعك القادم' : 'Let’s Discuss Your Next Strategic Move'}
          </h1>

          <p className="service-detail-summary">
            {isArabic
              ? 'يسعدنا دائماً استقبال استفساراتكم وترتيب جلسات عمل استشارية لمناقشة أهداف علامتك التجارية، تطوير منصات الويب، إنتاج المحتوى السينمائي، أو توريد وتخصيص هدايا الشركات والمطبوعات بأعلى معايير الجودة.'
              : 'We welcome enterprise inquiries and are ready to host discovery sessions to review your brand objectives, web platform specifications, cinematic media, or tailored corporate merchandise.'}
          </p>
        </div>
      </section>

      {/* 2. Instant Action Quick-Connect Bar */}
      <div className={`container ${styles.marginBlockStart3_5}`}>
        <div className="quick-action-bar">
          <a href="tel:+201010944010" className="quick-action-card">
            <div className="quick-action-icon">
              <PhoneIcon size={22} />
            </div>
            <div className="quick-action-content">
              <span className="quick-action-label">{isArabic ? 'اتصال هاتفي مباشر' : 'Direct Call'}</span>
              <span className="quick-action-value">(+2) 01010944010</span>
            </div>
          </a>

          <a
            href="https://wa.me/201010944010"
            target="_blank"
            rel="noopener noreferrer"
            className="quick-action-card"
          >
            <div className={`quick-action-icon ${styles.whatsappIcon}`}>
              <WhatsAppIcon size={22} />
            </div>
            <div className="quick-action-content">
              <span className="quick-action-label">{isArabic ? 'محادثة فورية واتساب' : 'WhatsApp Chat'}</span>
              <span className="quick-action-value">{isArabic ? 'تواصل مع المستشار' : 'Chat With Advisory'}</span>
            </div>
          </a>

          <a href="mailto:info@mwheba.com" className="quick-action-card">
            <div className="quick-action-icon">
              <MailIcon size={22} />
            </div>
            <div className="quick-action-content">
              <span className="quick-action-label">{isArabic ? 'البريد المؤسسي' : 'Corporate Email'}</span>
              <span className="quick-action-value">info@mwheba.com</span>
            </div>
          </a>
        </div>
      </div>

      {/* 3. Main Grid: Info Cards + Inquiry Form */}
      <section className={`container ${styles.paddingBlockEnd6}`}>
        <div className={styles.contactGrid}>
          {/* Left Column: Authentic Channels */}
          <div>
            <div className={`section-header ${styles.marginBlockEnd2}`}>
              <span className="section-eyebrow">
                {isArabic ? 'قنوات الاتصال // المقر الرسمي' : 'OFFICIAL CHANNELS // HEADQUARTERS'}
              </span>
              <h2 className={`section-title ${styles.sectionTitleSmall}`}>
                {isArabic ? 'بيانات التواصل والمقر' : 'Corporate Coordinates'}
              </h2>
            </div>

            <div className={styles.channelStack}>
              <div className="contact-channel-card">
                <div className="contact-channel-icon">
                  <MapPinIcon size={22} />
                </div>
                <div>
                  <h3 className={styles.channelTitle}>
                    {isArabic ? 'المقر الرئيسي بالإسكندرية' : 'Alexandria Headquarters'}
                  </h3>
                  <p className={styles.channelText}>
                    {isArabic
                      ? 'ميامي، شارع إسكندر إبراهيم، الإسكندرية، جمهورية مصر العربية.'
                      : 'Miami, Iskander Ibrahim St., Alexandria, Egypt.'}
                  </p>
                </div>
              </div>

              <div className="contact-channel-card">
                <div className="contact-channel-icon">
                  <PhoneIcon size={22} />
                </div>
                <div>
                  <h3 className={styles.channelTitle}>
                    {isArabic ? 'خطوط الاتصال الرسمية' : 'Telephone Lines'}
                  </h3>
                  <div className={styles.channelLines}>
                    <a href="tel:+201010944010" className={styles.channelPhoneLink}>
                      (+2) 01010944010 (مكالمات + واتساب الأعمال)
                    </a>
                    <a href="tel:+201229609292" className={styles.channelPhoneLink}>
                      (+2) 01229609292
                    </a>
                  </div>
                </div>
              </div>

              <div className="contact-channel-card">
                <div className="contact-channel-icon">
                  <MailIcon size={22} />
                </div>
                <div>
                  <h3 className={styles.channelTitle}>
                    {isArabic ? 'المراسلات الرسمية' : 'Official Correspondence'}
                  </h3>
                  <div className={styles.channelLines}>
                    <div>
                      <span className={styles.fontWeight600}>{isArabic ? 'الاستفسارات العامة: ' : 'General Inquiries: '}</span>
                      <a href="mailto:info@mwheba.com" className={styles.channelEmailLink}>info@mwheba.com</a>
                    </div>
                    <div>
                      <span className={styles.fontWeight600}>{isArabic ? 'المبيعات والتعاقدات: ' : 'Enterprise Sales: '}</span>
                      <a href="mailto:sales@mwheba.com" className={styles.channelEmailLink}>sales@mwheba.com</a>
                    </div>
                  </div>
                </div>
              </div>

              <div className="contact-channel-card">
                <div className="contact-channel-icon">
                  <ClockIcon size={22} />
                </div>
                <div>
                  <h3 className={styles.channelTitle}>
                    {isArabic ? 'ساعات العمل الرسمية' : 'Operating Hours'}
                  </h3>
                  <p className={styles.channelText}>
                    {isArabic
                      ? 'الأحد – الخميس: 10:00 صباحاً – 6:00 مساءً (بتوقيت القاهرة).'
                      : 'Sunday – Thursday: 10:00 AM – 6:00 PM (Cairo Time).'}
                  </p>
                </div>
              </div>

              <div className="guarantee-box">
                <h3 className="guarantee-box-title">
                  <AwardIcon size={20} />
                  <span>{isArabic ? 'التزام الاستجابة المؤسسية' : 'Enterprise SLA Commitment'}</span>
                </h3>
                <p className="guarantee-box-desc">
                  {isArabic
                    ? 'نلتزم في وكالة موهبة بمراجعة كافة طلبات المشروعات والاستشارات الواردة والرد خلال 24 ساعة عمل رسمية من قبل أحد الاستشاريين المتخصصين.'
                    : 'We guarantee reviewing all corporate inquiries and issuing an initial consultation assessment within 24 business hours.'}
                </p>
              </div>
            </div>
          </div>

          {/* Right Column: Inquiry RFP Form */}
          <div>
            <div className={`section-header ${styles.marginBlockEnd2}`}>
              <span className="section-eyebrow">
                {isArabic ? 'طلب استشارة // تحديد المتطلبات' : 'SUBMIT BRIEF // REQUEST QUOTATION'}
              </span>
              <h2 className={`section-title ${styles.sectionTitleSmall}`}>
                {isArabic ? 'نموذج تسجيل استفسار مشروع' : 'Project Discovery Form'}
              </h2>
            </div>

            <div className={styles.contactFormSurface}>
              <ContactInquiryForm locale={locale} />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
