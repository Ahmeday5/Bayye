// نماذج وحدة طلبات (Talabat) — مطابقة لاستجابات api/TalabatAdmin و api/Dashboard/talabat (camelCase)
// أنواع المحلات بقت أقسام ديناميكية (MainCategory / SubCategory) — ممنوع تثبيت أي id أو اسم في الكود.

export type OrderStatus =
  | 'Pending'
  | 'Accepted'
  | 'Preparing'
  /** المحل خلّص التجهيز والطلب مستني المندوب يستلمه */
  | 'ReadyForPickup'
  | 'OutForDelivery'
  | 'Delivered'
  | 'Cancelled'
  | 'Rejected';

/** WalletAndCash = جزء من المحفظة (walletAmount) والباقي كاش عند الاستلام (cashToCollect) */
export type PaymentMethod = 'CashOnDelivery' | 'Wallet' | 'WalletAndCash';

export interface ApiResponse<T> {
  message: string;
  data: T;
}

export interface MessageResponse {
  message: string;
}

export interface PagedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export interface VendorDto {
  id: number;
  fullName: string;
  phoneNumber: string;
  email?: string;
  isActive: boolean;
  createdAt: string;
  storesCount: number;
  token?: string;
}

// ---------------- Categories (الأقسام) ----------------

export interface SubCategoryRefDto {
  id: number;
  nameAr: string;
  nameEn: string;
}

export interface SubCategoryDto {
  id: number;
  mainCategoryId: number;
  nameAr: string;
  nameEn: string;
  imageUrl?: string;
  sortOrder: number;
  isActive: boolean;
  /** في endpoints الأدمن فقط */
  storesCount?: number;
}

export interface MainCategoryDto {
  id: number;
  nameAr: string;
  nameEn: string;
  imageUrl?: string;
  sortOrder: number;
  isActive: boolean;
  /** فورم المنتج: قسم بيانات الأكل */
  hasFoodDetails: boolean;
  /** فورم المنتج: قسم بيانات المنتجات (ماركة/وحدة/باركود) */
  hasRetailDetails: boolean;
  /** فورم المنتج: قسم بيانات الأدوية */
  hasPharmacyDetails: boolean;
  /** المنتجات ليها مخزون و StockQuantity مطلوب */
  trackStock: boolean;
  /** في endpoints الأدمن فقط */
  storesCount?: number;
  subCategories: SubCategoryDto[];
}

/** حقول فورم القسم الرئيسي (multipart) — Image اختياري؛ في التعديل لو مش متبعت الصورة الحالية بتفضل */
export interface MainCategoryForm {
  nameAr: string;
  nameEn: string;
  sortOrder: number;
  isActive: boolean;
  hasFoodDetails: boolean;
  hasRetailDetails: boolean;
  hasPharmacyDetails: boolean;
  trackStock: boolean;
  image?: File | null;
}

export interface SubCategoryForm {
  nameAr: string;
  nameEn: string;
  sortOrder: number;
  isActive: boolean;
  image?: File | null;
}

export interface StoresByCategoryDto {
  mainCategoryId: number;
  nameAr: string;
  storesCount: number;
}

// ---------------- Banners (البانرات) ----------------

export interface BannerDto {
  id: number;
  title: string;
  imageUrl: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
}

/** Image مطلوب في الإنشاء، واختياري في التعديل (لو مش متبعت الصورة الحالية بتفضل) */
export interface BannerForm {
  title: string;
  sortOrder: number;
  isActive: boolean;
  image?: File | null;
}

// ---------------- Stores ----------------

export interface StoreDto {
  id: number;
  vendorId: number;
  vendorName?: string;
  mainCategoryId: number;
  mainCategoryName?: string;
  subCategories: SubCategoryRefDto[];
  name: string;
  description?: string;
  logoUrl?: string;
  coverUrl?: string;
  isActive: boolean;
  isApproved: boolean;
  createdAt: string;
  branchesCount: number;
}

export interface BranchDto {
  id: number;
  storeId: number;
  name: string;
  address: string;
  phoneNumber?: string;
  latitude: number;
  longitude: number;
  deliveryRadiusKm: number;
  baseDeliveryFee: number;
  deliveryFeePerKm: number;
  freeDeliveryThreshold?: number | null;
  minimumOrderAmount: number;
  estimatedDeliveryMinutes: number;
  openingTime?: string | null;
  closingTime?: string | null;
  isOpen: boolean;
  isActive: boolean;
}

export interface StoreDetailsDto {
  store: StoreDto;
  branches: BranchDto[];
}

