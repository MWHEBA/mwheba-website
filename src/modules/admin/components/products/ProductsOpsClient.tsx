'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useRef, useState, type FormEvent } from 'react';
import {
  ActionDrawer,
  AdminPageHeader,
  DataTable,
  FilterBar,
  PaginationBar,
  SectionCard,
  StatusBadge,
  type DataTableColumn,
  type FilterField,
} from '../ui';
import { formatArabicDate, formatEgpCurrency } from '../../lib/formatters';
import {
  formatStockStateAr,
  type ProductOpsRow,
  type ProductsOpsPageResult,
} from '../../services/productsOps';

interface MovementRow {
  id: number;
  kind: 'opening' | 'adjustment' | 'allocation' | 'cancellation' | 'return';
  quantity: number;
  reason: string;
  order_id: number | null;
  created_at: string;
}

interface SkuStockState {
  sku: string;
  label: string;
  available: number | null;
  movements: MovementRow[];
  nextBefore: number | null;
}

interface ProductsOpsClientProps {
  data: ProductsOpsPageResult;
  canWriteInventory: boolean;
  canEditCatalog: boolean;
}

const PRODUCT_FILTER_FIELDS: FilterField[] = [
  {
    key: 'productType',
    label: 'كل أنواع المنتجات',
    options: [
      { label: 'منتج فعلي (Merchandise)', value: 'physical' },
      { label: 'خدمة رقمية (Service)', value: 'fixed_service' },
    ],
  },
  {
    key: 'status',
    label: 'كل حالات النشر',
    options: [
      { label: 'منشور', value: 'published' },
      { label: 'مسودة', value: 'draft' },
    ],
  },
];

const MOVEMENT_NAMES_AR: Record<MovementRow['kind'], string> = {
  opening: 'رصيد افتتاحي',
  adjustment: 'تسوية مخزون',
  allocation: 'تخصيص لطلب',
  cancellation: 'استرجاع لإلغاء',
  return: 'مرتجع صالح للبيع',
};

