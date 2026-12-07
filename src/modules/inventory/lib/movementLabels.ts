export type InventoryMovementKind = 'opening' | 'adjustment' | 'allocation' | 'cancellation' | 'return';

export const INVENTORY_MOVEMENT_LABELS: Record<InventoryMovementKind, { en: string; ar: string }> = {
  opening: { en: 'Opening balance', ar: 'الرصيد الافتتاحي' },
  adjustment: { en: 'Adjustment', ar: 'تسوية المخزون' },
  allocation: { en: 'Order allocation', ar: 'تخصيص للطلب' },
  cancellation: { en: 'Cancellation', ar: 'إلغاء الطلب' },
  return: { en: 'Sellable return', ar: 'مرتجع صالح للبيع' },
};
