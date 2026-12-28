/**
 * CHAT ROUTES (/api/chat) — HYBRID AI SUPPORT CONSOLE v4
 * - Non-blocking AI: Bé Bot luôn trả lời ngay cả khi khách đang có câu hỏi khó chờ Admin giải đáp
 * - Lưu trữ đầy đủ câu hỏi chưa hiểu + ngữ cảnh các tin nhắn trước đó (context_snapshot)
 * - Chống gửi lặp tin nhắn (anti-duplicate 2s guard)
 * - Cho phép Admin trả lời trích dẫn trực tiếp vào từng câu hỏi cụ thể (reply_to_message_id / reply_to_preview)
 */
const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { optionalAuth, authenticate, requireAdmin, requirePinVerified } = require('../middleware/auth');
const { ok, badRequest, notFound } = require('../utils/http');
const aiChatService = require('../services/aiChatService');
const auditService = require('../services/auditService');
const notificationService = require('../services/notificationService');
const mailService = require('../services/mailService');

// Upsert 1 unread Admin bell notification per chat conversation (avoids flooding bell on multi-line messages)
async function notifyAdminChatAttention({ conversationId, customerName, customerPhone, customerEmail, message, isEscalated = false }) {
  try {
    await notificationService.ensureNotificationSchema();
    const cidStr = String(conversationId);
    const preview = String(message || '').trim().slice(0, 160);
    const custName = String(customerName || 'Khách vãng lai').trim();
    const title = isEscalated ? 'Khách yêu cầu Admin hỗ trợ' : 'Tin nhắn mới từ khách hàng';
    const titleEn = isEscalated ? 'Customer Escalation' : 'New Customer Chat';
    const msgBody = `${custName}: "${preview}"`;
    const meta = {
      conversationId: Number(conversationId),
      customerName: custName,
      phone: customerPhone || '',
      email: customerEmail || '',
      preview,
      isEscalated: Boolean(isEscalated)
    };

    const existing = await db.query(`
      SELECT id FROM notifications
      WHERE audience = 'admin'
        AND event_type = 'CHAT_NEEDS_ADMIN'
        AND is_read = FALSE
        AND metadata->>'conversationId' = @cidStr
      ORDER BY id DESC
      LIMIT 1
    `, { cidStr });

    if (existing.recordset && existing.recordset.length > 0) {
      await db.query(`
        UPDATE notifications
        SET title = @title,
            message = @msg,
            title_en = @titleEn,
            message_en = @msg,
            metadata = CAST(@meta AS JSONB),
            created_at = NOW()
        WHERE id = @id
      `, {
        id: Number(existing.recordset[0].id),
        title,
        msg: msgBody,
        titleEn,
        meta: JSON.stringify(meta)
      });
    } else {
      await notificationService.createNotification({
        audience: 'admin',
        eventType: 'CHAT_NEEDS_ADMIN',
        title,
        message: msgBody,
        titleEn,
        messageEn: msgBody,
        metadata: meta
      });
    }

    // Fire-and-forget email alert (throttled to max 1 email / 10 mins per conversation)
    mailService.sendAdminChatAlertEmail({
      conversationId,
      customerName: custName,
      customerPhone,
      customerEmail,
      message: preview
    }).catch(() => {});
  } catch (err) {
    console.warn('[CHAT ADMIN NOTIF]:', err.message);
  }
}

async function markAdminChatNotifRead(conversationId) {
  try {
    await notificationService.ensureNotificationSchema();
    await db.query(`
      UPDATE notifications
      SET is_read = TRUE, read_at = NOW()
      WHERE audience = 'admin'
        AND event_type = 'CHAT_NEEDS_ADMIN'
        AND is_read = FALSE
        AND metadata->>'conversationId' = @cidStr
    `, { cidStr: String(conversationId) });
  } catch (_) {}
}

// =====================================================================
// KHỞI TẠO / ĐỒNG BỘ LƯỢC ĐỒ BẢNG CHAT TỰ ĐỘNG (IDEMPOTENT SCHEMA)
// =====================================================================
let schemaReadyPromise = null;

function ensureChatSchema() {
  if (!db.shouldRunRuntimeDdl()) return Promise.resolve();
  if (!schemaReadyPromise) {
    schemaReadyPromise = (async () => {
      try {
        await db.query(`
          ALTER TABLE chat_conversations
            ADD COLUMN IF NOT EXISTS customer_phone VARCHAR(40),
            ADD COLUMN IF NOT EXISTS pending_admin_count INT DEFAULT 0,
            ADD COLUMN IF NOT EXISTS last_escalated_at TIMESTAMP,
            ADD COLUMN IF NOT EXISTS last_escalated_question TEXT,
            ADD COLUMN IF NOT EXISTS is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
            ADD COLUMN IF NOT EXISTS pinned_at TIMESTAMP NULL,
            ADD COLUMN IF NOT EXISTS pinned_by INTEGER NULL;
        `);
        await db.query(`
          ALTER TABLE chat_messages
            ADD COLUMN IF NOT EXISTS needs_admin_reply BOOLEAN DEFAULT FALSE,
            ADD COLUMN IF NOT EXISTS escalation_resolved BOOLEAN DEFAULT FALSE,
            ADD COLUMN IF NOT EXISTS escalation_reason VARCHAR(60),
            ADD COLUMN IF NOT EXISTS context_snapshot JSONB,
            ADD COLUMN IF NOT EXISTS reply_to_message_id INT,
            ADD COLUMN IF NOT EXISTS reply_to_preview TEXT;
        `);
        await db.query(`
          CREATE INDEX IF NOT EXISTS idx_chat_conv_session ON chat_conversations(session_id);
          CREATE INDEX IF NOT EXISTS idx_chat_conv_user_id ON chat_conversations(user_id);
          CREATE INDEX IF NOT EXISTS idx_chat_conv_status ON chat_conversations(status, updated_at);
          CREATE INDEX IF NOT EXISTS idx_chat_conv_guest_prune ON chat_conversations(user_id, is_pinned, created_at);
          CREATE INDEX IF NOT EXISTS idx_chat_msg_conv_id ON chat_messages(conversation_id, id);
        `);
        pruneExpiredGuestConversations().catch(() => {});
      } catch (err) {
        schemaReadyPromise = null;
        console.warn('[CHAT SCHEMA INIT]:', err.message);
      }
    })();
  }
  return schemaReadyPromise;
}

// =====================================================================
// CƠ CHẾ DỌN DẸP TỰ ĐỘNG CHAT VÃNG LAI > 7 NGÀY (KHÔNG XÓA ĐÃ GHIM / ĐÃ ĐĂNG NHẬP)
// =====================================================================
let _lastGuestChatPruneAt = 0;
let _guestPruneInFlight = null;
const PRUNE_THROTTLE_MS = 60 * 60 * 1000; // 60 phút / lần trên mỗi instance (chạy nền không chặn request)

async function pruneExpiredGuestConversations({ force = false } = {}) {
  if (_guestPruneInFlight) return _guestPruneInFlight;
  const now = Date.now();
  if (!force && (now - _lastGuestChatPruneAt) < PRUNE_THROTTLE_MS) {
    return 0;
  }

  _guestPruneInFlight = (async () => {
    try {
      _lastGuestChatPruneAt = Date.now();
      const deletedCount = await db.withTransaction(async (q) => {
        await q(`
          DELETE FROM chat_messages
          WHERE conversation_id IN (
            SELECT id
            FROM chat_conversations
            WHERE user_id IS NULL
              AND COALESCE(is_pinned, FALSE) = FALSE
              AND created_at < NOW() - INTERVAL '7 days'
          )
        `);
        const delConvRes = await q(`
          DELETE FROM chat_conversations
          WHERE user_id IS NULL
            AND COALESCE(is_pinned, FALSE) = FALSE
            AND created_at < NOW() - INTERVAL '7 days'
          RETURNING id
        `);
        return (delConvRes.recordset || []).length;
      });
      if (deletedCount > 0) {
        console.log(`[CHAT RETENTION] Đã tự động xóa ${deletedCount} phiên chat khách vãng lai chưa ghim quá 7 ngày.`);
      }
      return deletedCount;
    } catch (err) {
      console.warn('[PRUNE GUEST CHAT]:', err.message);
      return 0;
    } finally {
      _guestPruneInFlight = null;
    }
  })();

  return _guestPruneInFlight;
}

// Bộ nhớ chống gửi đúp tức thời theo phiên (bắt cả 2 request song song cách nhau vài mili-giây)
const sessionDedupLocks = new Map();

async function getPendingAdminCount(convId) {
  const r = await db.query(`
    SELECT COUNT(*)::int AS cnt
    FROM chat_messages
    WHERE conversation_id = @cid
      AND sender_type = 'user'
      AND COALESCE(needs_admin_reply, FALSE) = TRUE
      AND COALESCE(escalation_resolved, FALSE) = FALSE
  `, { cid: convId });
  return Number(r.recordset?.[0]?.cnt || 0);
}

/**
 * Hợp nhất & định danh duy nhất 1 cuộc hội thoại xuyên suốt mọi thiết bị (Laptop <-> Điện thoại) cho tài khoản đăng nhập
 */
function formatVnShortStamp(dateObj = new Date()) {
  const vn = new Date(dateObj.getTime() + 7 * 60 * 60 * 1000);
  const hh = String(vn.getUTCHours()).padStart(2, '0');
  const mi = String(vn.getUTCMinutes()).padStart(2, '0');
  const dd = String(vn.getUTCDate()).padStart(2, '0');
  const mm = String(vn.getUTCMonth() + 1).padStart(2, '0');
  return `${hh}:${mi} ${dd}/${mm}`;
}