export function ProductsOpsClient({
  data,
  canWriteInventory,
  canEditCatalog,
}: ProductsOpsClientProps) {
  const router = useRouter();
  const [variantProduct, setVariantProduct] = useState<ProductOpsRow | null>(null);
  const [skuDrawerOpen, setSkuDrawerOpen] = useState(false);
  const [stockState, setStockState] = useState<SkuStockState | null>(null);
  const [loadingStock, setLoadingStock] = useState(false);
  const [units, setUnits] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ error: boolean; text: string } | null>(null);
  const operationRef = useRef<{ fingerprint: string; key: string } | null>(null);

  function pushQuery(next: Record<string, string | number | undefined>) {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(next)) {
      if (v !== undefined && String(v).trim() !== '') {
        qs.set(k, String(v));
      }
    }
    const query = qs.toString();
    router.push(query ? `/admin/ops-products?${query}` : '/admin/ops-products');
  }

  async function loadSkuStock(sku: string, label: string, before?: number | null) {
    setLoadingStock(true);
    setNotice(null);
    try {
      const qs = new URLSearchParams({ sku });
      if (before) qs.set('before', String(before));
      const response = await fetch(`/api/inventory?${qs.toString()}`);
      const result = await response.json();
      if (!response.ok || !result?.success) {
        throw new Error(result?.error ?? 'تعذر تحميل رصيد المخزون.');
      }
      setStockState((prev) => ({
        sku: result.sku,
        label,
        available: result.available ?? null,
        movements: before && prev ? [...prev.movements, ...(result.movements ?? [])] : (result.movements ?? []),
        nextBefore: result.nextBefore ?? null,
      }));
    } catch (error) {
      setNotice({
        error: true,
        text: error instanceof Error ? error.message : 'تعذر تحميل رصيد المخزون.',
      });
    } finally {
      setLoadingStock(false);
    }
  }

  function openSkuDrawer(sku: string, label: string) {
    setUnits('');
    setReason('');
    setNotice(null);
    operationRef.current = null;
    setStockState({ sku, label, available: null, movements: [], nextBefore: null });
    setSkuDrawerOpen(true);
    void loadSkuStock(sku, label);
  }

  async function handleSaveStock(event: FormEvent) {
    event.preventDefault();
    if (!stockState || !canWriteInventory) return;

    const kind = stockState.available === null ? 'opening' : 'adjustment';
    const details = {
      sku: stockState.sku,
      kind,
      quantity: Number(units),
      reason: reason.trim(),
    };
    const fingerprint = JSON.stringify(details);
    if (operationRef.current?.fingerprint !== fingerprint) {
      operationRef.current = { fingerprint, key: crypto.randomUUID() };
    }

    setSaving(true);
    setNotice(null);
    try {
      const response = await fetch('/api/inventory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...details, operationKey: operationRef.current.key }),
      });
      const result = await response.json();
      if (!response.ok || !result?.success) {
        throw new Error(result?.error ?? 'تعذر حفظ حركة المخزون.');
      }
      setUnits('');
      setReason('');
      operationRef.current = null;
      setNotice({ error: false, text: 'تم حفظ حركة المخزون بنجاح.' });
      await loadSkuStock(stockState.sku, stockState.label);
      router.refresh();
    } catch (error) {
      setNotice({
        error: true,
        text: error instanceof Error ? error.message : 'تعذر حفظ حركة المخزون.',
      });
    } finally {
      setSaving(false);
    }
  }

  const columns: DataTableColumn<ProductOpsRow>[] = [
    {
      key: 'title',
      header: 'المنتج / SKU',
      render: (row) => (
        <div>
          <div className="mwheba-adm-item-row__title">{row.storefrontTitle || row.title}</div>
          <div className="mwheba-adm-item-row__meta">
            {row.hasVariants ? `${row.variants.length} متغيرات` : row.sku || 'بدون SKU'}
          </div>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'النوع',
      render: (row) =>
        row.productType === 'fixed_service' ? (
          <StatusBadge label="خدمة رقمية" tone="info" />
        ) : (
          <StatusBadge label="منتج فعلي" tone="neutral" />
        ),
    },
    {
      key: 'price',
      header: 'السعر الأساسي',
      render: (row) => (row.hasVariants ? 'حسب المتغير' : formatEgpCurrency(row.priceEgp)),
    },
    {
      key: 'customizationFee',
      header: 'رسوم الطباعة',
      render: (row) => (row.customizationFee > 0 ? formatEgpCurrency(row.customizationFee) : '—'),
    },
    {
      key: 'moq',
      header: 'الحد الأدنى (MOQ)',
      render: (row) => `${row.minOrderQuantity} وحدة`,
    },
    {
      key: 'status',
      header: 'النشر',
      render: (row) =>
        row.status === 'published' ? (
          <StatusBadge label="منشور" tone="success" />
        ) : (
          <StatusBadge label="مسودة" tone="warning" />
        ),
    },
    {
      key: 'stock',
      header: 'حالة المخزون (D-018)',
      render: (row) => {
        if (row.productType === 'fixed_service') {
          return <StatusBadge label="خدمة رقمية (بدون مخزون)" tone="neutral" />;
        }
        if (row.hasVariants) {
          return <StatusBadge label={`يُدار عبر المتغيرات (${row.variants.length})`} tone="info" />;
        }
        const badge = formatStockStateAr(row.available, row.stockTrackable);
        return <StatusBadge label={badge.label} tone={badge.tone} />;
      },
    },
    {
      key: 'actions',
      header: 'إجراء',
      render: (row) => (
        <div className="mwheba-adm-pagination__actions">
          {row.productType === 'physical' && row.hasVariants ? (
            <button
              type="button"
              className="mwheba-adm-btn mwheba-adm-btn--primary"
              onClick={() => setVariantProduct(row)}
            >
              المتغيرات والمخزون
            </button>
          ) : null}

          {row.productType === 'physical' && !row.hasVariants && row.stockTrackable ? (
            <button
              type="button"
              className="mwheba-adm-btn mwheba-adm-btn--primary"
              onClick={() => openSkuDrawer(row.sku, row.storefrontTitle || row.title)}
            >
              {canWriteInventory ? 'إدارة المخزون' : 'عرض المخزون'}
            </button>
          ) : null}

          {canEditCatalog ? (
            <Link
              href={`/admin/collections/products/${row.id}`}
              className="mwheba-adm-btn mwheba-adm-btn--secondary"
            >
              تعديل
            </Link>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div className="mwheba-adm-page">
      <AdminPageHeader
        title="المنتجات والمخزون (D-018)"
        subtitle="استعراض الكتالوج والأسعار، والرصيد الحي لكل SKU قابل للبيع مع سجل الحركات الموثق."
        rightSlot={
          canEditCatalog ? (
            <Link href="/admin/collections/products/create" className="mwheba-adm-btn mwheba-adm-btn--primary">
              + إضافة منتج جديد
            </Link>
          ) : undefined
        }
      />

      <SectionCard title="تصفية المنتجات">
        <FilterBar
          searchPlaceholder="ابحث باسم المنتج، الـ SKU، أو الرابط..."
          initialSearch={data.filters.search}
          fields={PRODUCT_FILTER_FIELDS}
          initialValues={{
            productType: data.filters.productType,
            status: data.filters.status,
          }}
          onApply={(values) => pushQuery({ ...values, page: 1 })}
          onReset={() => router.push('/admin/ops-products')}
        />
      </SectionCard>

      <SectionCard title="قائمة المنتجات والـ SKUs" noPadding>
        {data.unavailable ? (
          <div className="mwheba-adm-table-empty">تعذر تحميل المنتجات حالياً.</div>
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={data.docs}
              getRowKey={(row) => row.id}
              emptyMessage="لا توجد منتجات مطابقة."
            />
            <PaginationBar
              page={data.page}
              totalPages={data.totalPages}
              totalDocs={data.totalDocs}
              onPageChange={(nextPage) =>
                pushQuery({
                  search: data.filters.search,
                  productType: data.filters.productType,
                  status: data.filters.status,
                  page: nextPage,
                })
              }
            />
          </>
        )}
      </SectionCard>

      {/* Variant Matrix & Per-Variant SKU Stock Drawer */}
      <ActionDrawer
        open={Boolean(variantProduct)}
        title={variantProduct ? `متغيرات: ${variantProduct.storefrontTitle || variantProduct.title}` : ''}
        subtitle="المنتجات متعددة المتغيرات يُدار مخزونها على مستوى كل متغير على حدة (D-018)."
        onClose={() => setVariantProduct(null)}
      >
        {variantProduct ? (
          variantProduct.variants.length === 0 ? (
            <div className="mwheba-adm-table-empty">لم يتم إضافة متغيرات لهذا المنتج بعد.</div>
          ) : (
            <ul className="mwheba-adm-item-list">
              {variantProduct.variants.map((v) => {
                const badge = formatStockStateAr(v.available, v.stockTrackable);
                return (
                  <li key={v.id} className="mwheba-adm-item-row">
                    <div>
                      <p className="mwheba-adm-item-row__title">{v.title}</p>
                      <p className="mwheba-adm-item-row__meta">
                        {`SKU: ${v.sku || 'غير محدد'} — ${formatEgpCurrency(v.priceEgp)}`}
                      </p>
                    </div>
                    <div className="mwheba-adm-pagination__actions">
                      <StatusBadge label={badge.label} tone={badge.tone} />
                      {v.stockTrackable ? (
                        <button
                          type="button"
                          className="mwheba-adm-btn mwheba-adm-btn--secondary"
                          onClick={() => openSkuDrawer(v.sku, `${variantProduct.title} — ${v.title}`)}
                        >
                          {canWriteInventory ? 'إدارة' : 'سجل'}
                        </button>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )
        ) : null}
      </ActionDrawer>

      {/* Sellable SKU D-018 Stock & Movement Drawer */}
      <ActionDrawer
        open={skuDrawerOpen}
        title={stockState ? `مخزون SKU: ${stockState.sku}` : 'مخزون الـ SKU'}
        subtitle={stockState?.label}
        onClose={() => setSkuDrawerOpen(false)}
      >
        {stockState ? (
          <>
            {notice ? (
              <div
                className={notice.error ? 'mwheba-adm-alert-error' : 'mwheba-adm-alert-success'}
                role={notice.error ? 'alert' : 'status'}
              >
                {notice.text}
              </div>
            ) : null}

            <div className="mwheba-adm-kv-grid">
              <div>
                <p className="mwheba-adm-kv-label">الرصيد المتاح حالياً</p>
                {loadingStock ? (
                  <p className="mwheba-adm-kv-value">جاري التحميل...</p>
                ) : (
                  <StatusBadge {...formatStockStateAr(stockState.available, true)} />
                )}
              </div>
              <div>
                <p className="mwheba-adm-kv-label">كود الـ SKU</p>
                <p className="mwheba-adm-kv-value">{stockState.sku}</p>
              </div>
            </div>

            {canWriteInventory ? (
              <form className="mwheba-adm-drawer-section" onSubmit={handleSaveStock}>
                <h3 className="mwheba-adm-drawer-section__title">
                  {stockState.available === null ? 'تهيئة الرصيد الافتتاحي' : 'تسجيل تسوية مخزون (+/-)'}
                </h3>
                <input
                  type="number"
                  step={1}
                  min={stockState.available === null ? 0 : undefined}
                  required
                  className="mwheba-adm-input"
                  placeholder={stockState.available === null ? 'الكمية الافتتاحية (0 فأكثر)' : 'فرق الكمية (مثلاً 20 أو -5)'}
                  value={units}
                  onChange={(e) => setUnits(e.target.value)}
                />
                <input
                  type="text"
                  required
                  maxLength={250}
                  className="mwheba-adm-input"
                  placeholder="سبب الحركة (إلزامي للتدقيق)"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
                <button
                  type="submit"
                  className="mwheba-adm-btn mwheba-adm-btn--primary"
                  disabled={saving || !units.trim() || !reason.trim()}
                >
                  {saving ? 'جاري الحفظ...' : 'حفظ حركة المخزون'}
                </button>
              </form>
            ) : (
              <div className="mwheba-adm-notice-warn">
                صلاحية عرض فقط — تعديل المخزون متاح للتشغيل ومدير النظام فقط.
              </div>
            )}

            <div className="mwheba-adm-drawer-section">
              <h3 className="mwheba-adm-drawer-section__title">سجل حركات المخزون</h3>
              {stockState.movements.length === 0 ? (
                <p className="mwheba-adm-item-row__meta">لا توجد حركات مسجلة لهذا الـ SKU.</p>
              ) : (
                <>
                  <ul className="mwheba-adm-item-list">
                    {stockState.movements.map((m) => (
                      <li key={m.id} className="mwheba-adm-item-row">
                        <div>
                          <p className="mwheba-adm-item-row__title">
                            {`${MOVEMENT_NAMES_AR[m.kind] ?? m.kind} (${m.quantity >= 0 ? `+${m.quantity}` : m.quantity})`}
                          </p>
                          <p className="mwheba-adm-item-row__meta">
                            {`${m.reason} — ${formatArabicDate(m.created_at)}`}
                          </p>
                        </div>
                        {m.order_id ? <StatusBadge label={`طلب #${m.order_id}`} tone="info" /> : null}
                      </li>
                    ))}
                  </ul>
                  {stockState.nextBefore ? (
                    <button
                      type="button"
                      className="mwheba-adm-btn mwheba-adm-btn--secondary"
                      disabled={loadingStock}
                      onClick={() => void loadSkuStock(stockState.sku, stockState.label, stockState.nextBefore)}
                    >
                      تحميل حركات أقدم
                    </button>
                  ) : null}
                </>
              )}
            </div>
          </>
        ) : null}
      </ActionDrawer>
    </div>
  );
}
