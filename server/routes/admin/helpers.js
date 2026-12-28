/**
 * SHARED HELPERS FOR ADMIN DOMAIN ROUTERS
 */
const { isFixedSuperAdminEmail, isSuperAdmin } = require('../../middleware/auth');

function buildSanitizedAuthUser(rawUser, dbUser, { pinVerified = false } = {}) {
  const email = String(dbUser?.Email ?? rawUser?.Email ?? rawUser?.email ?? '').trim();
  const role = String(dbUser?.Role ?? rawUser?.Role ?? rawUser?.role ?? 'admin').trim().toLowerCase();
  const superAdmin = isSuperAdmin({ Email: email, Role: role });
  const fixedSuperAdmin = isFixedSuperAdminEmail(email);
  const userId = Number(dbUser?.UserId ?? rawUser?.UserId ?? rawUser?.userid);

  return {
    id: userId,
    userId,
    UserId: userId,
    fullName: dbUser?.FullName ?? rawUser?.FullName ?? rawUser?.fullname ?? '',
    FullName: dbUser?.FullName ?? rawUser?.FullName ?? rawUser?.fullname ?? '',
    email,
    Email: email,
    avatarUrl: dbUser?.AvatarUrl ?? rawUser?.AvatarUrl ?? rawUser?.avatarurl ?? 'image/anh-clone.jpg',
    AvatarUrl: dbUser?.AvatarUrl ?? rawUser?.AvatarUrl ?? rawUser?.avatarurl ?? 'image/anh-clone.jpg',
    phone: dbUser?.Phone ?? rawUser?.Phone ?? rawUser?.phone ?? '',
    Phone: dbUser?.Phone ?? rawUser?.Phone ?? rawUser?.phone ?? '',
    address: dbUser?.Address ?? rawUser?.Address ?? rawUser?.address ?? '',
    Address: dbUser?.Address ?? rawUser?.Address ?? rawUser?.address ?? '',
    role,
    Role: role,
    is_super_admin: superAdmin,
    isSuperAdmin: superAdmin,
    isFixedSuperAdmin: fixedSuperAdmin,
    pin_verified: role === 'admin' ? Boolean(pinVerified) : false,
    pinVerified: role === 'admin' ? Boolean(pinVerified) : false,
    hasPin: Boolean(rawUser?.admin_pin_hash ?? rawUser?.AdminPinHash ?? dbUser?.HasAdminPin),
    notes: rawUser?.admin_notes ?? rawUser?.AdminNotes ?? dbUser?.AdminNotes ?? '',
    authProvider: dbUser?.AuthProvider ?? rawUser?.AuthProvider ?? rawUser?.authprovider ?? 'local',
    AuthProvider: dbUser?.AuthProvider ?? rawUser?.AuthProvider ?? rawUser?.authprovider ?? 'local',
    isActive: Boolean(dbUser?.IsActive ?? rawUser?.IsActive ?? rawUser?.isactive ?? true),
    createdAt: dbUser?.CreatedAt ?? rawUser?.CreatedAt ?? rawUser?.createdat ?? null
  };
}

function stripMonetaryFieldsFromOrder(ord) {
  if (!ord || typeof ord !== 'object') return ord;
  const copy = { ...ord };
  const monetaryKeys = [
    'total', 'totalAmount', 'subtotal', 'protectorFee', 'discount', 'discountAmount',
    'productPayable', 'shippingFee', 'depositAmount', 'qrTransferAmount',
    'paidToShopAmount', 'remainingProductAmount', 'shippingPayableOnDelivery',
    'payableOnDelivery', 'codAmount', 'spxCodForShop', 'userTotalSpent'
  ];
  for (const key of monetaryKeys) {
    delete copy[key];
  }
  if (copy.customer && typeof copy.customer === 'object') {
    copy.customer = { ...copy.customer };
    delete copy.customer.userTotalSpent;
  }
  if (Array.isArray(copy.items)) {
    const itemMonetaryKeys = [
      'unitPrice', 'UnitPrice', 'lineTotal', 'LineTotal',
      'originalUnitPrice', 'OriginalUnitPrice', 'originalLineTotal', 'OriginalLineTotal',
      'price', 'Price', 'discount', 'Discount', 'total', 'Total'
    ];
    copy.items = copy.items.map((item) => {
      if (!item || typeof item !== 'object') return item;
      const itemCopy = { ...item };
      for (const key of itemMonetaryKeys) {
        delete itemCopy[key];
      }
      return itemCopy;
    });
  }
  return copy;
}

module.exports = { buildSanitizedAuthUser, stripMonetaryFieldsFromOrder };
