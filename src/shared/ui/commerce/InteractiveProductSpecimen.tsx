'use client';

import React, { useState } from 'react';
import { Card, CardHeader, CardTitle, CardBody, CardFooter, Badge, Button, QuantityStepper } from '@/shared/ui/primitives';
import { CheckIcon } from '@/shared/ui/icons';
import styles from './commerce.module.css';

interface InteractiveProductSpecimenProps {
  locale: string;
}

export function InteractiveProductSpecimen({ locale }: InteractiveProductSpecimenProps) {
  const isArabic = locale === 'ar';
  const [quantity, setQuantity] = useState(10);
  const [isAdding, setIsAdding] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [customization, setCustomization] = useState<'laser' | 'screen' | 'uv'>('laser');

  // Tiered Pricing Architecture
  let unitPrice = 250;
  let discountLabel = '';
  if (quantity >= 100) {
    unitPrice = 210;
    discountLabel = isArabic ? 'خصم شريحة كبرى 16%' : '16% Enterprise Tier';
  } else if (quantity >= 50) {
    unitPrice = 230;
    discountLabel = isArabic ? 'خصم شركات 8%' : '8% Corporate Tier';
  }

  const subtotal = quantity * unitPrice;
  const isMoqMet = quantity >= 10;

  const handleAddToCart = () => {
    setIsAdding(true);
    setTimeout(() => {
      setIsAdding(false);
      setToastMessage(
        isArabic
          ? `تمت إضافة ${quantity} قطعة إلى مسودة أمر التوريد (الإجمالي: ${subtotal.toLocaleString('en-US')} ج.م)`
          : `Added ${quantity} units to order draft (Total: ${subtotal.toLocaleString('en-US')} EGP)`
      );
      setTimeout(() => setToastMessage(null), 4500);
    }, 450);
  };

  return (
    <div className={styles.specimenRoot}>
      <Card className="product-specimen-card">
        <CardHeader>
          <div className={styles.specimenTop}>
            <Badge variant={isMoqMet ? 'warning' : 'error'}>
              {isMoqMet
                ? (isArabic ? 'حد أدنى: 10 قطع' : 'MOQ: 10 Units')
                : (isArabic ? 'أقل من الحد الأدنى!' : 'Below MOQ!')}
            </Badge>
            <span className={styles.specimenSku}>
              SKU: TM-500-BLK
            </span>
          </div>

          <CardTitle className={styles.specimenTitle}>
            {isArabic ? 'كوب حراري فاخر (500 مل)' : 'Executive Thermal Mug (500ml)'}
          </CardTitle>
        </CardHeader>

        <CardBody>
          <p className={styles.specimenDesc}>
            {isArabic
              ? 'ستانلس ستيل مزدوج الجدار 304، عزل حراري للمشروبات الساخنة حتى 12 ساعة، متاح للطباعة بالليزر أو السلك سكرين بدقة متناهية.'
              : 'Double-wall 304 food-grade stainless steel with 12-hour thermal stability. High-precision laser etching and screen printing supported.'}
          </p>

          {/* Customization Options */}
          <div className={styles.brandingWrap}>
            <span className={styles.brandingLabel}>
              {isArabic ? 'طريقة تخصيص الشعار والطباعة' : 'Branding Method'}
            </span>
            <div className={styles.brandingList}>
              {[
                { id: 'laser', labelAr: 'حفر ليزر دقيق', labelEn: 'Laser Engraving' },
                { id: 'screen', labelAr: 'سلك سكرين', labelEn: 'Silk Screen' },
                { id: 'uv', labelAr: 'طباعة UV ملونة', labelEn: 'Full-Color UV' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setCustomization(opt.id as any)}
                  className={`btn-sm ${customization === opt.id ? 'btn-primary' : 'btn-outline'} ${styles.brandingBtn}`}
                >
                  {isArabic ? opt.labelAr : opt.labelEn}
                </button>
              ))}
            </div>
          </div>

          {/* Pricing & Real-time Calculator */}
          <div className={styles.pricingBox}>
            <div className={styles.pricingRow}>
              <div>
                <span className={styles.unitPrice}>
                  {unitPrice} {isArabic ? 'ج.م' : 'EGP'}
                </span>
                <span className={styles.unitSuffix}>
                  {isArabic ? '/ للقطعة' : '/ unit'}
                </span>
              </div>
              {discountLabel && (
                <Badge variant="success">
                  {discountLabel}
                </Badge>
              )}
            </div>

            <div className={styles.subtotalRow}>
              <span>{isArabic ? 'إجمالي الدفعة التقديري:' : 'Estimated Batch Total:'}</span>
              <span className={styles.subtotalValue}>
                {subtotal.toLocaleString('en-US')} {isArabic ? 'ج.م' : 'EGP'}
              </span>
            </div>
          </div>
        </CardBody>

        <CardFooter className={styles.specimenFooter}>
          <QuantityStepper
            defaultValue={quantity}
            min={1}
            max={500}
            onChange={(val) => setQuantity(val)}
          />
          <Button
            variant="primary"
            size="sm"
            onClick={handleAddToCart}
            disabled={!isMoqMet || isAdding}
            loading={isAdding}
            loadingText={isArabic ? 'جاري الإضافة...' : 'Adding...'}
          >
            {isArabic ? 'إضافة إلى الطلب' : 'Add to Order'}
          </Button>
        </CardFooter>
      </Card>

      {/* Sleek B2B Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className={styles.toast}
        >
          <span className={styles.toastIcon}>
            <CheckIcon size={12} />
          </span>
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className={styles.toastDismiss}
            aria-label={isArabic ? 'إغلاق الإشعار' : 'Dismiss notice'}
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
