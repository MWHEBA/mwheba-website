import type { CollectionConfig } from 'payload';
import { hasRole } from '../../identity/access/roles';

export const ArtworkAssets: CollectionConfig = {
  slug: 'artwork-assets',
  labels: {
    singular: { ar: 'ملف تصميم', en: 'Artwork Asset' },
    plural: { ar: 'ملفات تصاميم العملاء', en: 'Artwork Assets' },
  },
  admin: {
    useAsTitle: 'originalFilename',
    defaultColumns: ['originalFilename', 'status', 'scanStatus', 'file', 'uploader', 'createdAt'],
    description: {
      ar: 'إدارة ملفات التصميم المرفوعة من العملاء وفحصها وربطها بالطلبات',
      en: 'Private customer artwork uploads, virus scan status, and order linkage.',
    },
  },
  access: {
    read: ({ req }) => {
      // Super admin and production ops can view all; finance has NO access to production files; customers only their own
      if (hasRole(req.user, ['super_admin', 'operations'])) {
        return true;
      }
      if (req.user) {
        return { uploader: { equals: req.user.id } };
      }
      return false;
    },
    // Creation restricted to trusted upload route (req.context.isTrustedUpload) or super_admin
    create: ({ req }) => {
      if (req.context?.isTrustedUpload || req.context?.isTrustedOrderWorkflow) return true;
      return hasRole(req.user, ['super_admin']);
    },
    // Direct modification via Payload API is strictly restricted to operations, super_admin, or trusted order workflow
    // Customers can NEVER directly update artwork records (must not tamper with storageKey, scanStatus, etc.)
    update: ({ req }) => {
      if (req.context?.isTrustedUpload || req.context?.isTrustedOrderWorkflow) return true;
      return hasRole(req.user, ['super_admin', 'operations']);
    },
    delete: ({ req }) => {
      if (req.context?.isTrustedUpload || req.context?.isTrustedOrderWorkflow) return true;
      return hasRole(req.user, ['super_admin']);
    },
  },
  fields: [
    {
      name: 'storageKey',
      type: 'text',
      label: { ar: 'مفتاح التخزين الخاص', en: 'Storage Key' },
      required: true,
      access: {
        create: ({ req }) => Boolean(req.context?.isTrustedUpload || hasRole(req.user, ['super_admin'])),
        update: ({ req }) => Boolean(req.context?.isTrustedUpload || hasRole(req.user, ['super_admin'])),
      },
      admin: {
        description: {
          ar: 'مفتاح التخزين الخاص لملف التصميم على الخادم.',
          en: 'Private filesystem storage key (D-010).',
        },
        readOnly: true,
      },
    },
    {
      name: 'originalFilename',
      type: 'text',
      label: { ar: 'اسم الملف الأصلي', en: 'Original Filename' },
      required: true,
    },
    {
      name: 'file',
      type: 'relationship',
      label: { ar: 'ملف الوسائط', en: 'Media File' },
      relationTo: 'media',
      required: false,
    },
    {
      name: 'fileSize',
      type: 'number',
      label: { ar: 'حجم الملف (بايت)', en: 'File Size (Bytes)' },
      access: {
        create: ({ req }) => Boolean(req.context?.isTrustedUpload || hasRole(req.user, ['super_admin'])),
        update: ({ req }) => Boolean(req.context?.isTrustedUpload || hasRole(req.user, ['super_admin'])),
      },
    },
    {
      name: 'mimeType',
      type: 'text',
      label: { ar: 'نوع الملف (MIME)', en: 'MIME Type' },
      access: {
        create: ({ req }) => Boolean(req.context?.isTrustedUpload || hasRole(req.user, ['super_admin'])),
        update: ({ req }) => Boolean(req.context?.isTrustedUpload || hasRole(req.user, ['super_admin'])),
      },
    },
    {
      name: 'verificationStatus',
      type: 'select',
      label: { ar: 'حالة التحقق', en: 'Verification Status' },
      defaultValue: 'pending',
      options: [
        { label: { ar: 'قيد التحقق', en: 'Pending' }, value: 'pending' },
        { label: { ar: 'صالح', en: 'Valid' }, value: 'valid' },
        { label: { ar: 'تالف / غير صالح', en: 'Corrupt / Invalid' }, value: 'invalid' },
      ],
      admin: {
        components: {
          Cell: '@/modules/admin/components/cells/StatusBadgeCell#StatusBadgeCell',
        },
      },
      access: {
        create: ({ req }) => Boolean(req.context?.isTrustedUpload || req.context?.isTrustedOrderWorkflow || hasRole(req.user, ['super_admin'])),
        update: ({ req }) => Boolean(req.context?.isTrustedUpload || req.context?.isTrustedOrderWorkflow || hasRole(req.user, ['super_admin', 'operations'])),
      },
    },
    {
      name: 'dimensions',
      type: 'group',
      label: { ar: 'الأبعاد الهندسية', en: 'Dimensions' },
      fields: [
        { name: 'widthMm', type: 'number', label: { ar: 'العرض (ملم)', en: 'Width (mm)' } },
        { name: 'heightMm', type: 'number', label: { ar: 'الارتفاع (ملم)', en: 'Height (mm)' } },
      ],
    },
    {
      name: 'uploader',
      type: 'relationship',
      label: { ar: 'صاحب الرفع', en: 'Uploader' },
      relationTo: 'users',
    },
    {
      name: 'notes',
      type: 'textarea',
      label: { ar: 'ملاحظات', en: 'Notes' },
    },
    {
      name: 'status',
      type: 'select',
      label: { ar: 'حالة الملف', en: 'Status' },
      defaultValue: 'pending_order',
      options: [
        { label: { ar: 'بانتظار الطلب', en: 'Pending Order' }, value: 'pending_order' },
        { label: { ar: 'مرتبط بطلب', en: 'Committed Order' }, value: 'committed_order' },
        { label: { ar: 'مؤرشف', en: 'Archived' }, value: 'archived' },
      ],
      access: {
        create: ({ req }) => Boolean(req.context?.isTrustedUpload || req.context?.isTrustedOrderWorkflow || hasRole(req.user, ['super_admin'])),
        update: ({ req }) => Boolean(req.context?.isTrustedUpload || req.context?.isTrustedOrderWorkflow || hasRole(req.user, ['super_admin', 'operations'])),
      },
      admin: {
        description: {
          ar: 'حالة دورة حياة ملف التصميم (بانتظار الطلب حتى إتمام الشراء).',
          en: 'Lifecycle status of the artwork asset (pending_order until checkout freezes it).',
        },
        components: {
          Cell: '@/modules/admin/components/cells/StatusBadgeCell#StatusBadgeCell',
        },
      },
    },
    {
      name: 'ownerSession',
      type: 'text',
      label: { ar: 'جلسة المالك (ضيف)', en: 'Owner Session' },
      index: true,
      access: {
        create: ({ req }) => Boolean(req.context?.isTrustedUpload || hasRole(req.user, ['super_admin'])),
        update: ({ req }) => Boolean(req.context?.isTrustedUpload || hasRole(req.user, ['super_admin'])),
      },
      admin: {
        readOnly: true,
        description: {
          ar: 'معرّف الجلسة الموقّع أو سلة التسوق لملفات الضيوف.',
          en: 'Signed session identifier or cart ID for guest session uploaders.',
        },
      },
    },
    {
      name: 'cart',
      type: 'relationship',
      label: { ar: 'سلة التسوق', en: 'Cart' },
      relationTo: 'carts',
      index: true,
      access: {
        create: ({ req }) => Boolean(req.context?.isTrustedUpload || hasRole(req.user, ['super_admin'])),
        update: ({ req }) => Boolean(req.context?.isTrustedUpload || hasRole(req.user, ['super_admin'])),
      },
      admin: {
        description: {
          ar: 'السلة النشطة المرتبطة بملف التصميم.',
          en: 'Linked active cart for line-level artwork association.',
        },
      },
    },
    {
      name: 'lineItemId',
      type: 'text',
      label: { ar: 'معرّف البند في السلة', en: 'Cart Line Item ID' },
      access: {
        create: ({ req }) => Boolean(req.context?.isTrustedUpload || hasRole(req.user, ['super_admin'])),
        update: ({ req }) => Boolean(req.context?.isTrustedUpload || hasRole(req.user, ['super_admin'])),
      },
      admin: {
        description: {
          ar: 'معرّف البند المرتبط بهذا التصميم داخل سلة التسوق.',
          en: 'Specific cart line item ID bound to this artwork file.',
        },
      },
    },
    {
      name: 'sha256',
      type: 'text',
      label: { ar: 'بصمة التحقق (SHA-256)', en: 'SHA-256 Checksum' },
      access: {
        create: ({ req }) => Boolean(req.context?.isTrustedUpload || hasRole(req.user, ['super_admin'])),
        update: ({ req }) => Boolean(req.context?.isTrustedUpload || hasRole(req.user, ['super_admin'])),
      },
      admin: {
        readOnly: true,
        description: {
          ar: 'البصمة الرقمية التشفيرية للتحقق من سلامة الملف المرفوع.',
          en: 'Cryptographic SHA-256 checksum of the uploaded file.',
        },
      },
    },
    {
      name: 'scanStatus',
      type: 'select',
      label: { ar: 'حالة الفحص الأمني', en: 'Scan Status' },
      defaultValue: 'unscanned',
      options: [
        { label: { ar: 'لم يُفحص', en: 'Unscanned' }, value: 'unscanned' },
        { label: { ar: 'سليم', en: 'Clean' }, value: 'clean' },
        { label: { ar: 'مشبوه / محظور', en: 'Flagged' }, value: 'flagged' },
      ],
      access: {
        create: ({ req }) => Boolean(req.context?.isTrustedUpload || req.context?.isTrustedOrderWorkflow || hasRole(req.user, ['super_admin'])),
        update: ({ req }) => Boolean(req.context?.isTrustedUpload || req.context?.isTrustedOrderWorkflow || hasRole(req.user, ['super_admin', 'operations'])),
      },
      admin: {
        description: {
          ar: 'حالة فحص الفيروسات والمحتوى الضار.',
          en: 'Antivirus and malware content inspection scan status.',
        },
        components: {
          Cell: '@/modules/admin/components/cells/StatusBadgeCell#StatusBadgeCell',
        },
      },
    },
  ],
  hooks: {
    beforeChange: [
      async ({ req, operation, data, originalDoc }) => {
        // Enforce pipeline security: direct writes must be trusted context or super_admin
        if (operation === 'create') {
          if (!req.context?.isTrustedUpload && !hasRole(req.user, ['super_admin'])) {
            throw new Error('Forbidden: Artwork assets must be created via the trusted upload endpoint.');
          }
          if (req.user) {
            data.uploader = req.user.id;
          }
        }

        // Direct updates must be trusted context or super_admin / operations
        if (operation === 'update') {
          if (!req.context?.isTrustedUpload && !req.context?.isTrustedOrderWorkflow && !hasRole(req.user, ['super_admin', 'operations'])) {
            throw new Error('Forbidden: Direct updates to artwork assets are restricted.');
          }

          // IMMUTABILITY DEFENSE: Prevent post-order modification of storageKey for assets bound to placed orders
          if (originalDoc) {
            const linkedOrders = await req.payload.find({
              collection: 'orders',
              where: {
                'items.artworkAssetId': { equals: String(originalDoc.id) },
              },
              limit: 1,
              req,
            });

            if (linkedOrders.totalDocs > 0) {
              if (data.storageKey && data.storageKey !== originalDoc.storageKey) {
                throw new Error('Immutable Asset Error: Cannot alter storageKey of an artwork asset bound to placed order(s).');
              }
            }
          }
        }

        return data;
      },
    ],
  },
};