async function mergeGuestConversationIntoTarget({ targetConv, guestConv, uid, name, email, phone, insertDivider = true }) {
  if (!targetConv || !guestConv || Number(targetConv.id) === Number(guestConv.id)) {
    return { merged: false, movedCount: 0, conv: targetConv };
  }

  return db.withTransaction(async (q) => {
    const statRes = await q(`
      SELECT COUNT(*)::int AS cnt
      FROM chat_messages
      WHERE conversation_id = @gid
    `, { gid: guestConv.id });
    const movedCount = Number(statRes.recordset?.[0]?.cnt || 0);

    if (movedCount === 0) {
      await q(`DELETE FROM chat_conversations WHERE id = @gid AND user_id IS NULL`, { gid: guestConv.id });
      return { merged: false, movedCount: 0, conv: targetConv };
    }

    if (insertDivider) {
      const tsRes = await q(`
        SELECT COALESCE(
          (SELECT MIN(created_at) FROM chat_messages WHERE conversation_id = @gid) <=
          (SELECT MAX(created_at) FROM chat_messages WHERE conversation_id = @tid),
          FALSE
        ) AS append_tail
      `, { gid: guestConv.id, tid: targetConv.id });
      const needsAppendAtTail = Boolean(tsRes.recordset?.[0]?.append_tail);
      const dividerText = `Đã gộp phiên trò chuyện khách vãng lai (${movedCount} tin nhắn) lúc ${formatVnShortStamp(new Date())}`;

      if (needsAppendAtTail) {
        await q(`
          INSERT INTO chat_messages (conversation_id, sender_type, sender_name, message, is_escalation, created_at)
          VALUES (
            @tid,
            'system',
            'Hệ thống',
            @msg,
            FALSE,
            (SELECT MAX(created_at) + INTERVAL '1 millisecond' FROM chat_messages WHERE conversation_id = @tid)
          )
        `, { tid: targetConv.id, msg: dividerText });

        await q(`
          WITH base AS (
            SELECT MAX(created_at) AS div_ts FROM chat_messages WHERE conversation_id = @tid
          ),
          ordered_guest AS (
            SELECT id, ROW_NUMBER() OVER (ORDER BY created_at ASC, id ASC) AS rn
            FROM chat_messages
            WHERE conversation_id = @gid
          )
          UPDATE chat_messages m
          SET conversation_id = @tid,
              created_at = base.div_ts + (ordered_guest.rn * INTERVAL '1 millisecond')
          FROM ordered_guest, base
          WHERE m.id = ordered_guest.id
        `, {
          tid: targetConv.id,
          gid: guestConv.id
        });
      } else {
        await q(`
          INSERT INTO chat_messages (conversation_id, sender_type, sender_name, message, is_escalation, created_at)
          VALUES (
            @tid,
            'system',
            'Hệ thống',
            @msg,
            FALSE,
            COALESCE(
              (SELECT MIN(created_at) - INTERVAL '1 millisecond' FROM chat_messages WHERE conversation_id = @gid),
              NOW()
            )
          )
        `, { tid: targetConv.id, gid: guestConv.id, msg: dividerText });

        await q(`UPDATE chat_messages SET conversation_id = @tid WHERE conversation_id = @gid`, {
          tid: targetConv.id,
          gid: guestConv.id
        });
      }
    } else {
      await q(`UPDATE chat_messages SET conversation_id = @tid WHERE conversation_id = @gid`, {
        tid: targetConv.id,
        gid: guestConv.id
      });
    }

    const pcntRes = await q(`
      SELECT COUNT(*)::int AS cnt
      FROM chat_messages
      WHERE conversation_id = @tid
        AND sender_type = 'user'
        AND COALESCE(needs_admin_reply, FALSE) = TRUE
        AND COALESCE(escalation_resolved, FALSE) = FALSE
    `, { tid: targetConv.id });
    const pcnt = Number(pcntRes.recordset?.[0]?.cnt || 0);
    const nextStatus = pcnt > 0
      ? 'waiting_admin'
      : (targetConv.status === 'admin_joined' ? 'admin_joined' : 'bot_active');

    const upd = await q(`
      UPDATE chat_conversations
      SET user_id = @uid,
          customer_name = @name,
          customer_email = COALESCE(@email, customer_email),
          customer_phone = COALESCE(@phone, customer_phone),
          status = @st,
          unread_admin = COALESCE(unread_admin, 0) + @gUnreadAdmin,
          pending_admin_count = @pcnt,
          updated_at = NOW()
      WHERE id = @tid
      RETURNING *
    `, {
      tid: targetConv.id,
      uid,
      name: (name && name !== 'Khách hàng') ? name : (targetConv.customer_name || 'Khách hàng'),
      email: email || null,
      phone: phone || null,
      st: nextStatus,
      gUnreadAdmin: Number(guestConv.unread_admin || 0),
      pcnt
    });

    await q(`DELETE FROM chat_conversations WHERE id = @gid AND user_id IS NULL`, { gid: guestConv.id });
    return { merged: true, movedCount, conv: upd.recordset?.[0] || targetConv };
  });
}

async function resolveCanonicalConversation({
  sessionId = '',
  guestSessionId = '',
  reqUser = null,
  customerName = '',
  customerEmail = '',
  customerPhone = '',
  createIfMissing = false
}) {
  const verifiedUid = (reqUser && (reqUser.userId || reqUser.id || reqUser.UserId))
    ? Number(reqUser.userId || reqUser.id || reqUser.UserId)
    : 0;
  let uid = (Number.isFinite(verifiedUid) && verifiedUid > 0) ? verifiedUid : 0;
  let name = String(customerName || (reqUser && (reqUser.fullName || reqUser.FullName)) || '').trim();
  // BẢO MẬT PII: Chỉ giữ email/SĐT xác thực khi đã đăng nhập JWT hợp lệ; khách vãng lai không được dùng email/SĐT từ body để đối chiếu Users
  let email = uid > 0
    ? String((reqUser && (reqUser.email || reqUser.Email)) || customerEmail || '').trim().toLowerCase()
    : '';
  let phone = uid > 0
    ? String((reqUser && (reqUser.phone || reqUser.Phone)) || customerPhone || '').trim()
    : '';
  const cleanSid = String(sessionId || '').trim();
  const rawGuestSid = String(guestSessionId || '').trim();
  // Chỉ chấp nhận mã phiên khách vãng lai chuẩn (mgt_guest_...) để gộp an toàn, tuyệt đối không nhận session của user khác
  const cleanGuestSid = /^mgt_guest_[a-zA-Z0-9_-]{6,64}$/.test(rawGuestSid) ? rawGuestSid : '';

  // CHỈ truy vấn bảng Users khi reqUser đã xác thực JWT (uid > 0) — tuyệt đối không truy vấn theo req.body.customerEmail của khách vãng lai
  if (uid > 0) {
    try {
      const uRes = await db.query(`
        SELECT UserId, FullName, Email, Phone
        FROM Users
        WHERE UserId = @uid::int
        LIMIT 1
      `, { uid });
      if (uRes.recordset && uRes.recordset.length > 0) {
        const u = uRes.recordset[0];
        if (!name || name === 'Khách hàng' || name === 'Khách vãng lai') {
          name = String(u.FullName ?? u.fullname ?? name ?? 'Khách hàng').trim();
        }
        email = String(u.Email ?? u.email ?? email ?? '').trim().toLowerCase();
        phone = String(u.Phone ?? u.phone ?? phone ?? '').trim();
      }
    } catch (_) {}
  }

  if (!name) name = uid > 0 ? 'Khách hàng' : 'Khách vãng lai';

  // TRƯỜNG HỢP 1: Tài khoản hội viên đã xác thực -> Gộp toàn bộ lịch sử chat đa thiết bị về 1 phiên chuẩn duy nhất
  if (uid > 0) {
    const canonicalSid = `mgt_chat_user_${uid}`;
    const legacyPrefix = `mgt_chat_u_${uid}_%`;
    const emailSlugPrefix = email ? `mgt_chat_u_${email.replace(/[^a-z0-9_-]/g, '_')}_%` : '__none__';

    const allRes = await db.query(`
      SELECT *
      FROM chat_conversations
      WHERE user_id = @uid::int
         OR session_id = @canonicalSid
         OR session_id LIKE @legacyPrefix
         OR session_id LIKE @emailSlugPrefix
         OR (@em::text <> '' AND LOWER(customer_email) = LOWER(@em::text))
         OR (@sid::text <> '' AND session_id = @sid::text AND (user_id IS NULL OR user_id = @uid::int))
      ORDER BY CASE WHEN session_id = @canonicalSid THEN 0 ELSE 1 END ASC, id ASC
    `, {
      uid,
      canonicalSid,
      legacyPrefix,
      emailSlugPrefix,
      em: email || '',
      sid: cleanSid
    });

    const rows = allRes.recordset || [];
    let primary = rows[0] || null;
    const duplicates = rows.slice(1);

    // Kiểm tra xem phiên khách vãng lai (nếu có) có tin nhắn nào không
    let guestConvRow = null;
    let guestMsgCount = 0;
    let guestPreview = '';
    if (cleanGuestSid && (!primary || primary.session_id !== cleanGuestSid)) {
      const gRes = await db.query(`
        SELECT c.*,
               (SELECT COUNT(*)::int FROM chat_messages m WHERE m.conversation_id = c.id) AS msg_cnt,
               (SELECT m.message FROM chat_messages m WHERE m.conversation_id = c.id AND m.sender_type = 'user' ORDER BY m.id DESC LIMIT 1) AS last_user_msg
        FROM chat_conversations c
        WHERE c.session_id = @gsid AND c.user_id IS NULL
        LIMIT 1
      `, { gsid: cleanGuestSid });
      if (gRes.recordset && gRes.recordset.length > 0) {
        guestConvRow = gRes.recordset[0];
        guestMsgCount = Number(guestConvRow.msg_cnt || 0);
        guestPreview = String(guestConvRow.last_user_msg || '').trim().slice(0, 90);
      }
    }

    if (!primary) {
      if (!createIfMissing && guestMsgCount === 0) {
        return {
          conv: null,
          userId: uid,
          customerName: name,
          customerEmail: email,
          customerPhone: phone,
          pendingGuestMerge: null,
          clearGuestSession: Boolean(cleanGuestSid)
        };
      }
      const ins = await db.query(`
        INSERT INTO chat_conversations (session_id, user_id, customer_name, customer_email, customer_phone, status, unread_admin, unread_customer, pending_admin_count)
        VALUES (@sid, @uid, @name, @email, @phone, 'bot_active', 0, 0, 0)
        RETURNING *
      `, {
        sid: canonicalSid,
        uid,
        name,
        email: email || null,
        phone: phone || null
      });
      primary = ins.recordset[0];
      // Tài khoản mới chưa từng chat -> gộp mượt phiên khách vãng lai ngay lập tức (không cần hỏi)
      if (guestConvRow && guestMsgCount > 0) {
        const mergedRes = await mergeGuestConversationIntoTarget({
          targetConv: primary,
          guestConv: guestConvRow,
          uid,
          name,
          email,
          phone,
          insertDivider: false
        });
        if (mergedRes.conv) primary = mergedRes.conv;
      }
      return {
        conv: primary,
        userId: uid,
        customerName: name,
        customerEmail: email,
        customerPhone: phone,
        pendingGuestMerge: null,
        clearGuestSession: Boolean(cleanGuestSid)
      };
    }

    // Gộp mọi tin nhắn từ các phiên thiết bị cũ của CHÍNH user này vào cuộc hội thoại chính
    if (duplicates.length > 0) {
      let mergedUnreadAdmin = Number(primary.unread_admin || 0);
      let mergedUnreadCustomer = Number(primary.unread_customer || 0);
      let mergedStatus = primary.status;

      for (const dup of duplicates) {
        await db.query(`UPDATE chat_messages SET conversation_id = @primaryId WHERE conversation_id = @dupId`, {
          primaryId: primary.id,
          dupId: dup.id
        });
        mergedUnreadAdmin += Number(dup.unread_admin || 0);
        mergedUnreadCustomer += Number(dup.unread_customer || 0);
        if (dup.status === 'waiting_admin' || mergedStatus === 'waiting_admin') {
          mergedStatus = 'waiting_admin';
        } else if (dup.status === 'admin_joined') {
          mergedStatus = 'admin_joined';
        }
        await db.query(`DELETE FROM chat_conversations WHERE id = @dupId`, { dupId: dup.id });
      }

      const pcnt = await getPendingAdminCount(primary.id);
      const updMerged = await db.query(`
        UPDATE chat_conversations
        SET session_id = @canonicalSid,
            user_id = @uid,
            customer_name = @name,
            customer_email = COALESCE(@email, customer_email),
            customer_phone = COALESCE(@phone, customer_phone),
            status = @st,
            unread_admin = @uAdmin,
            unread_customer = @uCust,
            pending_admin_count = @pcnt,
            updated_at = NOW()
        WHERE id = @id
        RETURNING *
      `, {
        canonicalSid,
        uid,
        name: (name && name !== 'Khách hàng') ? name : (primary.customer_name || 'Khách hàng'),
        email: email || null,
        phone: phone || null,
        st: pcnt > 0 ? 'waiting_admin' : (mergedStatus === 'admin_joined' ? 'admin_joined' : 'bot_active'),
        uAdmin: mergedUnreadAdmin,
        uCust: mergedUnreadCustomer,
        pcnt,
        id: primary.id
      });
      if (updMerged.recordset?.[0]) primary = updMerged.recordset[0];
    } else if (
      primary.session_id !== canonicalSid ||
      Number(primary.user_id || 0) !== uid ||
      (name && name !== 'Khách hàng' && name !== primary.customer_name) ||
      (email && email !== String(primary.customer_email || '').toLowerCase()) ||
      (phone && phone !== primary.customer_phone)
    ) {
      const updSingle = await db.query(`
        UPDATE chat_conversations
        SET session_id = @canonicalSid,
            user_id = @uid,
            customer_name = @name,
            customer_email = COALESCE(@email, customer_email),
            customer_phone = COALESCE(@phone, customer_phone)
        WHERE id = @id
        RETURNING *
      `, {
        canonicalSid,
        uid,
        name: (name && name !== 'Khách hàng') ? name : (primary.customer_name || 'Khách hàng'),
        email: email || null,
        phone: phone || null,
        id: primary.id
      });
      if (updSingle.recordset?.[0]) primary = updSingle.recordset[0];
    }

    // Phương án A: Nếu tài khoản ĐÃ CÓ tin nhắn cũ và trên máy có phiên khách vãng lai -> hỏi xác nhận thay vì tự gộp!
    let pendingGuestMerge = null;
    let clearGuestSession = false;
    if (cleanGuestSid) {
      if (!guestConvRow || guestMsgCount === 0) {
        clearGuestSession = true;
      } else {
        const pCntRes = await db.query(`SELECT COUNT(*)::int AS cnt FROM chat_messages WHERE conversation_id = @cid`, { cid: primary.id });
        const existingAccountMsgCount = Number(pCntRes.recordset?.[0]?.cnt || 0);
        if (existingAccountMsgCount === 0) {
          const mergedRes = await mergeGuestConversationIntoTarget({
            targetConv: primary,
            guestConv: guestConvRow,
            uid,
            name,
            email,
            phone,
            insertDivider: false
          });
          if (mergedRes.conv) primary = mergedRes.conv;
          clearGuestSession = true;
        } else {
          pendingGuestMerge = {
            guestSessionId: cleanGuestSid,
            messageCount: guestMsgCount,
            preview: guestPreview
          };
        }
      }
    }

    return {
      conv: primary,
      userId: uid,
      customerName: name,
      customerEmail: email,
      customerPhone: phone,
      pendingGuestMerge,
      clearGuestSession
    };
  }

  // TRƯỜNG HỢP 2: Khách vãng lai chưa đăng nhập -> định danh theo sessionId trình duyệt
  if (!cleanSid) {
    return { conv: null, userId: null, customerName: name, customerEmail: email, customerPhone: phone };
  }

  const convRes = await db.query(`SELECT * FROM chat_conversations WHERE session_id = @sid LIMIT 1`, { sid: cleanSid });
  if (convRes.recordset.length === 0) {
    if (!createIfMissing) {
      return { conv: null, userId: null, customerName: name, customerEmail: email, customerPhone: phone };
    }
    const insGuest = await db.query(`
      INSERT INTO chat_conversations (session_id, user_id, customer_name, customer_email, customer_phone, status, unread_admin, unread_customer, pending_admin_count)
      VALUES (@sid, NULL, @name, @email, @phone, 'bot_active', 0, 0, 0)
      RETURNING *
    `, {
      sid: cleanSid,
      name,
      email: email || null,
      phone: phone || null
    });
    return { conv: insGuest.recordset[0], userId: null, customerName: name, customerEmail: email, customerPhone: phone };
  }

  let guestConv = convRes.recordset[0];
  if (
    (name && name !== 'Khách hàng' && name !== guestConv.customer_name) ||
    (email && email !== guestConv.customer_email) ||
    (phone && phone !== guestConv.customer_phone)
  ) {
    const updG = await db.query(`
      UPDATE chat_conversations
      SET customer_name = @name,
          customer_email = COALESCE(@email, customer_email),
          customer_phone = COALESCE(@phone, customer_phone)
      WHERE id = @id
      RETURNING *
    `, {
      name: (name && name !== 'Khách hàng') ? name : (guestConv.customer_name || 'Khách hàng'),
      email: email || null,
      phone: phone || null,
      id: guestConv.id
    });
    if (updG.recordset?.[0]) guestConv = updG.recordset[0];
  }

  return { conv: guestConv, userId: null, customerName: name, customerEmail: email, customerPhone: phone };
}

