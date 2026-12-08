import type { CollectionConfig, Field } from 'payload';
import { isCatalogManager } from '../../identity/access/roles';
import { catalogSkuField, protectCatalogHistory, useMajorEgpField } from './catalogFields';

/**
 * B2B-01: Product Catalog, Variant Matrix & Service Modeling.
 * Extends @payloadcms/plugin-ecommerce products collection per DECISIONS.md (D-002, D-003, D-009, D-010, D-017, D-018).
 */

export const productsCollectionOverride = ({
  defaultCollection,
}: {
  defaultCollection: CollectionConfig;
}): CollectionConfig => {
  return {
    ...defaultCollection,
    labels: {
      singular: { ar: 'منتج', en: 'Product' },
      plural: { ar: 'المنتجات', en: 'Products' },
    },
    access: {
      ...defaultCollection.access,
      create: isCatalogManager,
      update: isCatalogManager,
    },
    admin: {
      ...defaultCollection.admin,
      useAsTitle: 'title',
      description: {
        ar: 'إدارة منتجات الهدايا المؤسسية وباقات الخدمات والأسعار والحد الأدنى للطلب',
        en: 'Manage physical merchandise, fixed service packages, pricing, and MOQ rules.',
      },
      defaultColumns: [
        'title',
        'slug',
        'sku',
        'productType',
        'minOrderQuantity',
        'customizationFee',
        '_status',
        'updatedAt',
      ],
      components: {
        ...defaultCollection.admin?.components,
        beforeList: [
          ...(defaultCollection.admin?.components?.beforeList ?? []),
          '@/modules/admin/views/ProductsCollectionRedirect#ProductsCollectionListRedirect',
        ],
      },
    },
    hooks: {
      ...defaultCollection.hooks,
      beforeOperation: [
        ...(defaultCollection.hooks?.beforeOperation || []),
        protectCatalogHistory,
      ],
      beforeValidate: [
        ...(defaultCollection.hooks?.beforeValidate || []),
        ({ data, originalDoc }) => {
          if (!data) return data;

          const originalIsService = originalDoc?.productType === 'fixed_service' || originalDoc?.itemType === 'service';
          const isService = data.productType === undefined && data.itemType === undefined
            ? originalIsService
            : data.productType === 'fixed_service' || data.itemType === 'service';

          if (isService) {
            data.productType = 'fixed_service';
            data.itemType = 'service';
            data.minOrderQuantity = 1;
            data.allowArtworkUpload = false;
          } else {
            data.productType = 'physical';
            data.itemType = 'physical';
            const quantity = data.minOrderQuantity === undefined && !originalIsService
              ? originalDoc?.minOrderQuantity
              : data.minOrderQuantity;
            if (quantity == null) {
              data.minOrderQuantity = 10;
            } else if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 10) {
              throw new Error(
                'Minimum order quantity for physical merchandise must be an integer of at least 10.'
              );
            }
            if (data.allowArtworkUpload === undefined) {
              data.allowArtworkUpload = originalIsService ? true : originalDoc?.allowArtworkUpload ?? true;
            }
          }

          return data;
        },
      ],
    },
    fields: (() => {
      const explicitFieldList: Field[] = [
        {
          name: 'title',
          type: 'text',
          label: { ar: 'اسم المنتج', en: 'Title' },
          required: true,
        },
        {
          name: 'slug',
          type: 'text',
          label: { ar: 'المعرّف النصي (Slug)', en: 'Slug' },
          required: true,
          unique: true,
          index: true,
          admin: {
            position: 'sidebar',
          },
        },
        {
          ...catalogSkuField,
          admin: {
            ...catalogSkuField.admin,
            position: 'sidebar',
          },
        },
        {
          name: 'storefrontTitle',
          type: 'text',
          label: { ar: 'اسم العرض بالمتجر', en: 'Storefront Title' },
          localized: true,
          admin: {
            description: {
              ar: 'الاسم الظاهر في المتجر للغة المحددة؛ يعتمد على اسم المنتج تلقائياً إذا تُرك فارغاً.',
              en: 'Storefront name for the selected locale. Falls back to the product title.',
            },
          },
        },
        {
          name: 'storefrontDescription',
          type: 'textarea',
          label: { ar: 'وصف العرض بالمتجر', en: 'Storefront Description' },
          localized: true,
          admin: {
            description: {
              ar: 'الوصف الظاهر في المتجر للغة المحددة.',
              en: 'Storefront description for the selected locale. Falls back to the product description.',
            },
          },
        },
        {
          name: 'gallery',
          type: 'relationship',
          label: { ar: 'معرض الصور', en: 'Gallery' },
          relationTo: 'media',
          hasMany: true,
          filterOptions: () => ({ mediaType: { equals: 'public' } }),
          admin: {
            description: {
              ar: 'صور الكتالوج العامة المعروضة في المتجر.',
              en: 'Public catalog images shown on the storefront.',
            },
          },
        },
        {
          name: 'basePrice',
          type: 'number',
          label: { ar: 'السعر الأساسي (ج.م)', en: 'Base Price (EGP)' },
          defaultValue: 0,
          admin: {
            description: {
              ar: 'السعر الأساسي بالجنيه المصري للمنتجات بدون تسعير متغيرات معقّد.',
              en: 'Base price in EGP for products without complex variant pricing.',
            },
          },
        },
        {
          name: 'productType',
          type: 'select',
          label: { ar: 'نوع المنتج', en: 'Product Type' },
          defaultValue: 'physical',
          options: [
            { label: { ar: 'منتج مادي', en: 'Physical Merchandise' }, value: 'physical' },
            { label: { ar: 'باقة خدمة رقمية ثابتة', en: 'Fixed Digital Service Package' }, value: 'fixed_service' },
          ],
          required: true,
          index: true,
          admin: {
            position: 'sidebar',
          },
        },
        {
          name: 'itemType',
          type: 'select',
          label: { ar: 'تصنيف البند (محرك السلة)', en: 'Item Type' },
          defaultValue: 'physical',
          options: [
            { label: { ar: 'منتج مادي', en: 'Physical Merchandise' }, value: 'physical' },
            { label: { ar: 'باقة خدمة رقمية', en: 'Digital Service Package' }, value: 'service' },
          ],
          admin: {
            position: 'sidebar',
            description: {
              ar: 'حقل توافق لمحرك السلة وحساب الحد الأدنى للطلب.',
              en: 'Compatibility alias for cart & MOQ calculation engine.',
            },
          },
        },
        {
          name: 'description',
          type: 'textarea',
          label: { ar: 'الوصف', en: 'Description' },
        },
        {
          name: 'category',
          type: 'relationship',
          label: { ar: 'التصنيف', en: 'Category' },
          relationTo: 'categories',
          index: true,
        },
        {
          name: 'tags',
          type: 'relationship',
          label: { ar: 'الوسوم', en: 'Tags' },
          relationTo: 'product-tags',
          hasMany: true,
          filterOptions: () => true,
        },
        {
          name: 'minOrderQuantity',
          type: 'number',
          label: { ar: 'الحد الأدنى للطلب (MOQ)', en: 'Minimum Order Quantity' },
          defaultValue: 10,
          validate: (val: any, { siblingData, data }: any) => {
            const currentData = siblingData || data;
            const isService =
              currentData?.productType === 'fixed_service' ||
              currentData?.itemType === 'service';

            if (isService) {
              if (val !== undefined && val !== null && val !== 1) {
                return 'Service packages must have a minimum order quantity of strictly 1.';
              }
              return true;
            }

            if (val === undefined || val === null) {
              return true;
            }

            if (typeof val !== 'number' || !Number.isInteger(val)) {
              return 'Minimum order quantity for physical merchandise must be an integer.';
            }

            if (val < 10) {
              return 'Minimum order quantity for physical merchandise must be at least 10.';
            }

            return true;
          },
          admin: {
            position: 'sidebar',
            description: {
              ar: 'الحد الأدنى للكمية المطبّق عبر كل المتغيرات (10 للمنتجات المادية، 1 للخدمات).',
              en: 'Minimum order quantity enforced across all variants (D-009). Strictly 10 for physical, 1 for services.',
            },
          },
        },
        {
          name: 'allowArtworkUpload',
          type: 'checkbox',
          label: { ar: 'السماح برفع التصميم', en: 'Allow Artwork Upload' },
          defaultValue: true,
          admin: {
            description: {
              ar: 'يسمح للعميل برفع ملف التصميم أو الشعار مع هذا المنتج.',
              en: 'Whether customers can upload corporate vector artwork for this product (D-010).',
            },
          },
        },
        {
          name: 'customizationFee',
          type: 'number',
          label: { ar: 'رسوم التخصيص والطباعة (ج.م)', en: 'Customization Fee (EGP)' },
          defaultValue: 0,
          admin: {
            description: {
              ar: 'رسوم الطباعة أو التخصيص المستقلة للوحدة.',
              en: 'Separate printing / branding charge itemized independently (D-017).',
            },
            components: {
              Cell: '@/modules/admin/components/cells/EgpCurrencyCell#EgpCurrencyCell',
            },
          },
        },
        // Service Package specific fields
        {
          name: 'serviceDeliverables',
          type: 'array',
          label: { ar: 'مخرجات باقة الخدمة', en: 'Service Deliverables' },
          labels: {
            singular: { ar: 'مخرج', en: 'Deliverable' },
            plural: { ar: 'مخرجات باقة الخدمة', en: 'Service Deliverables' },
          },
          admin: {
            condition: (data: any) =>
              data?.productType === 'fixed_service' || data?.itemType === 'service',
            description: {
              ar: 'المخرجات المعتمدة المشمولة في باقة الخدمة ذات السعر الثابت.',
              en: 'Structured deliverables included in this fixed-price agency service package.',
            },
          },
          fields: [
            {
              name: 'deliverable',
              type: 'text',
              label: { ar: 'وصف المخرج', en: 'Deliverable' },
              required: true,
            },
          ],
        },
        {
          name: 'estimatedTurnaroundDays',
          type: 'number',
          label: { ar: 'مدة التنفيذ التقديرية (أيام عمل)', en: 'Estimated Turnaround Days' },
          admin: {
            condition: (data: any) =>
              data?.productType === 'fixed_service' || data?.itemType === 'service',
            description: {
              ar: 'عدد أيام العمل التقديرية لاستلام الموجز وتنفيذ المشروع.',
              en: 'Estimated business days for project intake and fulfillment.',
            },
          },
        },
        {
          name: 'briefQuestions',
          type: 'array',
          label: { ar: 'أسئلة موجز الخدمة للعميل', en: 'Brief Questions' },
          labels: {
            singular: { ar: 'سؤال', en: 'Question' },
            plural: { ar: 'أسئلة موجز الخدمة للعميل', en: 'Brief Questions' },
          },
          admin: {
            condition: (data: any) =>
              data?.productType === 'fixed_service' || data?.itemType === 'service',
            description: {
              ar: 'استبيان استلام متطلبات المشروع الذي يملؤه العميل عند طلب الباقة.',
              en: 'Intake brief questionnaire presented to corporate client upon ordering.',
            },
          },
          fields: [
            {
              name: 'question',
              type: 'text',
              label: { ar: 'نص السؤال', en: 'Question' },
              required: true,
            },
            {
              name: 'required',
              type: 'checkbox',
              label: { ar: 'إلزامي', en: 'Required' },
              defaultValue: true,
            },
          ],
        },
      ];

      const explicitNames = new Set(
        explicitFieldList
          .map((f) => ('name' in f ? f.name : undefined))
          .filter(Boolean)
      );

      const fieldByName = new Map<string, Field>(
        explicitFieldList
          .filter((f): f is Field & { name: string } => 'name' in f && typeof f.name === 'string')
          .map((f) => [f.name, f])
      );

      const hasPricingSubfield = (field: Field): boolean => {
        if ('name' in field && (field.name === 'priceInEGP' || field.name === 'priceInEGPEnabled')) {
          return true;
        }
        if ('fields' in field && Array.isArray(field.fields)) {
          return field.fields.some(hasPricingSubfield);
        }
        return false;
      };

      const preservedPluginFields = defaultCollection.fields
        .filter((field) => !('name' in field) || !explicitNames.has(field.name))
        .map((field) =>
          field.type === 'join' && field.name === 'variants'
            ? { ...field, admin: { ...field.admin, defaultColumns: ['title', 'sku', 'options', 'priceInEGP', '_status'] } }
            : useMajorEgpField(field)
        );

      const pricingPluginFields = preservedPluginFields.filter(hasPricingSubfield);
      const otherPluginFields = preservedPluginFields.filter((f) => !hasPricingSubfield(f));

      return [
        fieldByName.get('slug')!,
        fieldByName.get('sku')!,
        fieldByName.get('productType')!,
        fieldByName.get('itemType')!,
        fieldByName.get('minOrderQuantity')!,
        {
          type: 'tabs',
          tabs: [
            {
              label: { ar: 'البيانات والأسعار', en: 'Details & Pricing' },
              fields: [
                fieldByName.get('title')!,
                fieldByName.get('storefrontTitle')!,
                fieldByName.get('storefrontDescription')!,
                fieldByName.get('description')!,
                {
                  type: 'row',
                  fields: [fieldByName.get('category')!, fieldByName.get('tags')!],
                },
                fieldByName.get('gallery')!,
                fieldByName.get('basePrice')!,
                ...pricingPluginFields,
              ],
            },
            {
              label: { ar: 'التخصيص والخدمات', en: 'Customization & Services' },
              fields: [
                {
                  type: 'row',
                  fields: [fieldByName.get('allowArtworkUpload')!, fieldByName.get('customizationFee')!],
                },
                fieldByName.get('serviceDeliverables')!,
                fieldByName.get('estimatedTurnaroundDays')!,
                fieldByName.get('briefQuestions')!,
              ],
            },
            {
              label: { ar: 'المتغيرات', en: 'Variants' },
              fields: otherPluginFields,
            },
          ],
        },
      ];
    })(),
  };
};
