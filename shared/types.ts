export interface DeliveryZone {
  label: string;
  fee: number;
}

export interface VendorPublic {
  id: string;
  slug: string;
  name: string;
  whatsapp_number: string;
  accent_color: string;
  logo_url: string | null;
  delivery_zones: DeliveryZone[];
  bank_details: string;
  order_notes_placeholder: string;
  created_at: string;
}

export interface Product {
  id: string;
  vendor_id: string;
  name: string;
  category: string;
  price_ngn: number;
  image_url: string | null;
  in_stock: boolean;
  sort_order: number;
  created_at: string;
}

export type OrderStatus = 'pending' | 'paid' | 'delivered' | 'cancelled';

export interface OrderItemSnapshot {
  productId: string;
  name: string;
  qty: number;
  unitPrice: number;
}

export interface Order {
  id: string;
  order_code: string;
  vendor_id: string;
  customer_name: string;
  customer_phone: string;
  delivery_zone: string;
  delivery_address: string;
  order_notes: string | null;
  delivery_fee: number;
  subtotal: number;
  total: number;
  items: OrderItemSnapshot[];
  status: OrderStatus;
  created_at: string;
}

export interface StoreResponse {
  vendor: VendorPublic;
  products: Product[];
}

export interface CreateOrderItemInput {
  productId: string;
  qty: number;
}

export interface CreateOrderRequest {
  customerName: string;
  customerPhone: string;
  deliveryZone: string;
  deliveryAddress: string;
  orderNotes?: string;
  items: CreateOrderItemInput[];
}

export interface CreateOrderResponse {
  orderCode: string;
  total: number;
  whatsappUrl: string;
  formattedSummary: string;
}

export type OrderStatusFilter = 'all' | OrderStatus;

export interface AdminOrdersStats {
  ordersToday: number;
  pendingCount: number;
  paidRevenueToday: number;
}

export interface AdminOrdersResponse {
  stats: AdminOrdersStats;
  orders: Order[];
  hasMore?: boolean;
}

export interface UpdateOrderStatusRequest {
  status: OrderStatus;
}

export interface AdminOrderMutationResponse {
  order: Order;
  stats: AdminOrdersStats | null;
}

export interface AdminLoginRequest {
  pin: string;
}

export interface AdminSessionResponse {
  vendor: VendorPublic;
}

export interface CreateProductRequest {
  name: string;
  category: string;
  price_ngn: number;
  image_url?: string | null;
  in_stock?: boolean;
  sort_order?: number;
}

export type UpdateProductRequest = Partial<CreateProductRequest>;

export interface AdminProductsResponse {
  products: Product[];
}

export interface AdminProductResponse {
  product: Product;
}

export interface AdminDeleteProductResponse {
  deletedId: string;
}

export interface AdminUploadResponse {
  imageUrl: string;
}

export interface UpdateVendorSettingsRequest {
  name?: string;
  whatsapp_number?: string;
  accent_color?: string;
  logo_url?: string | null;
  delivery_zones?: DeliveryZone[];
  bank_details?: string;
  order_notes_placeholder?: string;
}

export interface AdminSettingsResponse {
  vendor: VendorPublic;
}

export interface ApiValidationIssue {
  path: string;
  message: string;
}

export interface ApiErrorResponse {
  error: string;
  code?: string;
  details?: unknown;
}
