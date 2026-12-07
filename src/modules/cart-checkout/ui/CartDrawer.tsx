'use client';

import React, { useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useCart } from '../context/CartContext';
import { Badge } from '@/shared/ui/primitives';
import { stockNotice } from '../logic/stockNotice';
import styles from './cartCheckout.module.css';

interface CartDrawerProps {
  locale: string;
}

const availabilityMessagesAr: Record<string, string> = {
  PRODUCT_UNAVAILABLE: 'هذا المنتج غير متاح حالياً.',
  VARIANT_UNAVAILABLE: 'هذا الخيار غير متاح حالياً.',
  VARIANT_MISMATCH: 'هذا الخيار لم يعد متاحاً لهذا المنتج.',
  VARIANT_REQUIRED: 'اختر أحد الخيارات المتاحة لهذا المنتج.',
  PRICE_UNAVAILABLE: 'سعر هذا الصنف غير متاح حالياً.',
  CUSTOMIZATION_UNAVAILABLE: 'هذا المنتج لا يقبل إرفاق ملفات الطباعة.',
  INVALID_QUANTITY: 'أدخل كمية صحيحة بالوحدات.',
};

export function CartDrawer({ locale }: CartDrawerProps) {
  const isArabic = locale === 'ar';
  const {
    items,
    calculation,
    isLoading,
    error,
    isCartOpen,
    closeCart,
    refreshCart,
    updateQuantity,
    removeItem,
  } = useCart();

  // Close drawer on Escape key
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isCartOpen) {
        closeCart();
      }
    },
    [isCartOpen, closeCart]
  );

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  // Lock body scroll when drawer is open
  useEffect(() => {
    if (isCartOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isCartOpen]);

  if (!isCartOpen) return null;

  const storefront = isArabic ? '/ar' : '/en';
  const checkoutHref = `${storefront}/checkout`;
  const currency = new Intl.NumberFormat(isArabic ? 'ar-EG-u-nu-latn' : 'en-EG', {
    style: 'currency',
    currency: 'EGP',
  });
  const shortages = Object.values(calculation.productStatuses).filter((status) => !status.isSatisfied);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isArabic ? 'سلة الطلبات المؤسسية' : 'Corporate Cart'}
      className={`${styles.drawerOverlay}${isArabic ? ` ${styles.drawerOverlayRtl}` : ''}`}
    >
      {/* Backdrop */}
      <div
        onClick={closeCart}
        className={styles.drawerBackdrop}
        aria-hidden="true"
      />

      {/* Drawer Panel */}
      <aside className={`${styles.drawerPanel}${isArabic ? ` ${styles.drawerPanelRtl}` : ''}`}>
        {/* Drawer Header */}
        <header className={styles.drawerHeader}>
          <div className={styles.drawerTitleWrap}>
            <h2 className={styles.drawerTitle}>
              {isArabic ? 'سلة الطلبات المؤسسية' : 'Corporate Cart'}
            </h2>
            <Badge variant="neutral">{items.length} {isArabic ? 'أصناف' : 'items'}</Badge>
          </div>

          <button
            type="button"
            onClick={closeCart}
            aria-label={isArabic ? 'إغلاق السلة' : 'Close cart'}
            className={styles.drawerCloseBtn}
          >
            {isArabic ? 'إغلاق ✕' : '✕ Close'}
          </button>
        </header>

        {shortages.length > 0 && (
          <div className={styles.shortagesWrap}>
            {shortages.map((status) => (
                <div
                  key={status.productId}
                  className={styles.shortageCard}
                >
                  <div className={styles.shortageTop}>
                    <span className={styles.shortageTitle}>
                      {status.productTitle}
                    </span>
                    <span className={styles.shortageQty}>
                      {status.totalQuantity} / {status.minOrderQuantity} {isArabic ? 'قطعة' : 'units'}
                    </span>
                  </div>

                  <div className={styles.shortageHint}>
                    ⚠️ {isArabic
                      ? `متبقي ${status.remainingNeeded} قطع لتفعيل إمكانية إتمام الطلب`
                      : `${status.remainingNeeded} more units required to enable checkout`}
                  </div>
                </div>
              ))}
          </div>
        )}

        {/* Line Items List */}
        <div className={styles.drawerBody}>
          {isLoading && (
            <p role="status">
              {isArabic
                ? (items.length ? 'جارٍ تحديث السلة…' : 'جارٍ تحميل السلة…')
                : (items.length ? 'Updating your cart…' : 'Loading your cart…')}
            </p>
          )}
          {error && (
            <div className={styles.errorBox}>
              <p role="alert" className={styles.errorText}>
                {isArabic
                  ? 'تعذّر تحديث السلة. أعد تحميلها للتحقق من آخر التغييرات.'
                  : 'Could not update your cart. Reload it to check the latest changes.'}
              </p>
              <button type="button" className="btn-secondary" onClick={() => void refreshCart()} disabled={isLoading}>
                {isArabic ? 'إعادة تحميل السلة' : 'Reload cart'}
              </button>
            </div>
          )}
          {items.length === 0 && !isLoading && !error && (
            <div className={styles.emptyWrap}>
              <p className={styles.emptyText}>
                {isArabic ? 'سلة الطلبات فارغة حالياً' : 'Your cart is currently empty'}
              </p>
              <Link href={`${storefront}/store`} onClick={closeCart} className={`btn-secondary ${styles.emptyBrowseBtn}`}>
                {isArabic ? 'تصفّح المتجر' : 'Browse the store'}
              </Link>
            </div>
          )}
          {items.length > 0 && (
            <ul className={styles.lineList}>
              {items.map((line) => {
                const variantName = line.variantTitle;
                const hasPrinting = Boolean(line.artworkAssetId || line.printingNotes);
                const printingFeeTotal = line.lineCustomizationFee;
                const lineTotal = line.lineTotal;
                const productHref = `${storefront}/store/${encodeURIComponent(line.productSlug)}`;
                const unavailable = Boolean(line.availabilityError);

                return (
                  <li
                    key={line.id}
                    className={styles.lineCard}
                  >
                    <div className={styles.lineTop}>
                      <div>
                        <h4 className={styles.lineTitle}>
                          {line.productSlug
                            ? <Link href={productHref} onClick={closeCart}>{line.productTitle}</Link>
                            : line.productTitle}
                        </h4>
                        {variantName && (
                          <div className={styles.lineMeta}>
                            {isArabic ? 'الخيار:' : 'Variant:'} {variantName}
                          </div>
                        )}
                        {line.sku && (
                          <div className={styles.lineMeta}>
                            {isArabic ? 'رمز المنتج' : 'SKU'} <bdi>{line.sku}</bdi>
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => void removeItem(line.id).catch(() => undefined)}
                        disabled={isLoading}
                        aria-label={isArabic ? 'حذف العنصر' : 'Remove item'}
                        className={styles.lineRemoveBtn}
                      >
                        {isArabic ? 'حذف' : 'Remove'}
                      </button>
                    </div>

                    {unavailable && (
                      <div className={styles.lineWarn}>
                        <p>
                          {isArabic
                            ? availabilityMessagesAr[line.availabilityError?.split(':')[0] ?? ''] ?? 'هذا الصنف غير متاح حالياً.'
                            : line.availabilityError?.replace(/^[A-Z_]+: /, '')}
                          {' '}
                          {isArabic ? 'احذف الصنف للمتابعة.' : 'Remove this item to continue.'}
                        </p>
                        {line.productSlug && (
                          <Link href={productHref} onClick={closeCart}>
                            {isArabic ? 'عرض خيارات المنتج' : 'View product options'}
                          </Link>
                        )}
                      </div>
                    )}

                    {line.stockIssue && (
                      <p className={styles.lineWarn}>
                        {stockNotice(line.stockIssue, isArabic ? 'ar' : 'en')}
                      </p>
                    )}

                    {/* Attached Customization Indicator */}
                    {hasPrinting && (
                      <div className={styles.artworkBox}>
                        <div className={styles.artworkTitle}>
                          🎨 {isArabic ? 'شعار وهوية الشركة مرفقة' : 'Corporate Artwork Attached'}
                        </div>
                        {line.printingNotes && (
                          <div className={styles.artworkNotes}>
                            {line.printingNotes}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Pricing & Stepper Row */}
                    <div className={styles.lineBottom}>
                      {/* Quantity Stepper */}
                      <div className={styles.qtyControls}>
                        <button
                          type="button"
                          onClick={() => void updateQuantity(line.id, -1).catch(() => undefined)}
                          disabled={isLoading || unavailable}
                          aria-label={isArabic ? 'تقليل الكمية' : 'Decrease quantity'}
                          className={styles.qtyBtn}
                        >
                          -
                        </button>
                        <span className={styles.qtyValue}>
                          {line.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => void updateQuantity(line.id, 1).catch(() => undefined)}
                          disabled={isLoading || unavailable}
                          aria-label={isArabic ? 'زيادة الكمية' : 'Increase quantity'}
                          className={styles.qtyBtn}
                        >
                          +
                        </button>
                      </div>

                      {/* Item Total */}
                      {!unavailable && <div className={styles.linePriceCol}>
                        <div className={styles.lineTotal}>
                          {currency.format(lineTotal)}
                        </div>
                        <div className={styles.lineSubNote}>
                          {isArabic ? 'سعر الوحدة' : 'Unit price'} {currency.format(line.unitPrice)}
                        </div>
                        {printingFeeTotal > 0 && (
                          <div className={styles.lineSubNote}>
                            {isArabic ? 'رسوم الطباعة' : 'Printing fee'} {currency.format(printingFeeTotal)}
                          </div>
                        )}
                      </div>}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Drawer Footer & Checkout Action */}
        {items.length > 0 && <footer className={styles.drawerFooter}>
          {/* Subtotals & Fees */}
          <div className={styles.summaryList}>
            <div className={styles.summaryRow}>
              <span>{isArabic ? 'إجمالي المنتجات الأساسية:' : 'Base Products Total:'}</span>
              <span>{currency.format(calculation.subtotal)}</span>
            </div>

            {calculation.totalCustomizationFees > 0 && (
              <div className={styles.summaryRow}>
                <span>{isArabic ? 'رسوم الطباعة والحفر (بند مستقل):' : 'Customization Fees (Separate):'}</span>
                <span>{currency.format(calculation.totalCustomizationFees)}</span>
              </div>
            )}

            <div className={styles.summaryGrandRow}>
              <span>{isArabic ? 'الإجمالي التقديري للدفع:' : 'Estimated Total:'}</span>
              <span>{currency.format(calculation.grandTotal)}</span>
            </div>
          </div>

          {/* Checkout is available when the current server summary permits it. */}
          {calculation.canCheckout ? (
            <Link
              href={checkoutHref}
              onClick={closeCart}
              className={`btn-primary ${styles.checkoutLink}`}
            >
              {isArabic ? 'متابعة إتمام الطلب' : 'Proceed to checkout'}
            </Link>
          ) : (
            <button
              type="button"
              disabled
              className={`btn-primary ${styles.checkoutDisabledBtn}`}
            >
              {isArabic ? 'متابعة إتمام الطلب' : 'Proceed to checkout'}
            </button>
          )}
        </footer>}
      </aside>
    </div>
  );
}