// =====================================================================
// A. PHÂN HỆ KHÁCH HÀNG (CUSTOMER CHAT API)
// =====================================================================

/**
 * 1. POST /api/chat & POST /api/chat/message — Khách gửi tin nhắn
 * - Chống gửi đúp 2 lần liên tiếp (anti-duplicate 2s guard)
 * - Luôn cho phép Bé Bot AI trả lời câu mới ngay cả khi đang có câu hỏi cũ chờ Admin (Non-blocking)
 * - Nếu gặp câu hỏi khó/ngoài phạm vi -> lưu kèm các tin nhắn trước đó (context_snapshot) & báo Admin ngay
 */
router.post(['/', '/message'], optionalAuth, async (req, res, next) => {
  let dedupKey = null;
  let resolveLock = null;
  try {
    await ensureChatSchema();
    pruneExpiredGuestConversations().catch(() => {});

    const sessionId = String(req.body.sessionId || '').trim();
    const userMessage = String(req.body.message || '').trim();
    const hasVerifiedAuth = Boolean(req.user && (req.user.id || req.user.userId || req.user.UserId));
    let customerName = String(req.body.customerName || (hasVerifiedAuth ? (req.user.fullName || req.user.FullName) : '') || '').trim();
    let customerEmail = hasVerifiedAuth
      ? String((req.user.email || req.user.Email || req.body.customerEmail) || '').trim()
      : '';
    let customerPhone = hasVerifiedAuth
      ? String((req.user.phone || req.user.Phone || req.body.customerPhone) || '').trim()
      : '';
    let userId = hasVerifiedAuth ? Number(req.user.id || req.user.userId || req.user.UserId) : null;

    if (!sessionId || !userMessage) {
      throw badRequest('Thiếu sessionId hoặc nội dung tin nhắn.');
    }

    // Chốt chặn gửi đúp song song ngay trên RAM (kể cả khi request 1 chưa kịp ghi xong xuống DB)
    dedupKey = `${sessionId}::${userMessage.toLowerCase()}`;
    const prevLock = sessionDedupLocks.get(dedupKey);
    if (prevLock && (Date.now() - prevLock.ts) < 2500 && prevLock.promise) {
      const firstResult = await prevLock.promise;
      if (firstResult) {
        return ok(res, { ...firstResult, deduplicated: true }, 'Đã bỏ qua tin nhắn bị gửi đúp');
      }
    }

    const lockPromise = new Promise(r => { resolveLock = r; });
    sessionDedupLocks.set(dedupKey, { ts: Date.now(), promise: lockPromise });
    setTimeout(() => {
      const cur = sessionDedupLocks.get(dedupKey);
      if (cur && cur.promise === lockPromise) sessionDedupLocks.delete(dedupKey);
    }, 3000);

    // 1. Tìm hoặc hợp nhất cuộc hội thoại chuẩn xuyên thiết bị (kèm gộp đoạn chat vãng lai nếu khách vừa đăng nhập)
    const guestSessionId = hasVerifiedAuth ? String(req.body.guestSessionId || '').trim() : '';
    const resolvedCtx = await resolveCanonicalConversation({
      sessionId,
      guestSessionId,
      reqUser: hasVerifiedAuth ? req.user : null,
      customerName,
      customerEmail,
      customerPhone,
      createIfMissing: true
    });
    const conv = resolvedCtx.conv;
    userId = resolvedCtx.userId;
    customerName = resolvedCtx.customerName;
    customerEmail = resolvedCtx.customerEmail;
    customerPhone = resolvedCtx.customerPhone;

    const convId = conv.id;

    // 2. CHỐNG GỬI LẶP TIN NHẮN TRONG CSDL (Dùng đồng hồ nội bộ PostgreSQL tránh lệch múi giờ UTC/GMT+7)
    const lastUserCheck = await db.query(`
      SELECT *, EXTRACT(EPOCH FROM (NOW() - created_at)) AS age_seconds
      FROM chat_messages
      WHERE conversation_id = @cid AND sender_type = 'user'
      ORDER BY id DESC LIMIT 1
    `, { cid: convId });

    if (lastUserCheck.recordset.length > 0) {
      const prevUserMsg = lastUserCheck.recordset[0];
      const ageSec = Number(prevUserMsg.age_seconds ?? 999);
      if (
        String(prevUserMsg.message || '').trim() === userMessage &&
        ageSec >= -1 &&
        ageSec < 2.5
      ) {
        const followBotRes = await db.query(`
          SELECT * FROM chat_messages
          WHERE conversation_id = @cid AND sender_type = 'bot' AND id > @uid
          ORDER BY id ASC LIMIT 1
        `, { cid: convId, uid: prevUserMsg.id });
        const existingBotMsg = followBotRes.recordset?.[0] || null;
        await aiChatService.getStoreData();
        const dupCards = existingBotMsg
          ? aiChatService.resolveProductCardsBySkus(aiChatService.extractSkusFromText(existingBotMsg.message)).slice(0, 4)
          : [];
        const dupSuggestions = aiChatService.normalizeSuggestedReplies([], dupCards, Boolean(prevUserMsg.needs_admin_reply));
        const dupMatchedSkus = dupCards.map(c => c.sku);
        const enrichedDupBotMsg = existingBotMsg
          ? {
              ...existingBotMsg,
              matchedProducts: dupMatchedSkus,
              matchedProductCards: dupCards,
              recommended_products: dupCards,
              suggestions: dupSuggestions,
              suggested_replies: dupSuggestions
            }
          : null;
        const pendingCnt = await getPendingAdminCount(convId);

        const dupPayload = {
          conversationId: convId,
          userMessage: prevUserMsg,
          botMessage: enrichedDupBotMsg,
          reply: existingBotMsg ? existingBotMsg.message : '',
          suggestions: dupSuggestions,
          suggested_replies: dupSuggestions,
          matchedProducts: dupMatchedSkus,
          matchedProductCards: dupCards,
          recommended_products: dupCards,
          catalogSig: aiChatService.getCatalogSignature(),
          status: conv.status,
          isEscalated: Boolean(prevUserMsg.needs_admin_reply),
          pendingAdminCount: pendingCnt,
          deduplicated: true
        };
        if (resolveLock) resolveLock(dupPayload);
        return ok(res, dupPayload, 'Đã bỏ qua tin nhắn bị gửi đúp');
      }
    }

    // 3. Lấy 12 tin nhắn gần nhất TRƯỚC khi chèn tin mới để làm ngữ cảnh hội thoại & snapshot siêu gọn (mảng ID)
    const priorRes = await db.query(`
      SELECT id, sender_type, sender_name, message, created_at
      FROM chat_messages
      WHERE conversation_id = @cid
      ORDER BY id DESC LIMIT 12
    `, { cid: convId });
    const priorHistory = (priorRes.recordset || []).reverse();
    // Lưu mảng ID số nguyên gọn nhẹ (< 25 byte) thay vì lặp lại toàn bộ chuỗi văn bản dài trong JSONB
    const priorContextIds = priorHistory.slice(-4).map(m => Number(m.id)).filter(Boolean);

    // 4. Lưu tin nhắn mới của Khách hàng
    const msgRes = await db.query(`
      INSERT INTO chat_messages (conversation_id, sender_type, sender_name, message, is_escalation, needs_admin_reply, escalation_resolved)
      VALUES (@cid, 'user', @name, @msg, FALSE, FALSE, FALSE)
      RETURNING *
    `, {
      cid: convId,
      name: customerName,
      msg: userMessage
    });
    let savedUserMsg = msgRes.recordset[0];

    // 5. Nếu khách chủ động gọi lại Bé Bot AI (bấm nút hoặc nhắn yêu cầu)
    const normMsg = String(userMessage || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().trim();
    const isExplicitResumeBot = /^(quay lai chat voi be bot|quay lai voi be bot|chat lai voi bot|chat lai voi be bot|quay lai voi bot|tro lai bot|tro lai be bot|goi be bot|goi be bot ai|chuyen sang be bot|chuyen ve be bot|chuyen ve be bot ai|chat voi be bot|chat voi bot|hoi be bot)$/i.test(normMsg);

    const convStatusNow = String(conv.status || 'bot_active');
    const isAdminHoldingMode = !isExplicitResumeBot && (convStatusNow === 'admin_joined' || convStatusNow === 'waiting_admin');
    const normClosing = normMsg.replace(/[,;.!?]+/g, ' ').replace(/\s+/g, ' ').trim();
    const isPoliteClosingMsg = isAdminHoldingMode
      && normClosing.length > 0
      && normClosing.length <= 45
      && /^(a\s+)?(da\s+)?(khong|ko|k|khong co gi|ko co gi|khong can|ko can|khong can nua|ko can nua|cam on|cam on shop|cam on ad|cam on admin|cam on ban|thanks|thank you|ok|oke|okay|duoc roi|dc roi|roi a|xong roi|tam biet|bye)(\s+(a|nha|nhe|shop|ad|admin|ban|nhieu|lam|cam on|cam on shop|cam on a|shop a|nhe a|nha a))*$/i.test(normClosing);

    let botResult = null;
    let skipBotBubble = false;

    if (isExplicitResumeBot) {
      const currentPending = await getPendingAdminCount(convId);
      botResult = aiChatService.finalizeBotResult({
        message: currentPending > 0
          ? `Dạ **Bé Bot AI** đã quay lại đồng hành cùng anh/chị rồi ạ! ✨\n*(Câu hỏi trước đó của anh/chị vẫn đang được giữ trên bảng chờ của **Admin Thịnh & Nam**.)*\n\nAnh/chị muốn tìm mẫu xe nào, hỏi giá **Box / Card**, **mã giảm giá** hay tra cứu đơn hàng cứ nhắn em hỗ trợ ngay nhé!`
          : `Dạ **Bé Bot AI** đã quay lại và sẵn sàng hỗ trợ anh/chị ngay đây ạ! ✨ Anh/chị cần tìm mẫu xe nào, tư vấn tầm giá hay kiểm tra đơn hàng cứ nhắn em nhé!`,
        isEscalated: false,
        suggestions: ['Xe nào đang có sẵn?', 'Xe nào đang giảm giá?', 'Shop có mã giảm giá không?'],
        matchedProducts: []
      });
    } else if (isPoliteClosingMsg) {
      // Khách cảm ơn / không cần hỗ trợ thêm -> đáp gọn lịch sự & trả lại Bé Bot (không spam báo Admin)
      botResult = aiChatService.finalizeBotResult({
        message: `Dạ cảm ơn anh/chị đã ghé **MINI GT Biên Hòa** ạ! Bất cứ khi nào cần tìm xe, xem giá Box/Card hay kiểm tra đơn hàng, anh/chị cứ nhắn **Bé Bot AI** nhé!`,
        isEscalated: false,
        suggestions: ['Xe nào đang có sẵn?', 'Shop đang có mã giảm giá nào?'],
        matchedProducts: []
      });
    } else if (isAdminHoldingMode) {
      // SMART HANDOFF: Khi Admin đang trực tiếp hỗ trợ hoặc khách đang chờ Admin phản hồi,
      // Bé Bot AI KHÔNG cắt ngang trả lời thay Admin và KHÔNG đốt quota Gemini/Groq.
      // Chỉ gửi 1 lời nhắc lịch sự (chống spam nếu đã nhắc ngay trước đó kể từ tin nhắn Admin cuối cùng).
      const hasRecentHoldingNotice = (() => {
        for (let i = priorHistory.length - 1; i >= 0; i--) {
          const pm = priorHistory[i];
          if (pm.sender_type === 'admin') return false; // Admin vừa nhắn -> cho phép nhắc lại 1 lần khi khách hỏi tiếp
          if (pm.sender_type === 'bot') {
            const msgTxt = String(pm.message || '');
            if (msgTxt.includes('Quay lại chat với Bé Bot') || msgTxt.includes('vui lòng chờ Admin')) {
              return true;
            }
          }
        }
        return false;
      })();

      if (hasRecentHoldingNotice) {
        skipBotBubble = true;
      } else {
        const holdMsg = convStatusNow === 'admin_joined'
          ? `Dạ em đã gửi tin nhắn này tới **Admin Showroom** rồi ạ. Anh/chị vui lòng chờ Admin phản hồi trong giây lát nhé — còn nếu cần **Bé Bot AI** tư vấn nhanh xe/giá ngay bây giờ, anh/chị bấm nút **Chuyển về Bé Bot AI** phía trên hoặc nhắn **"Quay lại chat với Bé Bot"** ạ!`
          : `Dạ em đã chuyển thêm nội dung này lên **Admin Thịnh & Nam** rồi ạ. Anh/chị vui lòng chờ Admin phản hồi trong giây lát nhé — còn nếu muốn **Bé Bot AI** tư vấn nhanh xe/giá ngay bây giờ, anh/chị bấm nút **Gọi Bé Bot AI** phía trên hoặc nhắn **"Quay lại chat với Bé Bot"** ạ!`;
        botResult = aiChatService.finalizeBotResult({
          message: holdMsg,
          isEscalated: false,
          suggestions: ['Quay lại chat với Bé Bot'],
          matchedProducts: []
        });
      }
    } else {
      // AI MODE (bot_active / resolved): Bé Bot đọc hiểu, tra Tool DB và tư vấn thông minh
      await aiChatService.getStoreData();
      const enrichedPrior = enrichMessagesWithLiveCards(priorHistory);
      const historyForAi = [
        ...enrichedPrior.map(m => ({
          sender_type: m.sender_type,
          message: m.message,
          matchedProducts: m.matchedProducts || [],
          matchedProductCards: m.matchedProductCards || []
        })),
        { sender_type: 'user', message: userMessage }
      ];
      // Nhận ngữ cảnh trang hiện tại (mẫu xe đang mở xem & giỏ hàng trên trình duyệt) để Bé Bot trả lời thông minh theo mạch
      const activeProductSku = String(req.body.activeProductSku || '').trim().slice(0, 32);
      const rawCartItems = Array.isArray(req.body.cartItems) ? req.body.cartItems.slice(0, 10) : [];
      const cartItems = rawCartItems
        .filter(ci => ci && (ci.sku || ci.productId))
        .map(ci => ({
          sku: String(ci.sku || '').trim().slice(0, 32),
          productId: Number(ci.productId || 0) || null,
          name: String(ci.name || '').trim().slice(0, 80),
          packaging: String(ci.packaging || 'box').toLowerCase() === 'card' ? 'card' : 'box',
          quantity: Math.max(1, Math.min(20, parseInt(ci.quantity, 10) || 1))
        }));

      botResult = await aiChatService.generateBotReply(userMessage, historyForAi, {
        sessionId: convId,
        customerName,
        userId: hasVerifiedAuth ? userId : null,
        customerEmail: hasVerifiedAuth ? customerEmail : '',
        customerPhone: hasVerifiedAuth ? customerPhone : '',
        activeProductSku,
        cartItems,
        waitingAdmin: false
      });
    }

    // 6. Nếu câu hỏi này cần chuyển lên Admin (AI không hiểu hoặc vấn đề cá nhân/đơn hàng chuyên sâu)
    if (botResult && botResult.isEscalated) {
      const reason = String(botResult.reason || 'not_understood').slice(0, 60);
      const updUserRes = await db.query(`
        UPDATE chat_messages
        SET is_escalation = TRUE,
            needs_admin_reply = TRUE,
            escalation_resolved = FALSE,
            escalation_reason = @reason,
            context_snapshot = @snap::jsonb
        WHERE id = @mid
        RETURNING *
      `, {
        reason,
        snap: JSON.stringify(priorContextIds),
        mid: savedUserMsg.id
      });
      if (updUserRes.recordset?.[0]) {
        savedUserMsg = updUserRes.recordset[0];
      }
    }

    // 7. Lưu phản hồi của Bé Bot (bỏ qua nếu đang ở chế độ im lặng nhường Admin để tránh spam)
    let savedBotMsg = null;
    let recProducts = [];
    let suggReplies = isAdminHoldingMode ? ['Quay lại chat với Bé Bot'] : [];
    let matchedSkus = [];

    if (!skipBotBubble && botResult && botResult.message) {
      const botMsgRes = await db.query(`
        INSERT INTO chat_messages (conversation_id, sender_type, sender_name, message, is_escalation)
        VALUES (@cid, 'bot', 'Bé Bot AI Săn Xe', @msg, FALSE)
        RETURNING *
      `, {
        cid: convId,
        msg: botResult.message
      });
      const savedBotRow = botMsgRes.recordset[0];
      recProducts = (botResult.recommended_products || botResult.matchedProductCards || []).slice(0, 4);
      suggReplies = (botResult.suggested_replies || botResult.suggestions || []).slice(0, 3);
      matchedSkus = botResult.matchedProducts || recProducts.map(c => c.sku);
      savedBotMsg = {
        ...savedBotRow,
        matchedProducts: matchedSkus,
        matchedProductCards: recProducts,
        recommended_products: recProducts,
        suggestions: suggReplies,
        suggested_replies: suggReplies
      };
    }

    // 8. Tính toán trạng thái hội thoại chuẩn xác theo ngữ cảnh Handoff
    const pendingCount = await getPendingAdminCount(convId);
    let nextStatus = 'bot_active';
    if (isExplicitResumeBot || isPoliteClosingMsg) {
      // Khách gọi lại Bé Bot hoặc đã cảm ơn kết thúc phiên hỗ trợ -> trả về bot_active
      nextStatus = 'bot_active';
    } else if (botResult && botResult.isEscalated) {
      nextStatus = 'waiting_admin';
    } else if (isAdminHoldingMode) {
      nextStatus = convStatusNow;
    } else if (pendingCount > 0) {
      nextStatus = 'waiting_admin';
    }

    if (botResult && botResult.isEscalated) {
      await db.query(`
        UPDATE chat_conversations
        SET status = @st,
            unread_admin = COALESCE(unread_admin, 0) + 1,
            pending_admin_count = @pcnt,
            last_escalated_at = NOW(),
            last_escalated_question = @q,
            updated_at = NOW()
        WHERE id = @cid
      `, {
        st: nextStatus,
        pcnt: pendingCount,
        q: userMessage.slice(0, 500),
        cid: convId
      });
      await notifyAdminChatAttention({
        conversationId: convId,
        customerName,
        customerPhone,
        customerEmail,
        message: userMessage,
        isEscalated: true
      });
    } else {
      const needsAdminBump = !isPoliteClosingMsg && (nextStatus === 'admin_joined' || nextStatus === 'waiting_admin');
      const bumpAdmin = needsAdminBump ? 1 : 0;
      await db.query(`
        UPDATE chat_conversations
        SET status = @st,
            pending_admin_count = @pcnt,
            unread_admin = COALESCE(unread_admin, 0) + @bump,
            updated_at = NOW()
        WHERE id = @cid
      `, {
        st: nextStatus,
        pcnt: pendingCount,
        bump: bumpAdmin,
        cid: convId
      });
      if (needsAdminBump) {
        await notifyAdminChatAttention({
          conversationId: convId,
          customerName,
          customerPhone,
          customerEmail,
          message: userMessage,
          isEscalated: false
        });
      }
    }

    const responsePayload = {
      conversationId: convId,
      userMessage: savedUserMsg,
      botMessage: savedBotMsg,
      reply: (botResult && (botResult.reply || botResult.message)) || '',
      suggestions: suggReplies,
      suggested_replies: suggReplies,
      matchedProducts: matchedSkus,
      matchedProductCards: recProducts,
      recommended_products: recProducts,
      catalogSig: (botResult && botResult.catalogSig) || aiChatService.getCatalogSignature(),
      status: nextStatus,
      isEscalated: Boolean(botResult && botResult.isEscalated),
      escalationReason: (botResult && botResult.reason) || null,
      pendingAdminCount: pendingCount,
      adminHolding: Boolean(isAdminHoldingMode),
      pendingGuestMerge: resolvedCtx.pendingGuestMerge || null,
      clearGuestSession: Boolean(resolvedCtx.clearGuestSession)
    };
    if (resolveLock) resolveLock(responsePayload);

    return ok(res, responsePayload, 'Đã nhận phản hồi từ trợ lý AI');

  } catch (err) {
    if (dedupKey) sessionDedupLocks.delete(dedupKey);
    if (resolveLock) resolveLock(null);
    next(err);
  }
});

function enrichMessagesWithLiveCards(rows = []) {
  if (!Array.isArray(rows) || !rows.length) return [];
  return rows.map(m => {
    if (m && m.sender_type === 'bot' && !m.is_escalation) {
      const skus = aiChatService.extractSkusFromText(m.message);
      if (skus.length > 0) {
        const cards = aiChatService.resolveProductCardsBySkus(skus).slice(0, 4);
        return {
          ...m,
          matchedProducts: cards.map(c => c.sku),
          matchedProductCards: cards,
          recommended_products: cards
        };
      }
    }
    return m;
  });
}

/**
 * 1B. GET /api/chat/unread-count — Kiểm tra siêu nhẹ số tin nhắn mới chưa đọc cho nút tròn Bé Bot (KHÔNG xóa trạng thái chưa đọc)
 */
router.get('/unread-count', optionalAuth, async (req, res, next) => {
  try {
    await ensureChatSchema();
    const sessionId = String(req.query.sessionId || '').trim();
    if (!sessionId && !(req.user && req.user.userId)) {
      return ok(res, { unreadCount: 0, latestPreview: '' });
    }
    const resolvedCtx = await resolveCanonicalConversation({
      sessionId,
      reqUser: req.user,
      createIfMissing: false
    });
    if (!resolvedCtx.conv) {
      return ok(res, { unreadCount: 0, latestPreview: '' });
    }
    const unreadCount = Math.max(0, Number(resolvedCtx.conv.unread_customer || 0));
    let latestPreview = '';
    if (unreadCount > 0) {
      const lastBotRes = await db.query(`
        SELECT message FROM chat_messages
        WHERE conversation_id = @cid AND sender_type IN ('bot', 'admin')
        ORDER BY id DESC LIMIT 1
      `, { cid: resolvedCtx.conv.id });
      latestPreview = String(lastBotRes.recordset?.[0]?.message || '').replace(/\[PAYOS_CARD:[^\]]+\]/g, '').replace(/\*\*|`/g, '').trim().slice(0, 90);
    }
    return ok(res, { unreadCount, latestPreview });
  } catch (err) {
    next(err);
  }
});

/**
 * 2. GET /api/chat/messages — Lấy lịch sử chat khách hàng (hỗ trợ đồng bộ đa thiết bị theo tài khoản + Incremental Sync `sinceId` + Đồng bộ thẻ sản phẩm sống)
 */
router.get('/messages', optionalAuth, async (req, res, next) => {
  try {
    await ensureChatSchema();
    pruneExpiredGuestConversations().catch(() => {});
    await aiChatService.getStoreData();
    const catalogSig = aiChatService.getCatalogSignature();

    const sessionId = String(req.query.sessionId || '').trim();
    const guestSessionId = (req.user && req.user.userId) ? String(req.query.guestSessionId || '').trim() : '';
    const sinceId = Math.max(0, parseInt(req.query.sinceId, 10) || 0);
    if (!sessionId && !(req.user && req.user.userId)) {
      return ok(res, { conversation: null, messages: [], resolvedIds: [], catalogSig });
    }

    const resolvedCtx = await resolveCanonicalConversation({
      sessionId,
      guestSessionId,
      reqUser: req.user,
      createIfMissing: false
    });
    if (!resolvedCtx.conv) {
      return ok(res, {
        conversation: null,
        messages: [],
        resolvedIds: [],
        catalogSig,
        pendingGuestMerge: resolvedCtx.pendingGuestMerge || null,
        clearGuestSession: Boolean(resolvedCtx.clearGuestSession)
      });
    }

    const conv = resolvedCtx.conv;

    if (Number(conv.unread_customer || 0) > 0) {
      await db.query(`UPDATE chat_conversations SET unread_customer = 0 WHERE id = @id`, { id: conv.id });
      conv.unread_customer = 0;
    }

    // Lấy danh sách ID các câu hỏi khó của khách đã được Admin giải đáp (để đồng bộ nhãn xanh trên khung chat khách)
    const resolvedRes = await db.query(`
      SELECT id
      FROM chat_messages
      WHERE conversation_id = @cid
        AND sender_type = 'user'
        AND COALESCE(needs_admin_reply, FALSE) = TRUE
        AND COALESCE(escalation_resolved, FALSE) = TRUE
      ORDER BY id ASC
    `, { cid: conv.id });
    const resolvedIds = (resolvedRes.recordset || []).map(r => Number(r.id));

    if (sinceId > 0) {
      const deltaRes = await db.query(`
        SELECT id, sender_type, sender_name, message, is_escalation,
               COALESCE(needs_admin_reply, FALSE) AS needs_admin_reply,
               COALESCE(escalation_resolved, FALSE) AS escalation_resolved,
               escalation_reason, reply_to_message_id, reply_to_preview, created_at
        FROM chat_messages
        WHERE conversation_id = @cid AND id > @sinceId::int
        ORDER BY id ASC
      `, { cid: conv.id, sinceId });

      const newMsgs = deltaRes.recordset || [];
      if (newMsgs.length === 0) {
        return ok(res, {
          unchanged: true,
          status: conv.status,
          pendingAdminCount: Number(conv.pending_admin_count || 0),
          resolvedIds,
          catalogSig
        });
      }

      return ok(res, {
        unchanged: false,
        incremental: true,
        conversation: conv,
        messages: enrichMessagesWithLiveCards(newMsgs),
        resolvedIds,
        catalogSig
      });
    }

    const msgsRes = await db.query(`
      SELECT id, sender_type, sender_name, message, is_escalation,
             COALESCE(needs_admin_reply, FALSE) AS needs_admin_reply,
             COALESCE(escalation_resolved, FALSE) AS escalation_resolved,
             escalation_reason, reply_to_message_id, reply_to_preview, created_at
      FROM chat_messages
      WHERE conversation_id = @cid
      ORDER BY created_at ASC, id ASC
    `, { cid: conv.id });

    return ok(res, {
      unchanged: false,
      incremental: false,
      conversation: conv,
      messages: enrichMessagesWithLiveCards(msgsRes.recordset),
      resolvedIds,
      catalogSig,
      pendingGuestMerge: resolvedCtx.pendingGuestMerge || null,
      clearGuestSession: Boolean(resolvedCtx.clearGuestSession)
    });
  } catch (err) {
    next(err);
  }
});

/**
 * 2B. POST /api/chat/merge-guest — Xác nhận Gộp hoặc Bỏ qua phiên chat khách vãng lai sau khi đăng nhập (Phương án A)
 */
router.post('/merge-guest', authenticate, async (req, res, next) => {
  try {
    await ensureChatSchema();
    const rawGuestSid = String(req.body.guestSessionId || '').trim();
    const action = String(req.body.action || 'merge').trim().toLowerCase();
    const cleanGuestSid = /^mgt_guest_[a-zA-Z0-9_-]{6,64}$/.test(rawGuestSid) ? rawGuestSid : '';
    if (!cleanGuestSid) {
      throw badRequest('Mã phiên khách vãng lai không hợp lệ.');
    }

    if (action === 'discard') {
      return ok(res, {
        merged: false,
        discarded: true,
        clearGuestSession: true
      }, 'Đã giữ riêng phiên trò chuyện mới của tài khoản.');
    }

    const resolvedCtx = await resolveCanonicalConversation({
      sessionId: `mgt_chat_user_${req.user.userId}`,
      reqUser: req.user,
      createIfMissing: true
    });
    const gRes = await db.query(
      `SELECT * FROM chat_conversations WHERE session_id = @gsid AND user_id IS NULL LIMIT 1`,
      { gsid: cleanGuestSid }
    );
    const guestConv = gRes.recordset?.[0] || null;
    if (!guestConv) {
      return ok(res, { merged: false, movedCount: 0, clearGuestSession: true }, 'Phiên khách vãng lai không còn tồn tại hoặc đã được gộp trước đó.');
    }

    const merged = await mergeGuestConversationIntoTarget({
      targetConv: resolvedCtx.conv,
      guestConv,
      uid: resolvedCtx.userId,
      name: resolvedCtx.customerName,
      email: resolvedCtx.customerEmail,
      phone: resolvedCtx.customerPhone,
      insertDivider: true
    });

    return ok(res, {
      merged: merged.merged,
      movedCount: merged.movedCount,
      conversationId: merged.conv?.id || resolvedCtx.conv?.id,
      clearGuestSession: true
    }, merged.merged ? `Đã gộp ${merged.movedCount} tin nhắn vào lịch sử tài khoản!` : 'Không có tin nhắn nào cần gộp.');
  } catch (err) {
    next(err);
  }
});

/**
 * 3. POST /api/chat/escalate — Khách chủ động yêu cầu gặp Admin
 */
router.post('/escalate', optionalAuth, async (req, res, next) => {
  try {
    await ensureChatSchema();

    const sessionId = String(req.body.sessionId || '').trim();
    if (!sessionId && !(req.user && req.user.userId)) throw badRequest('Thiếu sessionId.');

    const resolvedCtx = await resolveCanonicalConversation({
      sessionId,
      reqUser: req.user,
      createIfMissing: true
    });
    if (!resolvedCtx.conv) throw notFound('Không tìm thấy cuộc hội thoại.');

    const conv = resolvedCtx.conv;

    // Đánh dấu tin nhắn gần nhất của khách (nếu có) là cần Admin hỗ trợ
    const lastUserRes = await db.query(`
      SELECT id, message FROM chat_messages
      WHERE conversation_id = @cid AND sender_type = 'user'
      ORDER BY id DESC LIMIT 1
    `, { cid: conv.id });

    let lastQ = 'Khách hàng chủ động yêu cầu gặp Admin tư vấn';
    if (lastUserRes.recordset.length > 0) {
      const lu = lastUserRes.recordset[0];
      lastQ = lu.message;
      await db.query(`
        UPDATE chat_messages
        SET is_escalation = TRUE,
            needs_admin_reply = TRUE,
            escalation_resolved = FALSE,
            escalation_reason = 'user_requested_human'
        WHERE id = @mid
      `, { mid: lu.id });
    }

    const pendingCount = await getPendingAdminCount(conv.id);

    await db.query(`
      UPDATE chat_conversations
      SET status = 'waiting_admin',
          unread_admin = COALESCE(unread_admin, 0) + 1,
          pending_admin_count = GREATEST(@pcnt, 1),
          last_escalated_at = NOW(),
          last_escalated_question = @q,
          updated_at = NOW()
      WHERE id = @id
    `, { id: conv.id, pcnt: pendingCount, q: String(lastQ).slice(0, 500) });

    const botMsgRes = await db.query(`
      INSERT INTO chat_messages (conversation_id, sender_type, sender_name, message, is_escalation)
      VALUES (@cid, 'bot', 'Bé Bot AI Săn Xe', 'Dạ em đã gửi thông báo kết nối trực tiếp tới **Admin Showroom (Thịnh & Nam)** rồi ạ! Quản trị viên sẽ phản hồi ngay tại đây. Nếu cần **Bé Bot AI** tư vấn nhanh xe/giá ngay bây giờ, anh/chị cứ bấm nút **Gọi Bé Bot AI** phía trên nhé!', FALSE)
      RETURNING *
    `, { cid: conv.id });

    await notifyAdminChatAttention({
      conversationId: conv.id,
      customerName: conv.customer_name || 'Khách vãng lai',
      customerPhone: conv.customer_phone || '',
      customerEmail: conv.customer_email || '',
      message: String(lastQ || 'Khách yêu cầu gặp Admin'),
      isEscalated: true
    });

    return ok(res, {
      status: 'waiting_admin',
      pendingAdminCount: Math.max(pendingCount, 1),
      message: botMsgRes.recordset[0]
    }, 'Đã chuyển tiếp tới quản trị viên');
  } catch (err) {
    next(err);
  }
});

// =====================================================================
// B. PHÂN HỆ QUẢN TRỊ VIÊN (ADMIN CHAT CONSOLE API)
// =====================================================================

/**
 * 4. GET /api/chat/admin/conversations — Danh sách hội thoại thực tế + KPI Summary
 */
router.get('/admin/conversations', authenticate, requireAdmin, requirePinVerified, async (req, res, next) => {
  try {
    await ensureChatSchema();
    const clientHash = String(req.query.clientHash || '').trim();
    pruneExpiredGuestConversations().catch(() => {});

    const status = String(req.query.status || 'all').trim();
    const search = String(req.query.search || '').trim();

    // Tính KPI tổng quan toàn bộ cuộc hội thoại thực tế (gồm cả unread_admin khi khách nhắn tiếp lúc Admin đang hỗ trợ)
    const summaryRes = await db.query(`
      WITH conv_stats AS (
        SELECT
          c.id,
          c.status,
          COALESCE(c.unread_admin, 0)::int AS unread_admin,
          (SELECT COUNT(*)::int FROM chat_messages m WHERE m.conversation_id = c.id) AS total_msgs,
          (SELECT COUNT(*)::int FROM chat_messages m
           WHERE m.conversation_id = c.id
             AND m.sender_type = 'user'
             AND COALESCE(m.needs_admin_reply, FALSE) = TRUE
             AND COALESCE(m.escalation_resolved, FALSE) = FALSE) AS pending_q
        FROM chat_conversations c
      )
      SELECT
        COUNT(*) FILTER (WHERE total_msgs > 0)::int AS total_conversations,
        COUNT(*) FILTER (WHERE total_msgs > 0 AND (pending_q > 0 OR status = 'waiting_admin' OR (status = 'admin_joined' AND unread_admin > 0)))::int AS waiting_conversations,
        COALESCE(SUM(GREATEST(pending_q, CASE WHEN status IN ('waiting_admin', 'admin_joined') AND unread_admin > 0 THEN 1 ELSE 0 END)) FILTER (WHERE total_msgs > 0), 0)::int AS total_pending_questions,
        COUNT(*) FILTER (WHERE total_msgs > 0 AND pending_q = 0 AND status = 'admin_joined')::int AS active_admin_conversations,
        COUNT(*) FILTER (WHERE total_msgs > 0 AND pending_q = 0 AND status = 'bot_active')::int AS bot_handled_conversations,
        COUNT(*) FILTER (WHERE total_msgs > 0 AND pending_q = 0 AND status = 'resolved')::int AS resolved_conversations
      FROM conv_stats;
    `);
    const summary = summaryRes.recordset?.[0] || {
      total_conversations: 0,
      waiting_conversations: 0,
      total_pending_questions: 0,
      active_admin_conversations: 0,
      bot_handled_conversations: 0,
      resolved_conversations: 0
    };

    const params = {};
    const whereClauses = [`base.total_messages > 0`];

    if (status === 'waiting_admin') {
      whereClauses.push(`(base.pending_count > 0 OR base.status = 'waiting_admin' OR (base.status = 'admin_joined' AND base.unread_admin > 0))`);
    } else if (status === 'admin_joined') {
      whereClauses.push(`base.status = 'admin_joined'`);
    } else if (status === 'bot_active') {
      whereClauses.push(`base.pending_count = 0 AND base.status = 'bot_active'`);
    } else if (status === 'resolved') {
      whereClauses.push(`base.pending_count = 0 AND base.status = 'resolved'`);
    }

    if (search) {
      params.kw = `%${search}%`;
      whereClauses.push(`(
        COALESCE(base.customer_name, '') ILIKE @kw
        OR COALESCE(base.customer_email, '') ILIKE @kw
        OR COALESCE(base.customer_phone, '') ILIKE @kw
        OR COALESCE(base.latest_pending_question, '') ILIKE @kw
        OR COALESCE(base.last_message, '') ILIKE @kw
      )`);
    }

    const queryStr = `
      WITH base AS (
        SELECT
          c.id,
          c.session_id,
          c.user_id,
          COALESCE(c.is_pinned, FALSE) AS is_pinned,
          c.pinned_at,
          c.pinned_by,
          (c.user_id IS NULL) AS is_guest,
          CASE
            WHEN c.user_id IS NULL AND NOT COALESCE(c.is_pinned, FALSE)
            THEN c.created_at + INTERVAL '7 days'
            ELSE NULL
          END AS expires_at,
          COALESCE(NULLIF(u.FullName, ''), NULLIF(c.customer_name, ''), 'Khách vãng lai') AS customer_name,
          COALESCE(NULLIF(c.customer_email, ''), NULLIF(u.Email, '')) AS customer_email,
          COALESCE(NULLIF(c.customer_phone, ''), NULLIF(u.Phone, '')) AS customer_phone,
          u.AvatarUrl AS customer_avatar,
          c.status,
          COALESCE(c.unread_admin, 0)::int AS unread_admin,
          COALESCE(c.unread_customer, 0)::int AS unread_customer,
          c.last_escalated_at,
          c.created_at,
          c.updated_at,
          (SELECT COUNT(*)::int FROM chat_messages m WHERE m.conversation_id = c.id) AS total_messages,
          (SELECT COUNT(*)::int FROM chat_messages m WHERE m.conversation_id = c.id AND m.sender_type = 'user') AS user_messages_count,
          (SELECT COUNT(*)::int FROM chat_messages m
           WHERE m.conversation_id = c.id
             AND m.sender_type = 'user'
             AND COALESCE(m.needs_admin_reply, FALSE) = TRUE
             AND COALESCE(m.escalation_resolved, FALSE) = FALSE) AS pending_count,
          (SELECT m.message FROM chat_messages m
           WHERE m.conversation_id = c.id
             AND m.sender_type = 'user'
             AND COALESCE(m.needs_admin_reply, FALSE) = TRUE
             AND COALESCE(m.escalation_resolved, FALSE) = FALSE
           ORDER BY m.id DESC LIMIT 1) AS latest_pending_question,
          (SELECT m.escalation_reason FROM chat_messages m
           WHERE m.conversation_id = c.id
             AND m.sender_type = 'user'
             AND COALESCE(m.needs_admin_reply, FALSE) = TRUE
             AND COALESCE(m.escalation_resolved, FALSE) = FALSE
           ORDER BY m.id DESC LIMIT 1) AS latest_pending_reason,
          (SELECT m.created_at FROM chat_messages m
           WHERE m.conversation_id = c.id
             AND m.sender_type = 'user'
             AND COALESCE(m.needs_admin_reply, FALSE) = TRUE
             AND COALESCE(m.escalation_resolved, FALSE) = FALSE
           ORDER BY m.id DESC LIMIT 1) AS latest_pending_time,
          (SELECT m.message FROM chat_messages m WHERE m.conversation_id = c.id ORDER BY m.id DESC LIMIT 1) AS last_message,
          (SELECT m.sender_type FROM chat_messages m WHERE m.conversation_id = c.id ORDER BY m.id DESC LIMIT 1) AS last_sender_type,
          (SELECT m.created_at FROM chat_messages m WHERE m.conversation_id = c.id ORDER BY m.id DESC LIMIT 1) AS last_message_time
        FROM chat_conversations c
        LEFT JOIN Users u
          ON (c.user_id IS NOT NULL AND u.UserId = c.user_id)
          OR (c.user_id IS NULL AND c.customer_email IS NOT NULL AND c.customer_email <> '' AND LOWER(u.Email) = LOWER(c.customer_email))
      )
      SELECT *
      FROM base
      WHERE ${whereClauses.join(' AND ')}
      ORDER BY
        COALESCE(base.is_pinned, FALSE) DESC,
        (base.pending_count > 0) DESC,
        (base.status = 'waiting_admin') DESC,
        base.unread_admin DESC,
        COALESCE(base.latest_pending_time, base.updated_at) DESC
      LIMIT 60;
    `;

    const result = await db.query(queryStr, params);
    const rows = result.recordset || [];
    const serverHash = [
      `${summary.total_conversations}.${summary.waiting_conversations}.${summary.total_pending_questions}.${summary.active_admin_conversations}.${summary.bot_handled_conversations}.${summary.resolved_conversations}`,
      ...rows.map(r => `${r.id}:${r.status}:${r.unread_admin}:${r.pending_count}:${r.total_messages}:${Boolean(r.is_pinned)}`)
    ].join('|');

    if (clientHash && clientHash === serverHash) {
      return ok(res, null, 'Unchanged', { unchanged: true, hash: serverHash, summary });
    }

    return ok(res, rows, 'Lấy danh sách hội thoại thành công', { unchanged: false, hash: serverHash, summary });
  } catch (err) {
    next(err);
  }
});

/**
 * 5. GET /api/chat/admin/conversations/:id/messages — Chi tiết hội thoại + Danh sách câu hỏi chờ kèm ngữ cảnh (tương thích cả ID nén v5 & Object cũ)
 */
router.get('/admin/conversations/:id/messages', authenticate, requireAdmin, requirePinVerified, async (req, res, next) => {
  try {
    await ensureChatSchema();

    const id = parseInt(req.params.id, 10);
    if (!id) throw badRequest('ID hội thoại không hợp lệ.');
    const clientSig = String(req.query.clientSig || '').trim();

    const convRes = await db.query(`
      SELECT
        c.*,
        COALESCE(NULLIF(u.FullName, ''), NULLIF(c.customer_name, ''), 'Khách vãng lai') AS real_customer_name,
        COALESCE(NULLIF(c.customer_email, ''), NULLIF(u.Email, '')) AS real_customer_email,
        COALESCE(NULLIF(c.customer_phone, ''), NULLIF(u.Phone, '')) AS real_customer_phone,
        u.AvatarUrl AS real_customer_avatar
      FROM chat_conversations c
      LEFT JOIN Users u
        ON (c.user_id IS NOT NULL AND u.UserId = c.user_id)
        OR (c.user_id IS NULL AND c.customer_email IS NOT NULL AND c.customer_email <> '' AND LOWER(u.Email) = LOWER(c.customer_email))
      WHERE c.id = @id
      LIMIT 1
    `, { id });

    if (convRes.recordset.length === 0) throw notFound('Hội thoại không tồn tại.');
    const conv = convRes.recordset[0];
    conv.customer_name = conv.real_customer_name || conv.customer_name;
    conv.customer_email = conv.real_customer_email || conv.customer_email;
    conv.customer_phone = conv.real_customer_phone || conv.customer_phone;
    conv.customer_avatar = conv.real_customer_avatar || null;
    conv.is_pinned = Boolean(conv.is_pinned);
    conv.is_guest = conv.user_id == null;
    conv.expires_at = (conv.is_guest && !conv.is_pinned && conv.created_at)
      ? new Date(new Date(conv.created_at).getTime() + 7 * 24 * 60 * 60 * 1000).toISOString()
      : null;

    if (Number(conv.unread_admin || 0) > 0) {
      await db.query(`UPDATE chat_conversations SET unread_admin = 0 WHERE id = @id`, { id });
      conv.unread_admin = 0;
    }
    await markAdminChatNotifRead(id);

    // Kiểm tra chữ ký trạng thái siêu nhẹ trước khi kéo toàn bộ bảng tin nhắn (tiết kiệm băng thông khi Admin đang mở khung chat)
    const sigRes = await db.query(`
      SELECT
        COUNT(*)::int AS total_cnt,
        COALESCE(MAX(id), 0)::int AS max_id,
        COALESCE(STRING_AGG(
          CASE WHEN sender_type = 'user' AND COALESCE(needs_admin_reply, FALSE) = TRUE AND COALESCE(escalation_resolved, FALSE) = FALSE
               THEN id::text ELSE NULL END, ',' ORDER BY id ASC
        ), '') AS pending_ids
      FROM chat_messages
      WHERE conversation_id = @cid
    `, { cid: id });
    const sigRow = sigRes.recordset?.[0] || {};
    const serverSig = `${id}:${conv.status}:${Boolean(conv.is_pinned)}:${sigRow.total_cnt || 0}:${sigRow.max_id || 0}:${sigRow.pending_ids || ''}`;

    if (clientSig && clientSig === serverSig) {
      return ok(res, { unchanged: true, sig: serverSig });
    }

    const msgsRes = await db.query(`
      SELECT id, conversation_id, sender_type, sender_name, message, is_escalation,
             COALESCE(needs_admin_reply, FALSE) AS needs_admin_reply,
             COALESCE(escalation_resolved, FALSE) AS escalation_resolved,
             escalation_reason, context_snapshot, reply_to_message_id, reply_to_preview, created_at
      FROM chat_messages
      WHERE conversation_id = @cid
      ORDER BY created_at ASC, id ASC
    `, { cid: id });

    const allMsgs = msgsRes.recordset || [];
    const msgById = new Map(allMsgs.map(m => [Number(m.id), m]));

    // Khôi phục danh sách câu hỏi chờ Admin kèm ngữ cảnh trước đó (hỗ trợ cả mảng ID số nguyên v5 lẫn mảng Object cũ)
    const pendingQuestions = [];
    allMsgs.forEach((m, idx) => {
      if (
        m.sender_type === 'user' &&
        Boolean(m.needs_admin_reply) &&
        !Boolean(m.escalation_resolved)
      ) {
        let priorContext = [];
        if (m.context_snapshot) {
          try {
            const parsed = typeof m.context_snapshot === 'string'
              ? JSON.parse(m.context_snapshot)
              : m.context_snapshot;
            if (Array.isArray(parsed) && parsed.length > 0) {
              if (typeof parsed[0] === 'number' || typeof parsed[0] === 'string') {
                priorContext = parsed
                  .map(pid => msgById.get(Number(pid)))
                  .filter(Boolean)
                  .map(pm => ({
                    id: pm.id,
                    sender_type: pm.sender_type,
                    sender_name: pm.sender_name,
                    message: String(pm.message || '').slice(0, 350),
                    created_at: pm.created_at
                  }));
              } else if (typeof parsed[0] === 'object') {
                priorContext = parsed;
              }
            }
          } catch (_) {
            priorContext = [];
          }
        }
        if (!priorContext || priorContext.length === 0) {
          priorContext = allMsgs.slice(Math.max(0, idx - 4), idx).map(pm => ({
            id: pm.id,
            sender_type: pm.sender_type,
            sender_name: pm.sender_name,
            message: String(pm.message || '').slice(0, 350),
            created_at: pm.created_at
          }));
        }

        const followUpUserMsgs = allMsgs
          .slice(idx + 1)
          .filter(fm => fm.sender_type === 'user')
          .length;

        pendingQuestions.push({
          id: m.id,
          question: m.message,
          sender_name: m.sender_name || conv.customer_name || 'Khách hàng',
          reason: m.escalation_reason || 'not_understood',
          created_at: m.created_at,
          priorContext,
          followUpUserMsgs
        });
      }
    });

    return ok(res, {
      unchanged: false,
      sig: serverSig,
      conversation: conv,
      messages: allMsgs,
      pendingQuestions
    });
  } catch (err) {
    next(err);
  }
});

/**
 * 6. POST /api/chat/admin/conversations/:id/reply — Admin phản hồi trực tiếp (hỗ trợ trích dẫn câu hỏi trước đó của khách)
 */
router.post('/admin/conversations/:id/reply', authenticate, requireAdmin, requirePinVerified, async (req, res, next) => {
  try {
    await ensureChatSchema();

    const id = parseInt(req.params.id, 10);
    const replyText = String(req.body.message || '').trim();
    const rawReplyToId = req.body.replyToMessageId ? parseInt(req.body.replyToMessageId, 10) : null;
    const resolveAll = Boolean(req.body.resolveAll);

    if (!id || !replyText) throw badRequest('Thiếu nội dung phản hồi.');

    // Anti-duplicate guard 2s cho Admin tránh bấm đúp gửi 2 lần
    const dupAdminRes = await db.query(`
      SELECT *, EXTRACT(EPOCH FROM (NOW() - created_at)) AS age_seconds
      FROM chat_messages
      WHERE conversation_id = @cid AND sender_type = 'admin'
      ORDER BY id DESC LIMIT 1
    `, { cid: id });
    if (dupAdminRes.recordset.length > 0) {
      const prevAdmin = dupAdminRes.recordset[0];
      const ageSec = Number(prevAdmin.age_seconds ?? 999);
      if (String(prevAdmin.message || '').trim() === replyText && ageSec >= -1 && ageSec < 2.2) {
        return ok(res, prevAdmin, 'Đã gửi phản hồi tới khách hàng');
      }
    }

    const adminName = (req.dbUser && req.dbUser.FullName) || req.user.fullName || req.user.FullName || req.user.name || 'Admin Showroom';

    // Tìm câu hỏi khách đang chờ trả lời để trích dẫn logic (nếu Admin chọn cụ thể hoặc tự động lấy câu hỏi đang chờ)
    let targetQuestion = null;
    if (rawReplyToId) {
      const qRes = await db.query(`
        SELECT id, message FROM chat_messages
        WHERE id = @mid AND conversation_id = @cid
        LIMIT 1
      `, { mid: rawReplyToId, cid: id });
      targetQuestion = qRes.recordset?.[0] || null;
    } else {
      // Nếu chỉ có 1 câu hỏi đang chờ Admin hoặc lấy câu hỏi chờ gần nhất
      const autoQRes = await db.query(`
        SELECT id, message FROM chat_messages
        WHERE conversation_id = @cid
          AND sender_type = 'user'
          AND COALESCE(needs_admin_reply, FALSE) = TRUE
          AND COALESCE(escalation_resolved, FALSE) = FALSE
        ORDER BY id ASC
        LIMIT 1
      `, { cid: id });
      targetQuestion = autoQRes.recordset?.[0] || null;
    }

    const replyToId = targetQuestion ? Number(targetQuestion.id) : null;
    const replyPreview = targetQuestion ? String(targetQuestion.message || '').slice(0, 220) : null;

    // Lưu tin nhắn Admin kèm trích dẫn câu hỏi của khách
    const insMsg = await db.query(`
      INSERT INTO chat_messages (conversation_id, sender_type, sender_name, message, reply_to_message_id, reply_to_preview)
      VALUES (@cid, 'admin', @name, @msg, @rtid, @rprev)
      RETURNING *
    `, {
      cid: id,
      name: adminName,
      msg: replyText,
      rtid: replyToId,
      rprev: replyPreview
    });

    // Đánh dấu câu hỏi đã được Admin giải đáp
    if (resolveAll) {
      await db.query(`
        UPDATE chat_messages
        SET escalation_resolved = TRUE
        WHERE conversation_id = @cid AND COALESCE(needs_admin_reply, FALSE) = TRUE
      `, { cid: id });
    } else if (replyToId) {
      await db.query(`
        UPDATE chat_messages
        SET escalation_resolved = TRUE
        WHERE id = @mid AND conversation_id = @cid
      `, { mid: replyToId, cid: id });
    }

    const remainingPending = await getPendingAdminCount(id);
    const nextStatus = remainingPending > 0 ? 'waiting_admin' : 'admin_joined';

    await db.query(`
      UPDATE chat_conversations
      SET status = @st,
          pending_admin_count = @pcnt,
          unread_customer = COALESCE(unread_customer, 0) + 1,
          unread_admin = 0,
          updated_at = NOW()
      WHERE id = @id
    `, {
      st: nextStatus,
      pcnt: remainingPending,
      id
    });

    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'REPLY_CHAT',
      targetType: 'chat_conversation',
      targetId: String(id),
      summary: `Trả lời hội thoại #${id}${replyToId ? ` (trích dẫn câu hỏi #${replyToId})` : ''}: "${replyText.slice(0, 100)}"`
    });

    return ok(res, insMsg.recordset[0], 'Đã gửi phản hồi tới khách hàng', {
      remainingPending,
      status: nextStatus
    });
  } catch (err) {
    next(err);
  }
});