export interface OrderItemDto {
  id: number;
  productId: number;
  productName: string;
  productImageUrl?: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  notes?: string;
}

export interface OrderDto {
  id: number;
  storeId: number;
  storeName: string;
  storeLogoUrl?: string;
  branchId: number;
  branchName: string;
  mainCategoryId: number;
  mainCategoryName?: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  deliveryAddress: string;
  deliveryLatitude: number;
  deliveryLongitude: number;
  distanceKm: number;
  subTotal: number;
  deliveryFee: number;
  total: number;
  notes?: string;
  prescriptionImageUrl?: string;
  cancellationReason?: string;
  createdAt: string;
  updatedAt?: string;
  /** عميل طلبات (TalabatClient) — نوع حساب منفصل عن مشتري بيّاع */
  clientId: number;
  clientName?: string;
  clientPhone?: string;
  items: OrderItemDto[];
  // ---- التوصيل بالمناديب ----
  branchAddress?: string;
  branchPhone?: string;
  branchLatitude: number;
  branchLongitude: number;
  /** null = مفيش مندوب ماسك الطلب لسه (أو المحل بيوصّل بنفسه) */
  driver?: OrderDriverDto | null;
  // ---- أوقات دورة الطلب (UTC) ----
  acceptedAt?: string | null;
  /** المحل علّم الطلب "جاهز للاستلام" */
  readyAt?: string | null;
  assignedAt?: string | null;
  pickedUpAt?: string | null;
  deliveredAt?: string | null;
  // ---- الدفع ----
  /** المدفوع من محفظة العميل */
  walletAmount?: number;
  /** المطلوب تحصيله كاش من العميل عند الاستلام */
  cashToCollect?: number;
  // ---- تقييم العميل للمندوب ----
  driverRating?: number | null;
  driverRatingComment?: string | null;
  // ---- الدليفري الحر (للأدمن بس) ----
  /** الطلب اتبعت للدليفري الحر ومحدش قبله لفترة طويلة */
  isStuck?: boolean;
  /** ربح الدليفري الحر = رسوم التوصيل − عمولة المنصة */
  driverEarning?: number | null;
  platformDeliveryCommission?: number | null;
}

// ---------------- Drivers (المناديب) ----------------

export interface DriverDto {
  id: number;
  vendorId: number;
  vendorName?: string;
  fullName: string;
  phoneNumber: string;
  vehicleType?: string;
  vehiclePlate?: string;
  imageUrl?: string;
  /** صاحب المحل (أو الأدمن) بيوقفه أو يفعّله */
  isActive: boolean;
  /** المندوب بيتحكم فيه من الأبلكيشن — للعرض فقط */
  isAvailable: boolean;
  latitude?: number;
  longitude?: number;
  locationUpdatedAt?: string;
  createdAt: string;
  lastLoginAt?: string;
  /** الطلبات اللي معاه دلوقتي */
  activeOrdersCount?: number;
}

/** نوعين مناديب منفصلين تمامًا: مندوب المحل (صاحب المحل بيضيفه) والدليفري الحر (بيسجّل من الأبلكيشن والأدمن بيوافق عليه) */
export type DriverType = 'Vendor' | 'Freelance';

export interface OrderDriverDto {
  /** id المندوب حسب نوعه (DriverDto.id أو FreelanceDriverDto.id) */
  id: number;
  /** السيرفرات القديمة مش بتبعته — غيابه معناه Vendor */
  driverType?: DriverType;
  fullName: string;
  phoneNumber: string;
  imageUrl?: string;
  vehicleType?: string;
  vehiclePlate?: string;
  latitude?: number;
  longitude?: number;
  locationUpdatedAt?: string;
}

export interface DriverFilters {
  vendorId?: number | null;
  isActive?: boolean | null;
  isAvailable?: boolean | null;
  search?: string;
  page?: number;
  pageSize?: number;
}

// ---------------- Freelance drivers (الدليفري الحر) ----------------

export type FreelanceDriverStatus = 'Pending' | 'Approved' | 'Rejected' | 'Suspended';

/** مستندات التسجيل — كلها URLs كاملة (أي واحد ممكن يبقى فاضي لو لسه ما اترفعش) */
export interface FreelanceDriverDocumentsDto {
  vehicleImageUrl?: string | null;
  nationalIdFrontUrl?: string | null;
  nationalIdBackUrl?: string | null;
  drivingLicenseUrl?: string | null;
  vehicleLicenseFrontUrl?: string | null;
  vehicleLicenseBackUrl?: string | null;
}

