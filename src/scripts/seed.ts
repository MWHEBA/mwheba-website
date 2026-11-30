import { getPayload } from 'payload';
import config from '../payload.config';
import { logger } from '../shared/lib/logger';

async function seed() {
  logger.info('Starting MWHEBA 2.0 database seeding...');
  const payload = await getPayload({ config });

  // 1. Create or verify Super Admin user
  const adminEmail = process.env.ADMIN_EMAIL || 'admin@mwheba.com';
  const adminPassword = process.env.ADMIN_PASSWORD || 'MwhebaAdmin2026!Secure';

  const existingAdmin = await payload.find({
    collection: 'users',
    where: { email: { equals: adminEmail } },
    limit: 1,
  });

  let adminUser: any = existingAdmin.docs[0];
  if (!adminUser) {
    logger.info(`Creating super_admin user: ${adminEmail}`);
    adminUser = await payload.create({
      collection: 'users',
      data: {
        email: adminEmail,
        password: adminPassword,
        name: 'MWHEBA Super Admin',
        roles: ['super_admin'],
      },
      context: { isSystemSeed: true },
    });
    logger.info('Super admin created successfully.');
  } else {
    logger.info(`Super admin ${adminEmail} already exists. Skipping.`);
  }

  // 2. Create or verify Staff users for RBAC testing
  const staffRoles = [
    { email: 'finance@mwheba.com', name: 'MWHEBA Finance', roles: ['finance'] },
    { email: 'operations@mwheba.com', name: 'MWHEBA Operations', roles: ['operations'] },
    { email: 'catalog@mwheba.com', name: 'MWHEBA Catalog Manager', roles: ['catalog_manager'] },
    { email: 'marketer@mwheba.com', name: 'MWHEBA Marketing', roles: ['marketer'] },
    { email: 'client@example.com', name: 'Sample Corporate Client', roles: ['customer'] },
  ];

  for (const staff of staffRoles) {
    const existing = await payload.find({
      collection: 'users',
      where: { email: { equals: staff.email } },
      limit: 1,
    });
    if (!existing.docs.length) {
      await payload.create({
        collection: 'users',
        data: {
          email: staff.email,
          password: 'Password123!Secure',
          name: staff.name,
          roles: staff.roles as any,
        },
        context: { isSystemSeed: true },
      });
      logger.info(`Created user ${staff.email} with roles: ${staff.roles.join(', ')}`);
    }
  }

  // 3. Create or verify Categories
  const categories = [
    { title: 'Corporate Merchandise & Giveaways', slug: 'merchandise' },
    { title: 'Digital Creative & Branding Services', slug: 'services' },
  ];

  const categoryMap = new Map<string, string | number>();
  for (const cat of categories) {
    const existing = await payload.find({
      collection: 'categories',
      where: { slug: { equals: cat.slug } },
      limit: 1,
    });
    if (existing.docs.length > 0) {
      categoryMap.set(cat.slug, existing.docs[0].id);
    } else {
      const created = await payload.create({
        collection: 'categories',
        data: {
          title: cat.title,
          slug: cat.slug,
        },
      });
      categoryMap.set(cat.slug, created.id);
      logger.info(`Created category: ${cat.title}`);
    }
  }

  // 4. Create sample Physical Product: Thermal Travel Mug (MOQ 10, variants, printing fee 35 EGP)
  const existingColorType = await payload.find({
    collection: 'variantTypes',
    where: { name: { equals: 'color' } },
    limit: 1,
  });

  let colorType = existingColorType.docs[0];
  if (!colorType) {
    colorType = await payload.create({
      collection: 'variantTypes',
      data: {
        name: 'color',
        label: 'Color',
      },
    });
    logger.info('Created variantType: color');
  }

  const variantColors = [
    { name: 'Matte Black', value: 'matte-black', sku: 'MUG-MATTE-BLACK', price: 250 },
    { name: 'Pearl White', value: 'pearl-white', sku: 'MUG-PEARL-WHITE', price: 250 },
    { name: 'Brushed Silver', value: 'brushed-silver', sku: 'MUG-BRUSHED-SILVER', price: 260 },
  ];

  const optionIdByValue = new Map<string, number>();
  for (const v of variantColors) {
    const existingOpt = await payload.find({
      collection: 'variantOptions',
      where: {
        and: [
          { variantType: { equals: colorType.id } },
          { value: { equals: v.value } },
        ],
      },
      limit: 1,
    });
    if (existingOpt.docs.length > 0) {
      optionIdByValue.set(v.value, Number(existingOpt.docs[0].id));
    } else {
      const createdOpt = await payload.create({
        collection: 'variantOptions',
        data: {
          variantType: colorType.id,
          label: v.name,
          value: v.value,
        },
      });
      optionIdByValue.set(v.value, Number(createdOpt.id));
      logger.info(`Created variantOption: ${v.name}`);
    }
  }

  const mugSlug = 'premium-thermal-mug';
  const existingMug = await payload.find({
    collection: 'products',
    where: { slug: { equals: mugSlug } },
    limit: 1,
  });

  let mugProduct: any = existingMug.docs[0];
  if (!mugProduct) {
    mugProduct = await payload.create({
      collection: 'products',
      data: {
        title: 'Premium Stainless Thermal Travel Mug 500ml',
        slug: mugSlug,
        itemType: 'physical',
        productType: 'physical',
        minOrderQuantity: 10,
        basePrice: 250,
        customizationFee: 35,
        enableVariants: true,
        variantTypes: [colorType.id],
        _status: 'published',
      },
    });
    logger.info(`Created physical product: ${mugProduct.title}`);
  } else {
    logger.info(`Product ${mugSlug} already exists. Skipping product creation.`);
  }

  for (const v of variantColors) {
    const existingVariant = await payload.find({
      collection: 'variants',
      where: {
        and: [
          { product: { equals: mugProduct.id } },
          { sku: { equals: v.sku } },
        ],
      },
      limit: 1,
    });
    if (existingVariant.docs.length === 0) {
      const optionId = optionIdByValue.get(v.value);
      await payload.create({
        collection: 'variants',
        data: {
          title: v.name,
          sku: v.sku,
          product: mugProduct.id,
          priceInEGP: v.price,
          _status: 'published',
          options: optionId != null ? [optionId] : [],
        },
      });
      logger.info(`Created variant: ${v.name} (${v.sku}) for mug product.`);
    }
  }

  // 5. Create sample Digital Service Package: Brand Identity Package (MOQ 1, zero shipping)
  const serviceSlug = 'brand-identity-package';
  const existingService = await payload.find({
    collection: 'products',
    where: { slug: { equals: serviceSlug } },
    limit: 1,
  });

  if (!existingService.docs.length) {
    const serviceProduct = await payload.create({
      collection: 'products',
      data: {
        title: 'Corporate Brand Identity & Guidelines Package',
        slug: serviceSlug,
        itemType: 'service',
        productType: 'fixed_service',
        minOrderQuantity: 1,
        basePrice: 15000,
        customizationFee: 0,
        enableVariants: false,
        _status: 'published',
      },
    });
    logger.info(`Created digital service package: ${serviceProduct.title}`);
  } else {
    logger.info(`Service ${serviceSlug} already exists. Skipping.`);
  }

  // 6. Configure MWHEBA MerchantProfile idempotently for local dev
  const existingProfile = (await payload.findGlobal({
    slug: 'merchant-profile',
    overrideAccess: true,
  })) as { isConfigured?: boolean } | null;

  if (!existingProfile?.isConfigured) {
    await payload.updateGlobal({
      slug: 'merchant-profile',
      overrideAccess: true,
      data: {
        isConfigured: true,
        storeNameAr: 'وكالة موهبة',
        storeNameEn: 'MWHEBA Agency',
        legalNameAr: 'وكالة موهبة للدعاية والإعلان',
        legalNameEn: 'MWHEBA Agency',
        taglineAr: 'تصميم الهوية، تطوير المنصات وهدايا الشركات',
        taglineEn: 'Branding, Digital Platforms & Merchandise',
        descriptionAr:
          'وكالة رائدة في مصر لخدمات الهوية التجارية، تطوير المواقع والتطبيقات، وتوريد وتصنيع هدايا الشركات والمطبوعات الدعائية.',
        descriptionEn:
          'Leading agency delivering branding, web engineering, digital marketing, and premium corporate merchandise in Egypt.',
        enableCustomArtwork: true,
        enableFixedServices: true,
      },
    });
    logger.info('Configured MWHEBA MerchantProfile defaults.');
  } else {
    logger.info('MerchantProfile already configured. Skipping.');
  }

  logger.info('Database seeding completed successfully and idempotently.');
  process.exit(0);
}

seed().catch((err) => {
  logger.error('Failed to seed database', { error: err.message, stack: err.stack });
  process.exit(1);
});