/**
 * 7. PUT /api/chat/admin/conversations/:id/questions/:msgId/resolve — Đánh dấu đã xử lý 1 câu hỏi chờ
 */
router.put('/admin/conversations/:id/questions/:msgId/resolve', authenticate, requireAdmin, requirePinVerified, async (req, res, next) => {
  try {
    await ensureChatSchema();

    const id = parseInt(req.params.id, 10);
    const msgId = parseInt(req.params.msgId, 10);
    if (!id || !msgId) throw badRequest('Tham số không hợp lệ.');

    await db.query(`
      UPDATE chat_messages
      SET escalation_resolved = TRUE
      WHERE id = @mid AND conversation_id = @cid
    `, { mid: msgId, cid: id });

    const remainingPending = await getPendingAdminCount(id);
    const allCleared = remainingPending === 0;
    const nextStatus = allCleared ? 'bot_active' : 'waiting_admin';

    await db.query(`
      UPDATE chat_conversations
      SET pending_admin_count = @pcnt::int,
          status = CASE WHEN @pcnt::int = 0 THEN 'bot_active' ELSE 'waiting_admin' END,
          unread_customer = COALESCE(unread_customer, 0) + CASE WHEN @pcnt::int = 0 THEN 1 ELSE 0 END,
          updated_at = NOW()
      WHERE id = @id
    `, { pcnt: remainingPending, id });

    if (allCleared) {
      await db.query(`
        INSERT INTO chat_messages (conversation_id, sender_type, sender_name, message, is_escalation)
        VALUES (@cid, 'bot', 'Bé Bot AI Săn Xe', @msg, FALSE)
      `, {
        cid: id,
        msg: 'Admin Showroom đã hoàn tất hỗ trợ yêu cầu vừa rồi ạ. Từ giờ **Bé Bot AI** đã sẵn sàng tiếp tục tư vấn xe, báo giá Box/Card và tra cứu đơn hàng cho anh/chị 24/7 nhé!'
      });
    }

    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'RESOLVE_CHAT_QUESTION',
      targetType: 'chat_message',
      targetId: `${id}:${msgId}`,
      summary: `Đánh dấu đã xử lý câu hỏi #${msgId} trong hội thoại #${id}${allCleared ? ' (bàn giao lại Bé Bot AI)' : ''}`
    });

    return ok(
      res,
      { id, msgId, remainingPending, status: nextStatus, handedBackToBot: allCleared },
      allCleared ? 'Đã đánh dấu xử lý xong & bàn giao lại cho Bé Bot AI' : 'Đã đánh dấu xử lý câu hỏi'
    );
  } catch (err) {
    next(err);
  }
});