export interface FreelanceDriverDto {
  id: number;
  fullName: string;
  phoneNumber: string;
  nationalId?: string;
  vehicleType?: string;
  vehiclePlate?: string;
  /** الصورة الشخصية */
  imageUrl?: string | null;
  status: FreelanceDriverStatus;
  /** سبب الرفض / الإيقاف */
  statusReason?: string | null;
  reviewedAt?: string | null;
  /** الدليفري بيتحكم فيه من الأبلكيشن — للعرض فقط */
  isAvailable: boolean;
  latitude?: number | null;
  longitude?: number | null;
  locationUpdatedAt?: string | null;
  createdAt: string;
  lastLoginAt?: string | null;
  activeOrdersCount: number;
  /** موجب = المنصة عليها فلوس للدليفري ، سالب = الدليفري معاه فلوس للمنصة */
  balance: number;
  /** null لو لسه مفيش تقييمات */
  averageRating?: number | null;
  ratingsCount: number;
  /** null في القائمة — بييجي في التفاصيل بس */
  documents?: FreelanceDriverDocumentsDto | null;
}

/** GET freelanceDrivers/{id} — الدليفري (مع documents) + عدد الطلبات اللي وصّلها */
export interface FreelanceDriverDetailsDto {
  driver: FreelanceDriverDto;
  deliveredOrdersCount: number;
}

/** owes = عليه فلوس للمنصة ، owed = المنصة عليها فلوس له */
export type FreelanceBalanceFilter = 'owes' | 'owed';

export interface FreelanceDriverFilters {
  status?: FreelanceDriverStatus | '';
  isAvailable?: boolean | null;
  search?: string;
  balance?: FreelanceBalanceFilter | '';
  page?: number;
  pageSize?: number;
}

// ---------------- حساب الدليفري الحر (المحفظة) ----------------

/**
 * DeliveryEarning (+) و CashCollected (−) بيتسجلوا أوتوماتيك مع كل طلب.
 * CashReceived (+) / Payout (−) / Adjustment (±) بيسجلهم الأدمن كتسوية.
 */
export type FreelanceTransactionType = 'DeliveryEarning' | 'CashCollected' | 'CashReceived' | 'Payout' | 'Adjustment';

/** الأنواع اللي الأدمن يقدر يسجلها يدوي */
export type SettlementType = Extract<FreelanceTransactionType, 'CashReceived' | 'Payout' | 'Adjustment'>;

export interface FreelanceTransactionDto {
  id: number;
  orderId?: number | null;
  type: FreelanceTransactionType;
  /** بإشارته: موجب = للدليفري ، سالب = عليه */
  amount: number;
  balanceAfter: number;
  note?: string | null;
  createdAt: string;
}

export interface FreelanceWalletDto {
  balance: number;
  transactions: PagedResult<FreelanceTransactionDto>;
}

export interface SettlementRequest {
  type: SettlementType;
  /** CashReceived / Payout: موجب دايمًا — Adjustment: موجب أو سالب */
  amount: number;
  /** إجبارية في Adjustment */
  note?: string;
}

export interface SettlementResultDto {
  balance: number;
}

export interface FreelanceRatingDto {
  orderId: number;
  /** 1 – 5 */
  rating: number;
  comment?: string | null;
  ratedAt: string;
  clientName?: string | null;
}

// ---------------- تدخّل الأدمن في الطلبات ----------------

/** null = شيل الدليفري الحالي والطلب يرجع يتبعت للكل */
export interface AssignFreelanceDriverRequest {
  freelanceDriverId: number | null;
}

export interface CancelOrderRequest {
  reason: string;
}

export interface TalabatAdminStatsDto {
  vendorsCount: number;
  pendingVendors: number;
  storesCount: number;
  pendingStores: number;
  storesByCategory: StoresByCategoryDto[];
  todayOrders: number;
  monthOrders: number;
  monthRevenue: number;
  clientsCount: number;
  newClientsThisMonth: number;
  /** دليفري حر مستني موافقة الأدمن */
  pendingFreelanceDrivers: number;
  approvedFreelanceDrivers: number;
  /** طلبات اتبعتت للدليفري الحر ومحدش قبلها بعد إعادة الإرسال */
  stuckOrders: number;
  /** كاش مع الدليفري الحر لازم يرجع للمنصة */
  cashHeldByFreelanceDrivers: number;
  /** مستحقات للدليفري الحر على المنصة */
  owedToFreelanceDrivers: number;
}

// ---------------- إعدادات المنصة: تسعير الدليفري الحر ----------------

