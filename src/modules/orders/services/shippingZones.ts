import { createHash } from 'node:crypto';
import { sql } from '@payloadcms/db-postgres';
import type { Payload } from 'payload';
import {
  fulfillmentRegions,
  normalizeFulfillmentRegion,
  type BilingualFulfillmentText,
  type FulfillmentRegionCode,
} from '../logic/fulfillmentRegions';
import type {
  CheckoutFulfillment,
  CheckoutFulfillmentOption,
  CheckoutFulfillmentSelection,
} from './checkoutFulfillment';

export interface ShippingZoneMethod {
  id: string;
  method: 'shipping' | 'pickup';
  labelAr: string;
  labelEn: string;
  amount: number;
  codAllowed: boolean;
  isActive?: boolean;
  pickupAddress?: BilingualFulfillmentText;
  pickupInstructions?: BilingualFulfillmentText;
}

export interface ShippingZoneRecord {
  id: number;
  code: string;
  name_ar: string;
  name_en: string;
  is_active: boolean;
  priority: number;
  region_codes: FulfillmentRegionCode[];
  methods: ShippingZoneMethod[];
}

function zoneConfirmation(option: Omit<CheckoutFulfillmentOption, 'confirmation'>): string {
  return createHash('sha256')
    .update(
      JSON.stringify({
        id: option.id,
        method: option.method,
        amount: option.amount,
        currency: option.currency,
        regionCode: option.regionCode,
        codAllowed: option.codAllowed,
        configurationReference: option.configurationReference,
      })
    )
    .digest('hex');
}

export async function listActiveShippingZones(payload: Payload): Promise<ShippingZoneRecord[]> {
  const drizzle = (payload.db as { drizzle?: { execute: (q: unknown) => Promise<{ rows?: ShippingZoneRecord[] }> } })
    ?.drizzle;
  if (!drizzle) return [];

  const res = await drizzle.execute(sql`
    SELECT "id", "code", "name_ar", "name_en", "is_active", "priority", "region_codes", "methods"
    FROM "shipping_zones"
    WHERE "is_active" = true
    ORDER BY "priority" ASC, "id" ASC;
  `);

  return Array.isArray(res?.rows) ? res.rows : [];
}

/**
 * Resolves P1 merchant-managed shipping zones and rates deterministically by priority.
 * Returns null if no active P1 shipping zones exist, allowing seamless fallback to P0 pilotFulfillment.
 */
export async function resolveZoneFulfillment(
  payload: Payload,
  required: boolean,
  selection: CheckoutFulfillmentSelection = {}
): Promise<CheckoutFulfillment | null> {
  const zones = await listActiveShippingZones(payload);
  if (zones.length === 0) return null;

  if (!required) {
    return {
      required: false,
      regions: fulfillmentRegions,
      options: [],
      selected: null,
      issue: null,
    };
  }

  const regionCode = normalizeFulfillmentRegion(selection.governorate);
  const matchingZone = regionCode
    ? zones.find((z) => Array.isArray(z.region_codes) && z.region_codes.includes(regionCode))
    : undefined;

  // Collect pickup options across active zones + delivery options for matched zone
  const options: CheckoutFulfillmentOption[] = [];
  if (matchingZone) {
    for (const m of matchingZone.methods ?? []) {
      if (m.isActive === false || m.method !== 'shipping') continue;
      const base: Omit<CheckoutFulfillmentOption, 'confirmation'> = {
        id: `${matchingZone.code}:${m.id}`,
        method: 'shipping',
        label: { ar: m.labelAr, en: m.labelEn },
        amount: Math.round(Number(m.amount) * 100) / 100,
        currency: 'EGP',
        codAllowed: Boolean(m.codAllowed),
        regionCode: regionCode ?? null,
        configurationReference: `zone:${matchingZone.code}:p${matchingZone.priority}`,
      };
      options.push({ ...base, confirmation: zoneConfirmation(base) });
    }
  }

  for (const zone of zones) {
    for (const m of zone.methods ?? []) {
      if (m.isActive === false || m.method !== 'pickup') continue;
      const base: Omit<CheckoutFulfillmentOption, 'confirmation'> = {
        id: `${zone.code}:${m.id}`,
        method: 'pickup',
        label: { ar: m.labelAr, en: m.labelEn },
        amount: Math.round(Number(m.amount) * 100) / 100,
        currency: 'EGP',
        codAllowed: Boolean(m.codAllowed),
        regionCode: null,
        configurationReference: `zone:${zone.code}:p${zone.priority}`,
        ...(m.pickupAddress && m.pickupInstructions
          ? { pickup: { address: m.pickupAddress, instructions: m.pickupInstructions } }
          : {}),
      };
      options.push({ ...base, confirmation: zoneConfirmation(base) });
    }
  }

  if (options.length === 0) {
    return {
      required: true,
      regions: fulfillmentRegions,
      options: [],
      selected: null,
      issue: selection.governorate ? 'UNSUPPORTED_DELIVERY_REGION' : 'NO_APPROVED_FULFILLMENT',
    };
  }

  let selected: CheckoutFulfillmentOption | null = null;
  let issue: CheckoutFulfillment['issue'] = null;

  if (selection.method === 'shipping') {
    if (!regionCode) {
      issue = 'DELIVERY_REGION_REQUIRED';
    } else if (!matchingZone) {
      issue = 'UNSUPPORTED_DELIVERY_REGION';
    } else {
      selected =
        (selection.optionId
          ? options.find((o) => o.method === 'shipping' && o.id === selection.optionId)
          : options.find((o) => o.method === 'shipping')) ?? null;
      if (!selected) issue = 'FULFILLMENT_OPTION_UNAVAILABLE';
    }
  } else if (selection.method === 'pickup') {
    selected =
      (selection.optionId
        ? options.find((o) => o.method === 'pickup' && o.id === selection.optionId)
        : options.find((o) => o.method === 'pickup')) ?? null;
    if (!selected) issue = 'FULFILLMENT_OPTION_UNAVAILABLE';
  } else if (options.length === 1 && options[0].method === 'pickup') {
    selected = options[0];
  } else {
    issue = 'FULFILLMENT_SELECTION_REQUIRED';
  }

  return {
    required: true,
    regions: fulfillmentRegions,
    options,
    selected,
    issue,
  };
}