/**
 * 8. PUT /api/chat/admin/conversations/:id/status — Admin đổi trạng thái hội thoại (hoàn tất / chuyển lại AI Bot)
 */
router.put('/admin/conversations/:id/status', authenticate, requireAdmin, requirePinVerified, async (req, res, next) => {
  try {
    await ensureChatSchema();

    const id = parseInt(req.params.id, 10);
    const newStatus = String(req.body.status || 'resolved').trim();
    if (!id) throw badRequest('ID hội thoại không hợp lệ.');

    const prevRes = await db.query('SELECT status FROM chat_conversations WHERE id = @id LIMIT 1', { id });
    const prevStatus = prevRes.recordset?.[0]?.status || '';

    if (newStatus === 'resolved' || newStatus === 'bot_active') {
      await db.query(`
        UPDATE chat_messages
        SET escalation_resolved = TRUE
        WHERE conversation_id = @cid AND COALESCE(needs_admin_reply, FALSE) = TRUE
      `, { cid: id });
    }

    const remainingPending = await getPendingAdminCount(id);
    const shouldNotifyHandback = (newStatus === 'resolved' || newStatus === 'bot_active')
      && (prevStatus === 'waiting_admin' || prevStatus === 'admin_joined');

    await db.query(`
      UPDATE chat_conversations
      SET status = @st,
          pending_admin_count = @pcnt,
          unread_admin = 0,
          unread_customer = COALESCE(unread_customer, 0) + @bumpCust,
          updated_at = NOW()
      WHERE id = @id
    `, { st: newStatus, pcnt: remainingPending, bumpCust: shouldNotifyHandback ? 1 : 0, id });

    if (shouldNotifyHandback) {
      const handbackMsg = newStatus === 'resolved'
        ? 'Admin Showroom đã đánh dấu hoàn tất phiên hỗ trợ này ạ. Cảm ơn anh/chị đã tin tưởng **MINI GT Biên Hòa** — bất cứ khi nào cần tư vấn xe hay kiểm tra đơn hàng, **Bé Bot AI** luôn sẵn sàng hỗ trợ ngay nhé!'
        : 'Admin đã bàn giao lại cuộc trò chuyện cho **Bé Bot AI** ạ! Anh/chị cần tìm mẫu xe, xem giá Box/Card hay mã giảm giá cứ nhắn em hỗ trợ ngay lập tức nhé!';
      await db.query(`
        INSERT INTO chat_messages (conversation_id, sender_type, sender_name, message, is_escalation)
        VALUES (@cid, 'bot', 'Bé Bot AI Săn Xe', @msg, FALSE)
      `, { cid: id, msg: handbackMsg });
    }

    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'UPDATE_CHAT_STATUS',
      targetType: 'chat_conversation',
      targetId: String(id),
      summary: `Đổi trạng thái hội thoại #${id} sang "${newStatus}"`
    });

    return ok(res, { id, status: newStatus, pendingAdminCount: remainingPending }, 'Cập nhật trạng thái hội thoại thành công');
  } catch (err) {
    next(err);
  }
});