/**
 * تسعير توصيل الدليفري الحر — تسعير مركزي بيتحكم فيه الأدمن للطلبات اللي
 * بيوصّلها دليفري حر (محلات معندهاش مناديب خاصة)، بالإضافة لعمولة المنصة من التوصيل.
 * معادلة الباك-إند: لو إجمالي الطلب ≥ حد التوصيل المجاني ⇒ التوصيل = 0،
 * غير كده ⇒ freelanceBaseDeliveryFee + (freelanceDeliveryFeePerKm × المسافة بالكيلو).
 */
export interface PlatformSettingsDto {
  /** سعر التوصيل الأساسي (جنيه) */
  freelanceBaseDeliveryFee: number;
  /** سعر الكيلو (جنيه/كم) */
  freelanceDeliveryFeePerKm: number;
  /** توصيل مجاني فوق مبلغ (null = مفيش توصيل مجاني) */
  freelanceFreeDeliveryThreshold: number | null;
  /** نسبة عمولة المنصة من التوصيل (%) */
  freelanceCommissionPercent: number;
  /** آخر تعديل (ISO datetime) أو null لو لسه متسجّلتش */
  updatedAt: string | null;
}

/** الحقول اللي بتتبعت للباك-إند عند الحفظ (التهريشولد ينفع null) */
export interface PlatformSettingsForm {
  freelanceBaseDeliveryFee: number;
  freelanceDeliveryFeePerKm: number;
  freelanceFreeDeliveryThreshold: number | null;
  freelanceCommissionPercent: number;
}

export interface VendorFilters {
  isActive?: boolean | null;
  search?: string;
  page?: number;
  pageSize?: number;
}

export interface StoreFilters {
  mainCategoryId?: number | null;
  subCategoryId?: number | null;
  isApproved?: boolean | null;
  vendorId?: number | null;
  search?: string;
  page?: number;
  pageSize?: number;
}

export interface OrderFilters {
  mainCategoryId?: number | null;
  status?: OrderStatus | '';
  storeId?: number | null;
  driverId?: number | null;
  freelanceDriverId?: number | null;
  from?: string; // yyyy-MM-dd
  to?: string; // yyyy-MM-dd (حصري)
  page?: number;
  pageSize?: number;
}

// ---------------- Clients (عملاء طلبات) ----------------

export interface AdminClientDto {
  id: number;
  fullName: string;
  phoneNumber: string;
  email?: string;
  walletBalance: number;
  isActive: boolean;
  createdAt: string;
  lastLoginAt?: string;
  ordersCount: number;
}

export interface ClientDto {
  id: number;
  fullName: string;
  phoneNumber: string;
  email?: string;
  walletBalance: number;
  isActive: boolean;
  createdAt: string;
}

export interface AddressDto {
  id: number;
  label: string;
  addressLine: string;
  building?: string;
  floor?: string;
  apartment?: string;
  landmark?: string;
  phoneNumber?: string;
  latitude: number;
  longitude: number;
  isDefault: boolean;
  fullAddress: string;
}

export interface ClientDetailsDto {
  client: ClientDto;
  lastLoginAt?: string;
  ordersCount: number;
  totalSpent: number;
  addresses: AddressDto[];
}

export type WalletTransactionType = 'TopUp' | 'OrderPayment' | 'Refund' | 'Adjustment';

export interface WalletTransactionDto {
  id: number;
  type: WalletTransactionType;
  /** موجب = إضافة للرصيد، سالب = خصم */
  amount: number;
  balanceAfter: number;
  orderId?: number;
  note?: string;
  createdAt: string;
}

// ---------------- محفظة عملاء طلبات (Order Dashboard — api/Dashboard/talabatClients) ----------------

/** نتيجة البحث (أول 20) */
export interface TalabatClientSearchItemDto {
  id: number;
  fullName: string;
  phoneNumber: string;
  email?: string | null;
  isActive: boolean;
  walletBalance: number;
  createdAt: string;
}

export interface ClientWalletDto {
  id: number;
  fullName: string;
  phoneNumber: string;
  balance: number;
  transactions: PagedResult<WalletTransactionDto>;
}

export interface WalletAdjustRequest {
  /** موجب = شحن، سالب = خصم (صفر مرفوض) — المدى ±WALLET_ADJUST_LIMIT */
  amount: number;
  note?: string;
}

export interface WalletAdjustResultDto {
  id: number;
  walletBalance: number;
  transaction: WalletTransactionDto;
}

export interface ClientFilters {
  isActive?: boolean | null;
  search?: string;
  page?: number;
  pageSize?: number;
}
