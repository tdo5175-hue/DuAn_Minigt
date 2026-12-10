/**
 * ADMIN AUDIT LOG SERVICE ("HỘP ĐEN")
 * - Bất biến: chỉ hỗ trợ INSERT (và truy vấn đọc qua route Super Admin), tuyệt đối không có UPDATE/DELETE.
 */
const db = require('../config/db');
const { isSuperAdmin } = require('../middleware/auth');

function extractClientIp(req) {
  if (!req) return '';
  const forwarded = req.headers && req.headers['x-forwarded-for'];
  if (forwarded) {
    const first = String(forwarded).split(',')[0].trim();
    if (first) return first.slice(0, 100);
  }
  const ip = req.ip || (req.socket && req.socket.remoteAddress) || '';
  return String(ip || '').trim().slice(0, 100);
}

async function resolveActor(req, adminUser) {
  const candidate = adminUser || (req && (req.dbUser || req.user)) || null;
  let adminId = Number(
    candidate && (candidate.UserId ?? candidate.userid ?? candidate.userId ?? candidate.id)
  ) || null;
  let adminEmail = String((candidate && (candidate.Email ?? candidate.email)) || '').trim().toLowerCase();
  let adminName = String((candidate && (candidate.FullName ?? candidate.fullname ?? candidate.fullName ?? candidate.name)) || '').trim();
  let rawRole = String((candidate && (candidate.Role ?? candidate.role)) || 'admin').trim().toLowerCase();

  if (!adminEmail && adminId) {
    try {
      const res = await db.query(
        'SELECT UserId, Email, FullName, Role FROM Users WHERE UserId = @uid LIMIT 1',
        { uid: adminId }
      );
      const row = res.recordset && res.recordset[0];
      if (row) {
        adminId = Number(row.UserId ?? row.userid) || adminId;
        adminEmail = String(row.Email ?? row.email ?? '').trim().toLowerCase();
        if (!adminName) adminName = String(row.FullName ?? row.fullname ?? '').trim();
        rawRole = String(row.Role ?? row.role ?? rawRole).trim().toLowerCase();
      }
    } catch (lookupErr) {
      console.warn('[AUDIT SERVICE] Fallback user lookup failed:', lookupErr.message);
    }
  }

  if (!adminEmail) {
    adminEmail = adminId ? `admin#${adminId}` : 'unknown-admin';
  }

  const adminRole = isSuperAdmin({ Email: adminEmail, Role: rawRole || 'admin' })
    ? 'super_admin'
    : (rawRole === 'admin' ? 'admin' : (rawRole || 'admin'));

  return {
    adminId,
    adminEmail: adminEmail.slice(0, 255),
    adminName: adminName.slice(0, 255),
    adminRole: adminRole.slice(0, 50)
  };
}

async function logAdminAction({
  req = null,
  adminUser = null,
  action,
  targetType = null,
  targetId = null,
  summary = '',
  ipAddress = null
} = {}) {
  try {
    const cleanAction = String(action || '').trim().toUpperCase().slice(0, 100);
    if (!cleanAction) return null;

    const actor = await resolveActor(req, adminUser);
    const cleanTargetType = targetType != null && String(targetType).trim() !== ''
      ? String(targetType).trim().slice(0, 100)
      : null;
    const cleanTargetId = targetId != null && String(targetId).trim() !== ''
      ? String(targetId).trim().slice(0, 120)
      : null;
    const cleanSummary = String(summary || '').trim();
    const cleanIp = ipAddress !== null && ipAddress !== undefined
      ? String(ipAddress).trim().slice(0, 100)
      : extractClientIp(req);

    const res = await db.query(`
      INSERT INTO admin_audit_logs (
        admin_id,
        admin_email,
        admin_name,
        admin_role,
        action,
        target_type,
        target_id,
        summary,
        ip_address
      )
      VALUES (
        @adminId,
        @adminEmail,
        @adminName,
        @adminRole,
        @action,
        @targetType,
        @targetId,
        @summary,
        @ipAddress
      )
      RETURNING id, created_at
    `, {
      adminId: actor.adminId,
      adminEmail: actor.adminEmail,
      adminName: actor.adminName,
      adminRole: actor.adminRole,
      action: cleanAction,
      targetType: cleanTargetType,
      targetId: cleanTargetId,
      summary: cleanSummary,
      ipAddress: cleanIp || null
    });

    return (res.recordset && res.recordset[0]) || null;
  } catch (err) {
    console.warn('[AUDIT SERVICE] Failed to write admin_audit_logs:', err.message);
    return null;
  }
}

module.exports = {
  extractClientIp,
  logAdminAction
};