/**
 * 8b. PATCH /api/chat/admin/conversations/:id/pin — Admin ghim / lưu vĩnh viễn hội thoại (miễn trừ xóa sau 7 ngày)
 */
router.patch('/admin/conversations/:id/pin', authenticate, requireAdmin, requirePinVerified, async (req, res, next) => {
  try {
    await ensureChatSchema();

    const id = parseInt(req.params.id, 10);
    if (!id) throw badRequest('ID hội thoại không hợp lệ.');

    const curRes = await db.query('SELECT id, COALESCE(is_pinned, FALSE) AS is_pinned FROM chat_conversations WHERE id = @id LIMIT 1', { id });
    if (!curRes.recordset || curRes.recordset.length === 0) {
      throw notFound('Hội thoại không tồn tại.');
    }
    const currentPinned = Boolean(curRes.recordset[0].is_pinned);
    const nextPinned = (req.body && req.body.isPinned !== undefined)
      ? Boolean(req.body.isPinned)
      : !currentPinned;
    const adminId = req.user ? Number(req.user.userId || 0) || null : null;

    const updRes = await db.query(`
      UPDATE chat_conversations
      SET is_pinned = @isPinned::boolean,
          pinned_at = CASE WHEN @isPinned::boolean THEN NOW() ELSE NULL::timestamp END,
          pinned_by = CASE WHEN @isPinned::boolean THEN @adminId::int ELSE NULL::int END
      WHERE id = @id::int
      RETURNING id, user_id, is_pinned, pinned_at, pinned_by
    `, { id, isPinned: nextPinned, adminId });

    const updated = updRes.recordset[0];
    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: nextPinned ? 'PIN_CHAT' : 'UNPIN_CHAT',
      targetType: 'chat_conversation',
      targetId: String(id),
      summary: `${nextPinned ? 'Ghim' : 'Bỏ ghim'} hội thoại #${id}`
    });

    return ok(res, {
      id: Number(updated.id),
      isPinned: Boolean(updated.is_pinned),
      is_pinned: Boolean(updated.is_pinned),
      pinnedAt: updated.pinned_at || null,
      pinned_at: updated.pinned_at || null,
      pinnedBy: updated.pinned_by != null ? Number(updated.pinned_by) : null,
      isGuest: updated.user_id == null
    }, nextPinned ? 'Đã ghim và lưu vĩnh viễn cuộc hội thoại' : 'Đã bỏ ghim cuộc hội thoại');
  } catch (err) {
    next(err);
  }
});

/**
 * 9. DELETE /api/chat/admin/conversations/:id — Admin xóa cuộc hội thoại không cần thiết
 */
router.delete('/admin/conversations/:id', authenticate, requireAdmin, requirePinVerified, async (req, res, next) => {
  try {
    await ensureChatSchema();

    const id = parseInt(req.params.id, 10);
    if (!id) throw badRequest('ID hội thoại không hợp lệ.');

    const deleted = await db.withTransaction(async (q) => {
      await q(`DELETE FROM chat_messages WHERE conversation_id = @id`, { id });
      const delRes = await q(`DELETE FROM chat_conversations WHERE id = @id RETURNING id`, { id });
      return (delRes.recordset || []).length > 0;
    });

    if (!deleted) throw notFound('Hội thoại không tồn tại.');

    await auditService.logAdminAction({
      req,
      adminUser: req.dbUser,
      action: 'DELETE_CHAT',
      targetType: 'chat_conversation',
      targetId: String(id),
      summary: `Xóa hội thoại #${id}`
    });

    return ok(res, { id, deletedId: id }, 'Đã xóa cuộc hội thoại');
  } catch (err) {
    next(err);
  }
});

module.exports = router;
