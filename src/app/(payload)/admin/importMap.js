import { VariantOptionsSelector as VariantOptionsSelector_b91672ccd6e8b071c11142ab941fedfb } from '@payloadcms/plugin-ecommerce/rsc'
import { PriceCell as PriceCell_e27bf7b8cc50640dcdd584767b8eac3c } from '@payloadcms/plugin-ecommerce/client'
import { PriceInput as PriceInput_b91672ccd6e8b071c11142ab941fedfb } from '@payloadcms/plugin-ecommerce/rsc'
import { OrderLifecycleControls as OrderLifecycleControls_087b0f4fd53887f23fd9abac3f9bfa53 } from '@/modules/orders/admin/OrderLifecycleControls'
import { CodOrderControls as CodOrderControls_e5394e83f393073866cbe304838ae714 } from '@/modules/payments/admin/CodOrderControls'
import { CodQueues as CodQueues_93a3a00b526882101acf76850f49c146 } from '@/modules/payments/admin/CodQueues'
import { AdminNav as AdminNav_986d3372cdfaa6a751642b32b7c35d5d } from '@/modules/admin/components/AdminNav'
import { AdminHeader as AdminHeader_c4ab38d941624cbaf83e7fb1314bc89e } from '@/modules/admin/components/AdminHeader'
import { DashboardView as DashboardView_b9b4a7dc4363bdc4e8eab44fd4abfac2 } from '@/modules/admin/views/DashboardView'
import { OrdersOpsView as OrdersOpsView_c1fe219c5b37e8a3b7d298a794ecc924 } from '@/modules/admin/views/OrdersOpsView'
import { ServiceJobsOpsView as ServiceJobsOpsView_c16009cdc6fc3e5bf1d6e2fef9157ef9 } from '@/modules/admin/views/ServiceJobsOpsView'
import { ProductsOpsView as ProductsOpsView_1b9f805449cdc7ce67680013f4e5ab20 } from '@/modules/admin/views/ProductsOpsView'
import { PostsOpsView as PostsOpsView_3350f08e64b07f5d4a0d204840630b27 } from '@/modules/admin/views/PostsOpsView'
import { FinanceOpsView as FinanceOpsView_2e344ada4bf1bab070344d5e182d4362 } from '@/modules/admin/views/FinanceOpsView'
import { CollectionCards as CollectionCards_f9c02e79a4aed9a3924487c0cd4cafb1 } from '@payloadcms/next/rsc'

/** @type import('payload').ImportMap */
export const importMap = {
  "@payloadcms/plugin-ecommerce/rsc#VariantOptionsSelector": VariantOptionsSelector_b91672ccd6e8b071c11142ab941fedfb,
  "@payloadcms/plugin-ecommerce/client#PriceCell": PriceCell_e27bf7b8cc50640dcdd584767b8eac3c,
  "@payloadcms/plugin-ecommerce/rsc#PriceInput": PriceInput_b91672ccd6e8b071c11142ab941fedfb,
  "@/modules/orders/admin/OrderLifecycleControls#OrderLifecycleControls": OrderLifecycleControls_087b0f4fd53887f23fd9abac3f9bfa53,
  "@/modules/payments/admin/CodOrderControls#CodOrderControls": CodOrderControls_e5394e83f393073866cbe304838ae714,
  "@/modules/payments/admin/CodQueues#CodQueues": CodQueues_93a3a00b526882101acf76850f49c146,
  "@/modules/admin/components/AdminNav#AdminNav": AdminNav_986d3372cdfaa6a751642b32b7c35d5d,
  "@/modules/admin/components/AdminHeader#AdminHeader": AdminHeader_c4ab38d941624cbaf83e7fb1314bc89e,
  "@/modules/admin/views/DashboardView#DashboardView": DashboardView_b9b4a7dc4363bdc4e8eab44fd4abfac2,
  "@/modules/admin/views/OrdersOpsView#OrdersOpsView": OrdersOpsView_c1fe219c5b37e8a3b7d298a794ecc924,
  "@/modules/admin/views/ServiceJobsOpsView#ServiceJobsOpsView": ServiceJobsOpsView_c16009cdc6fc3e5bf1d6e2fef9157ef9,
  "@/modules/admin/views/ProductsOpsView#ProductsOpsView": ProductsOpsView_1b9f805449cdc7ce67680013f4e5ab20,
  "@/modules/admin/views/PostsOpsView#PostsOpsView": PostsOpsView_3350f08e64b07f5d4a0d204840630b27,
  "@/modules/admin/views/FinanceOpsView#FinanceOpsView": FinanceOpsView_2e344ada4bf1bab070344d5e182d4362,
  "@payloadcms/next/rsc#CollectionCards": CollectionCards_f9c02e79a4aed9a3924487c0cd4cafb1
}
