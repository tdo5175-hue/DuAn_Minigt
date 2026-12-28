/**
 * AI AGENT SERVICE — TOOL-CALLING + CONTROLLED THINKING + 4-TIER FALLBACK + QUOTA TELEMETRY
 * -----------------------------------------------------------------------------------------
 * Tier 1: Google Gemini (Thinking + Native Function Calling against live PostgreSQL)
 * Tier 2: Groq Cloud (Fast OpenAI-compatible Function Calling backup on 429/timeout)
 * Tier 3: Cloudflare Workers AI (OpenAI-compatible Edge LLM backup — 10,000 Neurons/day free)
 * Tier 4: Local Rule Engine (runEngine() in aiChatService.js — zero-token guaranteed uptime)
 *
 * Security & Integrity Guardrails:
 * - Zero hallucinated prices/stock/orders: all numbers come strictly from backend tools.
 * - Strict PII isolation: personal order/loyalty tools use ONLY verified JWT userId.
 * - Anti-spam per-session rate guard protects daily Free Tier RPD quota.
 * - Daily usage telemetry aggregated cleanly in PostgreSQL `ai_usage_daily` (UTC+7).
 */
const fs = require('fs');
const path = require('path');
const db = require('../config/db');
const settingsService = require('./settingsService');
const couponService = require('./couponService');
const orderService = require('./orderService');
const loyaltyService = require('./loyaltyService');

// Lazy-loaded Vietnamese administrative address datasets (34 new 2-level & 63 old 3-level)
let _vnAddrCache = null;

function expandAddressShorthands(str) {
  return String(str || '')
    .replace(/\b(?:q|quan)\.?\s*0*(\d{1,2})\b/gi, 'quan $1')
    .replace(/\b(?:p|phuong)\.?\s*0*(\d{1,2})\b/gi, 'phuong $1')
    .replace(/\b(tphcm|tp\s*hcm|tp\.hcm|hcm|sai\s*gon|saigon|\bsg\b)\b/gi, 'ho chi minh')
    .replace(/\b(tp\s*hn|tphn|\bhn\b)\b/gi, 'ha noi')
    .replace(/\b(brvt|ba\s*ria\s*vung\s*tau|vung\s*tau)\b/gi, 'ba ria - vung tau')
    .replace(/\b(tt\s*hue|t\.t\.hue|thua\s*thien\s*hue)\b/gi, 'hue')
    .replace(/\b(hoa\s*binh)\b/gi, 'hoa binh')
    .replace(/\b(dak\s*lak|dac\s*lac)\b/gi, 'dak lak')
    .replace(/\b(dak\s*nong|dac\s*nong)\b/gi, 'dak nong');
}

function stripAdminUnitPrefix(str) {
  return expandAddressShorthands(normVi(str))
    .replace(/^(thanh pho|tinh|tp\.?|quan|q\.?|huyen|h\.?|thi xa|tx\.?|phuong|p\.?|xa|x\.?|thi tran|tt\.?|dac khu)\s+/g, '')
    .replace(/^0+(\d+)$/, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function loadVnAddressDatasets() {
  if (_vnAddrCache) return _vnAddrCache;
  const loadJson = (rel) => {
    try {
      const p = path.resolve(__dirname, '../../data', rel);
      return JSON.parse(fs.readFileSync(p, 'utf8'));
    } catch (_) {
      return [];
    }
  };
  const newRaw = loadJson('vn-address-new.json');
  const oldRaw = loadJson('vn-address-old.json');
  const prep = (list, isOld) => (Array.isArray(list) ? list : []).map(p => ({
    code: String(p.code),
    name: p.name,
    norm: stripAdminUnitPrefix(p.name),
    wards: !isOld && Array.isArray(p.wards)
      ? p.wards.map(w => ({ code: String(w.code), name: w.name, norm: stripAdminUnitPrefix(w.name) }))
      : [],
    districts: isOld && Array.isArray(p.districts)
      ? p.districts.map(d => ({
          code: String(d.code),
          name: d.name,
          norm: stripAdminUnitPrefix(d.name),
          fullNorm: expandAddressShorthands(normVi(d.name)).replace(/\s+/g, ' ').trim(),
          wards: Array.isArray(d.wards)
            ? d.wards.map(w => ({ code: String(w.code), name: w.name, norm: stripAdminUnitPrefix(w.name) }))
            : []
        }))
      : []
  }));

  const newList = prep(newRaw, false);
  const oldList = prep(oldRaw, true);
  const newByNorm = new Map(newList.map(p => [p.norm, p]));

  // 1. Tự động suy ra bảng ánh xạ 29 tỉnh cũ đã sáp nhập -> 34 tỉnh mới trực tiếp từ dữ liệu Phường/Xã chung
  const mergedOldToNewMap = new Map();
  for (const op of oldList) {
    if (newByNorm.has(op.norm)) continue;
    const oldTokens = new Set([op.norm]);
    for (const d of op.districts) {
      if (d.norm && d.norm.length >= 4) oldTokens.add(d.norm);
      for (const w of d.wards) {
        if (w.norm && w.norm.length >= 5) oldTokens.add(w.norm);
      }
    }
    let bestNewProv = null;
    let bestShared = 0;
    for (const np of newList) {
      let shared = 0;
      for (const nw of np.wards) {
        if (oldTokens.has(nw.norm)) shared += 1;
      }
      if (shared > bestShared) {
        bestShared = shared;
        bestNewProv = np;
      }
    }
    if (bestNewProv && bestShared >= 5) {
      mergedOldToNewMap.set(op.norm, bestNewProv);
    }
  }

  // 2. Chỉ mục suy luận Tỉnh/TP khi khách quên ghi tên Tỉnh (VD: "TP. Biên Hòa" -> Đồng Nai, "Quận 1" -> TP.HCM)
  const distBareBuckets = new Map();
  const distFullBuckets = new Map();
  for (const op of oldList) {
    for (const d of op.districts) {
      if (d.norm && d.norm.length >= 4 && !/^\d+$/.test(d.norm)) {
        if (!distBareBuckets.has(d.norm)) distBareBuckets.set(d.norm, []);
        distBareBuckets.get(d.norm).push({ prov: op, dist: d });
      }
      if (d.fullNorm) {
        if (!distFullBuckets.has(d.fullNorm)) distFullBuckets.set(d.fullNorm, []);
        distFullBuckets.get(d.fullNorm).push({ prov: op, dist: d });
      }
    }
  }
  const uniqueBareDistrictMap = new Map();
  for (const [k, arr] of distBareBuckets.entries()) {
    if (arr.length === 1) uniqueBareDistrictMap.set(k, arr[0]);
  }
  const uniqueFullDistrictMap = new Map();
  for (const [k, arr] of distFullBuckets.entries()) {
    if (arr.length === 1) uniqueFullDistrictMap.set(k, arr[0]);
  }

  _vnAddrCache = { newList, oldList, newByNorm, mergedOldToNewMap, uniqueBareDistrictMap, uniqueFullDistrictMap };
  return _vnAddrCache;
}

function normalizeProvinceAlias(normText) {
  return expandAddressShorthands(normText);
}

function suggestClosestWards(wardList, candidateNormSegs = [], limit = 3) {
  if (!Array.isArray(wardList) || !wardList.length) return [];
  const queryTokens = new Set(
    candidateNormSegs.join(' ').split(/\s+/).filter(w => w.length >= 2 && !/^\d+[a-z]?$/.test(w))
  );
  const scored = wardList.map(w => {
    const wTokens = (w.norm || '').split(/\s+/).filter(Boolean);
    let sc = 0;
    for (const wt of wTokens) {
      if (queryTokens.has(wt)) sc += 10;
    }
    for (const seg of candidateNormSegs) {
      if (seg && w.norm && (w.norm.includes(seg) || seg.includes(w.norm))) sc += 14;
    }
    return { name: w.name, sc };
  }).filter(x => x.sc > 0).sort((a, b) => b.sc - a.sc);
  return (scored.length ? scored : wardList.slice(0, limit)).slice(0, limit).map(x => x.name);
}

function validateVietnameseAddress(rawAddress) {
  const original = String(rawAddress || '').trim();
  if (original.length < 5) {
    return {
      valid: false,
      missing_fields: ['Số nhà/Tên đường', 'Phường/Xã', 'Tỉnh/Thành phố'],
      hint: 'Địa chỉ quá ngắn. Vui lòng nhập đầy đủ: Số nhà/Đường, Phường/Xã, (Quận/Huyện nếu địa chỉ cũ 63 tỉnh), Tỉnh/Thành phố.'
    };
  }

  const {
    newList,
    oldList,
    newByNorm,
    mergedOldToNewMap,
    uniqueBareDistrictMap,
    uniqueFullDistrictMap
  } = loadVnAddressDatasets();

  const fullNorm = normalizeProvinceAlias(normVi(original).replace(/[.,;/\-]+/g, ' ').replace(/\s+/g, ' ').trim());
  const parts = original.split(/[,;\n]+/).map(s => s.trim()).filter(Boolean);
  const rawNormParts = parts.map(p => expandAddressShorthands(normVi(p)).replace(/\s+/g, ' ').trim());
  const normParts = parts.map(p => normalizeProvinceAlias(stripAdminUnitPrefix(p)));

  const DIST_ONLY_PREFIX_RE = /^(thanh pho|tp\.?|tinh|quan|q\.?|huyen|h\.?|thi xa|tx\.?)\s+/;
  const WARD_ONLY_PREFIX_RE = /^(phuong|p\.?|xa|x\.?|thi tran|tt\.?)\s+/;

  const matchInList = (items, queryFull, queryParts, kind = '', excludeSegIdx = -1) => {
    let best = null;
    for (const it of items) {
      if (!it.norm) continue;
      // Exact segment match beats substring match (respecting explicit unit prefixes)
      const segIdx = queryParts.findIndex((seg, idx) => {
        if (idx === excludeSegIdx) return false;
        const rawSeg = rawNormParts[idx] || '';
        if (kind === 'ward' && DIST_ONLY_PREFIX_RE.test(rawSeg)) return false;
        if (kind === 'district' && WARD_ONLY_PREFIX_RE.test(rawSeg)) return false;
        if (kind === 'ward' && /^\d+$/.test(it.norm) && !WARD_ONLY_PREFIX_RE.test(rawSeg)) return false;
        if (kind === 'district' && /^\d+$/.test(it.norm) && !DIST_ONLY_PREFIX_RE.test(rawSeg)) return false;
        return seg === it.norm || seg.endsWith(` ${it.norm}`);
      });
      if (segIdx >= 0) {
        const rawSeg = rawNormParts[segIdx] || '';
        const prefixBonus = (kind === 'ward' && WARD_ONLY_PREFIX_RE.test(rawSeg))
          || (kind === 'district' && DIST_ONLY_PREFIX_RE.test(rawSeg))
          ? 40
          : 0;
        const sc = 100 + prefixBonus + it.norm.length;
        if (!best || sc > best.score) best = { item: it, score: sc, segIdx };
        continue;
      }
      // Fallback full-text match (for comma-less addresses), guarded against numeric/prefix confusion
      if (/^\d+$/.test(it.norm)) continue;
      const escaped = it.norm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const fullQuery = kind === 'ward'
        ? queryFull.replace(new RegExp(`\\b(?:thanh pho|tp|tinh|quan|q|huyen|h|thi xa|tx)\\s+${escaped}\\b`, 'g'), '')
        : queryFull;
      const re = new RegExp(`(?:^|\\s)${escaped}(?:\\s|$)`);
      if (re.test(fullQuery)) {
        const sc = 50 + it.norm.length;
        if (!best || sc > best.score) best = { item: it, score: sc, segIdx: -1 };
      }
    }
    return best;
  };

  // Try 34-province NEW (2-level) and 63-province OLD (3-level)
  let newProvMatch = matchInList(newList, fullNorm, normParts, 'province');
  let oldProvMatch = matchInList(oldList, fullNorm, normParts, 'province');
  let inferredProvince = false;
  let inferredDistEntry = null;

  // Tự động suy luận Tỉnh/TP nếu khách quên ghi Tỉnh nhưng có ghi rõ Quận/TP trực thuộc duy nhất (VD: "TP. Biên Hòa", "Quận 1", "Q. Bình Thạnh")
  if (!newProvMatch && !oldProvMatch) {
    for (let i = rawNormParts.length - 1; i >= 0; i--) {
      const fullSeg = rawNormParts[i];
      const bareSeg = normParts[i];
      const hit = uniqueFullDistrictMap.get(fullSeg) || uniqueBareDistrictMap.get(bareSeg);
      if (hit) {
        oldProvMatch = { item: hit.prov, score: 95, segIdx: i };
        inferredDistEntry = hit.dist;
        inferredProvince = true;
        const mappedNew = newByNorm.get(hit.prov.norm) || mergedOldToNewMap.get(hit.prov.norm);
        if (mappedNew) newProvMatch = { item: mappedNew, score: 90, segIdx: -1 };
        break;
      }
    }
  }

  let bestOld = null;
  let hasExplicitOldDistrict = false;
  if (oldProvMatch) {
    const prov = oldProvMatch.item;
    const distMatch = inferredDistEntry
      ? { item: inferredDistEntry, score: 110 }
      : matchInList(prov.districts, fullNorm, normParts, 'district');
    if (distMatch) {
      hasExplicitOldDistrict = true;
      const wardMatch = matchInList(distMatch.item.wards, fullNorm, normParts, 'ward');
      bestOld = { prov, dist: distMatch.item, ward: wardMatch?.item || null, matchedCount: wardMatch ? 3 : 2, explicitDist: true };
    } else {
      // Chỉ dò phường cũ 2 cấp khi khách KHÔNG ghi Quận/Huyện (ưu tiên hệ 34 tỉnh mới trước nếu khớp)
      const matchingOldDists = [];
      for (const d of prov.districts) {
        const wm = matchInList(d.wards, fullNorm, normParts, 'ward');
        if (wm && wm.score >= 100) {
          matchingOldDists.push({ dist: d, ward: wm.item });
        }
      }
      if (matchingOldDists.length === 1) {
        bestOld = { prov, dist: matchingOldDists[0].dist, ward: matchingOldDists[0].ward, matchedCount: 2.5, explicitDist: false };
      } else {
        bestOld = { prov, dist: null, ward: null, matchedCount: 1, explicitDist: false };
      }
    }
  }

  let bestNew = null;
  if (newProvMatch) {
    const prov = newProvMatch.item;
    const wardMatch = matchInList(prov.wards, fullNorm, normParts, 'ward');
    bestNew = { prov, ward: wardMatch?.item || null, matchedCount: wardMatch ? 2 : 1 };
  }

  const buildStreetDetail = (matchedNorms) => {
    const kept = [];
    for (let i = 0; i < parts.length; i++) {
      const rawSeg = parts[i];
      const cleaned = normalizeProvinceAlias(stripAdminUnitPrefix(rawSeg));
      const fullSeg = rawNormParts[i] || '';
      if (matchedNorms.some(mn => mn && (cleaned === mn || fullSeg === mn || cleaned.endsWith(` ${mn}`)))) continue;
      kept.push(rawSeg);
    }
    return kept.join(', ').trim();
  };

  // CASE 1: Địa chỉ CŨ 63 tỉnh đầy đủ 3 cấp (Tỉnh/TP + Quận/Huyện + Phường/Xã hợp lệ trong đúng Quận/Huyện đó)
  if (bestOld && bestOld.dist && bestOld.ward && bestOld.explicitDist) {
    const street = buildStreetDetail([bestOld.prov.norm, bestOld.dist.norm, bestOld.dist.fullNorm, bestOld.ward.norm]);
    if (!street || street.length < 2) {
      return {
        valid: false,
        address_type: 'old',
        address_system: 'old_63',
        address_system_label: 'Địa chỉ CŨ trước sáp nhập (63 Tỉnh/TP — 3 cấp)',
        province_name: bestOld.prov.name,
        district_name: bestOld.dist.name,
        ward_name: bestOld.ward.name,
        missing_fields: ['Số nhà / Tên đường cụ thể'],
        hint: `Đã nhận diện Địa chỉ CŨ 63 tỉnh (${bestOld.ward.name}, ${bestOld.dist.name}, ${bestOld.prov.name}) nhưng thiếu số nhà/tên đường cụ thể.`
      };
    }
    const composed = `${street}, ${bestOld.ward.name}, ${bestOld.dist.name}, ${bestOld.prov.name}`;
    return {
      valid: true,
      address_type: 'old',
      address_system: 'old_63',
      address_system_label: 'Địa chỉ CŨ trước sáp nhập (63 Tỉnh/TP — 3 cấp)',
      inferred_province: inferredProvince,
      province_code: bestOld.prov.code,
      province_name: bestOld.prov.name,
      district_code: bestOld.dist.code,
      district_name: bestOld.dist.name,
      ward_code: bestOld.ward.code,
      ward_name: bestOld.ward.name,
      street_detail: street,
      full_address: composed
    };
  }

  // CASE 2: Phát hiện khách TRỘN LẪN Quận/TP CŨ (63 tỉnh) với Phường/Xã MỚI sau sáp nhập (34 tỉnh)
  // VD: "123A Hàn Thuyên, P. Trấn Biên, TP. Biên Hòa, Đồng Nai" -> báo rõ lý do & đề xuất địa chỉ 2 cấp mới chuẩn!
  if (hasExplicitOldDistrict && bestOld && bestOld.dist && !bestOld.ward && bestNew && bestNew.ward) {
    const street = buildStreetDetail([bestOld.prov.norm, bestOld.dist.norm, bestOld.dist.fullNorm, bestNew.prov.norm, bestNew.ward.norm]);
    const suggestedNew = `${street || '<Số nhà/Đường>'}, ${bestNew.ward.name}, ${bestNew.prov.name}`;
    const oldSuggestions = suggestClosestWards(bestOld.dist.wards, normParts, 3);
    return {
      valid: false,
      mixed_old_new: true,
      address_system: 'mixed',
      province_name: bestNew.prov.name,
      district_name: bestOld.dist.name,
      ward_name: bestNew.ward.name,
      suggested_new_address: suggestedNew,
      suggested_wards: oldSuggestions,
      missing_fields: ['Xác nhận chuẩn 2 cấp MỚI hoặc Phường/Xã CŨ hợp lệ'],
      hint: `Địa chỉ đang trộn lẫn "${bestNew.ward.name}" (Phường/Xã MỚI sau sáp nhập — 34 tỉnh, 2 cấp) với "${bestOld.dist.name}" (cấp Quận/Huyện/TP CŨ — 63 tỉnh, 3 cấp). Nếu dùng địa chỉ MỚI 34 tỉnh (bỏ cấp Quận/TP), địa chỉ chuẩn là: "${suggestedNew}". Nếu dùng địa chỉ CŨ 63 tỉnh thuộc ${bestOld.dist.name}, gợi ý phường hợp lệ: ${oldSuggestions.join(', ')}.`
    };
  }

  // CASE 3: Địa chỉ MỚI 34 tỉnh chuẩn 2 cấp (Tỉnh/TP + Phường/Xã sau sáp nhập, không ghi kèm Quận/Huyện cũ)
  if (!hasExplicitOldDistrict && bestNew && bestNew.ward) {
    const street = buildStreetDetail([bestNew.prov.norm, bestNew.ward.norm]);
    if (!street || street.length < 2) {
      return {
        valid: false,
        address_type: 'new',
        address_system: 'new_34',
        address_system_label: 'Địa chỉ MỚI sau sáp nhập (34 Tỉnh/TP — 2 cấp)',
        province_name: bestNew.prov.name,
        ward_name: bestNew.ward.name,
        missing_fields: ['Số nhà / Tên đường cụ thể'],
        hint: `Đã nhận diện Địa chỉ MỚI 34 tỉnh 2 cấp (${bestNew.ward.name}, ${bestNew.prov.name}) nhưng thiếu số nhà/tên đường cụ thể.`
      };
    }
    const composed = `${street}, ${bestNew.ward.name}, ${bestNew.prov.name}`;
    return {
      valid: true,
      address_type: 'new',
      address_system: 'new_34',
      address_system_label: 'Địa chỉ MỚI sau sáp nhập (34 Tỉnh/TP — 2 cấp)',
      province_code: bestNew.prov.code,
      province_name: bestNew.prov.name,
      district_code: '',
      district_name: '',
      ward_code: bestNew.ward.code,
      ward_name: bestNew.ward.name,
      street_detail: street,
      full_address: composed
    };
  }

  // CASE 4: Khách ghi TỈNH CŨ ĐÃ SÁP NHẬP (1 trong 29 tỉnh cũ, VD Bình Dương / Bình Phước) kèm PHƯỜNG MỚI sau sáp nhập (VD P. Đồng Xoài / P. Thủ Dầu Một)
  if (oldProvMatch && !newProvMatch) {
    const mergedTargetNewProv = mergedOldToNewMap.get(oldProvMatch.item.norm);
    if (mergedTargetNewProv) {
      const qWithoutOldProv = fullNorm.replace(new RegExp(`(?:^|\\s)${oldProvMatch.item.norm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:\\s|$)`), ' ');
      const newWardInMerged = matchInList(mergedTargetNewProv.wards, qWithoutOldProv, normParts, 'ward', oldProvMatch.segIdx);
      if (newWardInMerged && (!bestOld || !bestOld.ward)) {
        const street = buildStreetDetail([
          oldProvMatch.item.norm,
          bestOld?.dist?.norm,
          bestOld?.dist?.fullNorm,
          mergedTargetNewProv.norm,
          newWardInMerged.item.norm
        ]);
        const suggestedNew = `${street || '<Số nhà/Đường>'}, ${newWardInMerged.item.name}, ${mergedTargetNewProv.name}`;
        return {
          valid: false,
          merged_province_redirect: true,
          address_system: 'merged_redirect',
          old_province_name: oldProvMatch.item.name,
          province_name: mergedTargetNewProv.name,
          ward_name: newWardInMerged.item.name,
          suggested_new_address: suggestedNew,
          missing_fields: ['Xác nhận tên Tỉnh/TP mới sau sáp nhập'],
          hint: `"${newWardInMerged.item.name}" là đơn vị hành chính MỚI sau sáp nhập, trong đó ${oldProvMatch.item.name} cũ nay đã sáp nhập vào ${mergedTargetNewProv.name} (34 tỉnh mới). Địa chỉ 2 cấp chuẩn mới là: "${suggestedNew}" — vui lòng hỏi khách xác nhận dùng địa chỉ mới này (hoặc ghi rõ Quận/Huyện + Phường/Xã cũ của ${oldProvMatch.item.name}).`
        };
      }
    }
  }

  // CASE 5: Khách ghi Địa chỉ CŨ 63 tỉnh nhưng lược bỏ Quận/Huyện (tên Phường cũ chỉ tồn tại duy nhất ở 1 Quận/Huyện của tỉnh đó)
  if (!hasExplicitOldDistrict && bestOld && bestOld.dist && bestOld.ward) {
    const street = buildStreetDetail([bestOld.prov.norm, bestOld.dist.norm, bestOld.ward.norm]);
    if (!street || street.length < 2) {
      return {
        valid: false,
        address_type: 'old',
        address_system: 'old_63',
        address_system_label: 'Địa chỉ CŨ trước sáp nhập (63 Tỉnh/TP — 3 cấp)',
        province_name: bestOld.prov.name,
        district_name: bestOld.dist.name,
        ward_name: bestOld.ward.name,
        missing_fields: ['Số nhà / Tên đường cụ thể'],
        hint: `Đã nhận diện Địa chỉ CŨ 63 tỉnh (${bestOld.ward.name}, ${bestOld.dist.name}, ${bestOld.prov.name}) nhưng thiếu số nhà/tên đường cụ thể.`
      };
    }
    const composed = `${street}, ${bestOld.ward.name}, ${bestOld.dist.name}, ${bestOld.prov.name}`;
    return {
      valid: true,
      address_type: 'old',
      address_system: 'old_63',
      address_system_label: 'Địa chỉ CŨ trước sáp nhập (63 Tỉnh/TP — 3 cấp)',
      inferred_district: true,
      province_code: bestOld.prov.code,
      province_name: bestOld.prov.name,
      district_code: bestOld.dist.code,
      district_name: bestOld.dist.name,
      ward_code: bestOld.ward.code,
      ward_name: bestOld.ward.name,
      street_detail: street,
      full_address: composed
    };
  }

  // CASE 6: Đã nhận diện Tỉnh/TP (và/hoặc Quận/Huyện cũ) nhưng Phường/Xã không khớp -> Gợi ý 3 Phường/Xã gần nhất!
  if (bestOld?.dist) {
    const suggestions = suggestClosestWards(bestOld.dist.wards, normParts, 3);
    return {
      valid: false,
      province_name: bestOld.prov.name,
      district_name: bestOld.dist.name,
      suggested_wards: suggestions,
      missing_fields: ['Phường/Xã hợp lệ'],
      hint: `Không tìm thấy Phường/Xã khớp trong ${bestOld.dist.name}, ${bestOld.prov.name} (hệ 63 tỉnh cũ). Một số Phường/Xã hợp lệ thuộc ${bestOld.dist.name}: ${suggestions.join(', ')}. (Hoặc nếu khách dùng hệ 34 tỉnh mới 2 cấp, vui lòng bỏ "${bestOld.dist.name}" và ghi Phường/Xã mới + ${bestNew ? bestNew.prov.name : bestOld.prov.name}).`
    };
  }

  if (bestNew || bestOld) {
    const pName = bestNew ? bestNew.prov.name : bestOld.prov.name;
    const pool = bestNew ? bestNew.prov.wards : (bestOld.prov.districts || []).flatMap(d => d.wards || []);
    const suggestions = suggestClosestWards(pool, normParts, 3);
    return {
      valid: false,
      province_name: pName,
      suggested_wards: suggestions,
      missing_fields: ['Phường/Xã (hoặc Quận/Huyện + Phường/Xã theo địa chỉ cũ)'],
      hint: `Đã nhận diện ${pName} nhưng chưa thấy Phường/Xã hợp lệ trong hệ 34 tỉnh mới hoặc 63 tỉnh cũ.${suggestions.length ? ` Gợi ý Phường/Xã gần giống: ${suggestions.join(', ')}.` : ''} Vui lòng hỏi khách ghi rõ Phường/Xã (kèm Quận/Huyện nếu dùng địa chỉ cũ 63 tỉnh).`
    };
  }

  return {
    valid: false,
    missing_fields: ['Tỉnh/Thành phố', 'Phường/Xã'],
    hint: 'Chưa nhận diện được Tỉnh/Thành phố và Phường/Xã hợp lệ (hỗ trợ cả 63 tỉnh cũ 3 cấp và 34 tỉnh mới 2 cấp). Vui lòng hỏi khách ghi rõ Số nhà/Đường, Phường/Xã, Tỉnh/TP.'
  };
}

const DEFAULT_GEMINI_MODELS = [
  process.env.GEMINI_MODEL || 'gemini-3-flash-preview',
  'gemini-3.1-flash-lite-preview',
  'gemini-3.5-flash-lite'
];

const DEFAULT_GROQ_MODELS = [
  process.env.GROQ_MODEL || process.env.LLM_MODEL || 'openai/gpt-oss-20b',
  'openai/gpt-oss-120b',
  'qwen/qwen3.8-27b'
];

const DEFAULT_CLOUDFLARE_MODELS = [
  process.env.CLOUDFLARE_AI_MODEL || '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
  '@cf/meta/llama-3.1-8b-instruct-fast'
];

const LLM_TIMEOUT_MS = Math.max(5000, Number(process.env.GEMINI_TIMEOUT_MS) || 8500);
const LLM_ORDER_TIMEOUT_MS = Math.max(LLM_TIMEOUT_MS, 14000);
const MAX_TOOL_ROUNDS = 5;
const MAX_HISTORY_TURNS = 12;
const MAX_HISTORY_CHARS = 340;
const SESSION_RATE_WINDOW_MS = 60 * 1000;
const SESSION_MAX_MSGS_PER_MIN = 8;
const COOLDOWN_ON_429_MS = 45 * 1000;
const BROKEN_MODEL_COOLDOWN_MS = 30 * 60 * 1000;

function getGeminiApiKeys() {
  const rawList = [
    ...String(process.env.GEMINI_API_KEYS || '').split(/[,\s;]+/),
    process.env.GEMINI_API_KEY || '',
    process.env.GOOGLE_API_KEY || ''
  ].map(k => String(k || '').trim()).filter(Boolean);
  return Array.from(new Set(rawList));
}

const providerCooldownUntil = { gemini: 0, groq: 0, cloudflare: 0 };
const modelCooldownUntil = new Map();

function isModelCoolingDown(provider, modelName) {
  return Date.now() < (modelCooldownUntil.get(`${provider}:${modelName}`) || 0);
}

function markModelCooldown(provider, modelName, ms) {
  modelCooldownUntil.set(`${provider}:${modelName}`, Date.now() + ms);
}

function resolveTurnTimeoutMs(userMessage, hasCreatedOrder) {
  if (hasCreatedOrder) return LLM_ORDER_TIMEOUT_MS;
  const t = normVi(userMessage);
  if (/(xac nhan|len don|chot don|dat hang|dat coc|coc 30|full 100|dat lai don)/.test(t)) {
    return LLM_ORDER_TIMEOUT_MS;
  }
  return LLM_TIMEOUT_MS;
}

function hasCloudflareWorkersAi() {
  return Boolean(process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_API_TOKEN);
}
const sessionBuckets = new Map();

// =====================================================================
// 1. DATABASE TELEMETRY & DAILY QUOTA TRACKING (UTC+7)
// =====================================================================
let usageTableReadyPromise = null;

function ensureAiUsageTable() {
  if (!db.shouldRunRuntimeDdl()) return Promise.resolve();
  if (!usageTableReadyPromise) {
    usageTableReadyPromise = db.query(`
      CREATE TABLE IF NOT EXISTS ai_usage_daily (
        usage_date DATE NOT NULL,
        provider VARCHAR(32) NOT NULL,
        api_calls INT NOT NULL DEFAULT 0,
        chat_replies INT NOT NULL DEFAULT 0,
        tool_calls INT NOT NULL DEFAULT 0,
        rate_limit_429 INT NOT NULL DEFAULT 0,
        errors INT NOT NULL DEFAULT 0,
        prompt_tokens BIGINT NOT NULL DEFAULT 0,
        completion_tokens BIGINT NOT NULL DEFAULT 0,
        total_latency_ms BIGINT NOT NULL DEFAULT 0,
        last_model VARCHAR(80),
        last_error TEXT,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (usage_date, provider)
      );
    `).catch((err) => {
      usageTableReadyPromise = null;
      console.warn('[AI USAGE SCHEMA]:', err.message);
    });
  }
  return usageTableReadyPromise;
}

async function recordAiUsage({
  provider,
  apiCalls = 0,
  chatReplies = 0,
  toolCalls = 0,
  rateLimit429 = 0,
  errors = 0,
  promptTokens = 0,
  completionTokens = 0,
  latencyMs = 0,
  model = null,
  errorMsg = null
}) {
  if (!provider) return;
  try {
    await ensureAiUsageTable();
    await db.query(`
      INSERT INTO ai_usage_daily (
        usage_date, provider, api_calls, chat_replies, tool_calls,
        rate_limit_429, errors, prompt_tokens, completion_tokens,
        total_latency_ms, last_model, last_error, updated_at
      )
      VALUES (
        (NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,
        @provider, @apiCalls, @chatReplies, @toolCalls,
        @rate429, @errors, @pTok, @cTok,
        @lat, @model, @err, NOW()
      )
      ON CONFLICT (usage_date, provider) DO UPDATE SET
        api_calls = ai_usage_daily.api_calls + EXCLUDED.api_calls,
        chat_replies = ai_usage_daily.chat_replies + EXCLUDED.chat_replies,
        tool_calls = ai_usage_daily.tool_calls + EXCLUDED.tool_calls,
        rate_limit_429 = ai_usage_daily.rate_limit_429 + EXCLUDED.rate_limit_429,
        errors = ai_usage_daily.errors + EXCLUDED.errors,
        prompt_tokens = ai_usage_daily.prompt_tokens + EXCLUDED.prompt_tokens,
        completion_tokens = ai_usage_daily.completion_tokens + EXCLUDED.completion_tokens,
        total_latency_ms = ai_usage_daily.total_latency_ms + EXCLUDED.total_latency_ms,
        last_model = COALESCE(EXCLUDED.last_model, ai_usage_daily.last_model),
        last_error = CASE WHEN EXCLUDED.last_error IS NOT NULL THEN EXCLUDED.last_error ELSE ai_usage_daily.last_error END,
        updated_at = NOW();
    `, {
      provider: String(provider).slice(0, 32),
      apiCalls: Math.max(0, Number(apiCalls) || 0),
      chatReplies: Math.max(0, Number(chatReplies) || 0),
      toolCalls: Math.max(0, Number(toolCalls) || 0),
      rate429: Math.max(0, Number(rateLimit429) || 0),
      errors: Math.max(0, Number(errors) || 0),
      pTok: Math.max(0, Math.round(Number(promptTokens) || 0)),
      cTok: Math.max(0, Math.round(Number(completionTokens) || 0)),
      lat: Math.max(0, Math.round(Number(latencyMs) || 0)),
      model: model ? String(model).slice(0, 80) : null,
      err: errorMsg ? String(errorMsg).slice(0, 300) : null
    });
  } catch (e) {
    console.warn('[AI USAGE RECORD]:', e.message);
  }
}

async function getAiUsageDashboard() {
  await ensureAiUsageTable();
  const [cfg, todayRes, monthRes] = await Promise.all([
    settingsService.getAll().catch(() => ({})),
    db.query(`
      SELECT provider, api_calls, chat_replies, tool_calls, rate_limit_429, errors,
             prompt_tokens, completion_tokens, total_latency_ms, last_model, last_error, updated_at,
             (NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date::text AS today_vn
      FROM ai_usage_daily
      WHERE usage_date = (NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
    `),
    db.query(`
      SELECT provider,
             COALESCE(SUM(api_calls), 0)::int AS api_calls,
             COALESCE(SUM(chat_replies), 0)::int AS chat_replies,
             COALESCE(SUM(tool_calls), 0)::int AS tool_calls,
             COALESCE(SUM(rate_limit_429), 0)::int AS rate_limit_429,
             COALESCE(SUM(prompt_tokens + completion_tokens), 0)::bigint AS total_tokens
      FROM ai_usage_daily
      WHERE usage_date >= ((NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - 29)
      GROUP BY provider
    `)
  ]);

  const geminiDailyLimit = Math.max(10, parseInt(cfg?.ai_daily_quota_limit, 10) || 500);
  const groqDailyLimit = Math.max(10, parseInt(cfg?.ai_groq_daily_quota_limit, 10) || 1000);
  const cfDailyLimit = Math.max(10, parseInt(cfg?.ai_cf_daily_quota_limit, 10) || 250);

  const geminiKey = getGeminiApiKeys().length > 0;
  const groqKey = Boolean(process.env.GROQ_API_KEY);
  const cfKey = hasCloudflareWorkersAi();
  const openaiKey = Boolean(process.env.OPENAI_API_KEY || process.env.OPENROUTER_API_KEY || process.env.LLM_API_KEY);

  const emptyRow = (prov) => ({
    provider: prov,
    apiCalls: 0,
    chatReplies: 0,
    toolCalls: 0,
    rateLimit429: 0,
    errors: 0,
    promptTokens: 0,
    completionTokens: 0,
    totalTokens: 0,
    avgLatencyMs: 0,
    lastModel: null,
    lastError: null,
    updatedAt: null
  });

  const byProv = {
    gemini: emptyRow('gemini'),
    groq: emptyRow('groq'),
    cloudflare: emptyRow('cloudflare'),
    local_fallback: emptyRow('local_fallback')
  };

  let todayDate = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
  for (const r of (todayRes.recordset || [])) {
    const p = String(r.provider || '').toLowerCase();
    if (r.today_vn) todayDate = r.today_vn;
    if (!byProv[p]) byProv[p] = emptyRow(p);
    const calls = Number(r.api_calls || 0);
    const replies = Number(r.chat_replies || 0);
    const pTok = Number(r.prompt_tokens || 0);
    const cTok = Number(r.completion_tokens || 0);
    const lat = Number(r.total_latency_ms || 0);
    byProv[p] = {
      provider: p,
      apiCalls: calls,
      chatReplies: replies,
      toolCalls: Number(r.tool_calls || 0),
      rateLimit429: Number(r.rate_limit_429 || 0),
      errors: Number(r.errors || 0),
      promptTokens: pTok,
      completionTokens: cTok,
      totalTokens: pTok + cTok,
      avgLatencyMs: replies > 0 ? Math.round(lat / replies) : (calls > 0 ? Math.round(lat / calls) : 0),
      lastModel: r.last_model || null,
      lastError: r.last_error || null,
      updatedAt: r.updated_at || null
    };
  }

  const month30d = {};
  for (const r of (monthRes.recordset || [])) {
    month30d[String(r.provider || '').toLowerCase()] = {
      apiCalls: Number(r.api_calls || 0),
      chatReplies: Number(r.chat_replies || 0),
      toolCalls: Number(r.tool_calls || 0),
      rateLimit429: Number(r.rate_limit_429 || 0),
      totalTokens: Number(r.total_tokens || 0)
    };
  }

  const now = Date.now();
  const gemUsed = byProv.gemini.apiCalls;
  const groqUsed = byProv.groq.apiCalls;
  const cfUsed = byProv.cloudflare.apiCalls;

  return {
    dateVn: todayDate,
    providers: {
      gemini: {
        configured: geminiKey,
        defaultModel: DEFAULT_GEMINI_MODELS[0],
        fallbackModels: DEFAULT_GEMINI_MODELS.slice(1),
        cooldownSec: Math.max(0, Math.ceil((providerCooldownUntil.gemini - now) / 1000)),
        dailyLimit: geminiDailyLimit,
        usedCalls: gemUsed,
        remainingCalls: Math.max(0, geminiDailyLimit - gemUsed),
        usedPct: Math.min(100, Math.round((gemUsed / geminiDailyLimit) * 100)),
        today: byProv.gemini,
        last30d: month30d.gemini || { apiCalls: 0, chatReplies: 0, toolCalls: 0, rateLimit429: 0, totalTokens: 0 }
      },
      groq: {
        configured: groqKey,
        defaultModel: DEFAULT_GROQ_MODELS[0],
        fallbackModels: DEFAULT_GROQ_MODELS.slice(1),
        cooldownSec: Math.max(0, Math.ceil((providerCooldownUntil.groq - now) / 1000)),
        dailyLimit: groqDailyLimit,
        usedCalls: groqUsed,
        remainingCalls: Math.max(0, groqDailyLimit - groqUsed),
        usedPct: Math.min(100, Math.round((groqUsed / groqDailyLimit) * 100)),
        today: byProv.groq,
        last30d: month30d.groq || { apiCalls: 0, chatReplies: 0, toolCalls: 0, rateLimit429: 0, totalTokens: 0 }
      },
      cloudflare: {
        configured: cfKey,
        defaultModel: DEFAULT_CLOUDFLARE_MODELS[0],
        fallbackModels: DEFAULT_CLOUDFLARE_MODELS.slice(1),
        cooldownSec: Math.max(0, Math.ceil((providerCooldownUntil.cloudflare - now) / 1000)),
        dailyLimit: cfDailyLimit,
        usedCalls: cfUsed,
        remainingCalls: Math.max(0, cfDailyLimit - cfUsed),
        usedPct: Math.min(100, Math.round((cfUsed / cfDailyLimit) * 100)),
        today: byProv.cloudflare,
        last30d: month30d.cloudflare || { apiCalls: 0, chatReplies: 0, toolCalls: 0, rateLimit429: 0, totalTokens: 0 }
      },
      openaiCompatConfigured: openaiKey,
      localFallback: {
        today: byProv.local_fallback,
        last30d: month30d.local_fallback || { apiCalls: 0, chatReplies: 0, toolCalls: 0, rateLimit429: 0, totalTokens: 0 }
      }
    }
  };
}

// =====================================================================
// 2. ANTI-SPAM GUARD & THINKING BUDGET CLASSIFIER
// =====================================================================
function checkSessionRateLimit(sessionKey) {
  if (!sessionKey) return { allowed: true };
  const now = Date.now();
  if (sessionBuckets.size > 2000) {
    for (const [k, arr] of sessionBuckets.entries()) {
      if (!arr.length || now - arr[arr.length - 1] > SESSION_RATE_WINDOW_MS) sessionBuckets.delete(k);
    }
  }
  const prev = (sessionBuckets.get(sessionKey) || []).filter(ts => now - ts < SESSION_RATE_WINDOW_MS);
  if (prev.length >= SESSION_MAX_MSGS_PER_MIN) {
    return { allowed: false, retrySec: Math.max(3, Math.ceil((SESSION_RATE_WINDOW_MS - (now - prev[0])) / 1000)) };
  }
  prev.push(now);
  sessionBuckets.set(sessionKey, prev);
  return { allowed: true };
}

function normVi(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim();
}

function formatVnd(n) {
  return `${Math.round(Number(n) || 0).toLocaleString('vi-VN')}đ`;
}

// Tối ưu tốc độ phản hồi: mặc định thinkingBudget = 0 (~1.5-3s), bật 256 token cho câu so sánh/tư vấn sâu/chính sách ngoại lệ
function computeThinkingBudget(userMessage) {
  const t = normVi(userMessage);
  if (!t || t.length < 10) return 0;
  // Không bật suy luận chậm khi khách đang gửi SĐT/địa chỉ hoặc chốt đặt hàng
  if (/\b0[35789]\d{7,9}\b/.test(t) || /(xac nhan|len don|chot don|coc 30|full 100|da chuyen)/.test(t)) return 0;
  const needsDeepReasoning = /(so sanh|khac nhau|nen mua|nen chon|combo|ngan sach|qua tang|tang ban|nguoi moi|giu gia|\bvs\b|hay la|co nhan|co ho tro|co thu|ky gui|trao doi|truong hop|neu .* thi|tai sao|vi sao|ngoai le)/.test(t)
    || (t.length >= 18 && (t.match(/\?/g) || []).length >= 2);
  return needsDeepReasoning ? 256 : 0;
}

function buildTrimmedHistory(history) {
  const list = Array.isArray(history) ? history : [];
  // Exclude current user message at tail, keep only the latest MAX_HISTORY_TURNS turns
  const prior = list.slice(-(MAX_HISTORY_TURNS + 1), -1);
  const out = [];
  for (const h of prior) {
    // Rút gọn thẻ PayOS raw metadata trong lịch sử cũ để tiết kiệm prompt token
    const rawTxt = String(h?.message || '')
      .replace(/\[PAYOS_CARD:([^|\]]+)[^\]]*\]/gi, '[Thẻ QR PayOS #$1]')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    if (!rawTxt) continue;
    out.push({
      isUser: h.sender_type === 'user',
      text: rawTxt.length > MAX_HISTORY_CHARS ? `${rawTxt.slice(0, MAX_HISTORY_CHARS)}…` : rawTxt
    });
  }
  return out;
}

// Fast-path 0-token for unambiguous store FAQs (pulls live shop settings from DB, zero LLM cost)
function tryFastPathFaq(userMessage, storeData) {
  const t = normVi(userMessage);
  if (!t || t.length > 95) return null;

  // Không bao giờ chặn nếu khách đang gửi thông tin đặt hàng (SĐT, địa chỉ nhận hàng cá nhân, tên người nhận...)
  const looksLikeCustomerShippingInfo = /\b0[35789]\d{7,9}\b/.test(t)
    || /(?:sdt|so dt|dia chi|ten)\s*:/.test(t)
    || /\b(sdt|dia chi cua minh|dia chi minh|dia chi em|dia chi anh|dia chi chi|dia chi nhan|giao ve|ship ve|gui ve|nha minh|hem \d|duong |phuong |quan \d|huyen |tinh )\b/.test(t);
  if (looksLikeCustomerShippingInfo) return null;

  const shop = storeData?.shop || {};
  const address = shop.address || '38/2 Võ Thị Sáu, P. Quyết Thắng, TP. Biên Hòa, Đồng Nai';
  const hours = shop.hours || '8:00 – 21:00 hằng ngày';
  const hotline = shop.hotline || '0981.903.400';
  const shipFee = formatVnd(Number.isFinite(Number(shop.shippingFee)) ? Number(shop.shippingFee) : 11000);

  // Ranh giới dịch vụ shop CHƯA kinh doanh (chặn triệt để lỗi LLM suy diễn "thu xe" = giao SPX!)
  const isDefectOrOrderContext = /\b(mgt-[a-z0-9\-]+|don hang|ma don|bi loi|bi hong|gay|mop|bao hanh|doi tra|hoan tien)\b/.test(t);
  if (!isDefectOrOrderContext) {
    const asksBuybackOrTradeIn = /\b(thu xe|thu mua|mua lai xe|ban lai xe|thu cu|doi xe cu|trao doi xe|ky gui|ki gui|trade[\s-]?in|thanh ly xe|nhap lai xe)\b/.test(t);
    if (asksBuybackOrTradeIn) {
      return {
        message: `Dạ hiện tại **MINI GT STORE BIÊN HÒA** chỉ chuyên phân phối mô hình xe **1:64 nguyên seal chính hãng** từ hãng (TSM-Model, Pop Race, Kaido House), **chưa có chính sách thu mua lại xe cũ (thu xe), ký gửi hay trao đổi (trade-in)** ạ.\nNếu anh/chị muốn trao đổi riêng với chủ shop (Thịnh & Nam) cứ nhắn **Zalo ${hotline}** hoặc gõ _"gặp Admin"_ để em kết nối ngay nhé!`,
        suggestions: ['Xe nào đang có sẵn?', 'Xe nào đang giảm giá?', 'Gặp Admin hỗ trợ']
      };
    }
    const asksCustomOrRepair = /\b(do xe|do mam|do den|son lai|son custom|custom mau|custom xe|in 3d|nhan sua xe|sua mo hinh|thay truc banh|dat lam rieng)\b/.test(t);
    if (asksCustomOrRepair) {
      return {
        message: `Dạ hiện tại **MINI GT STORE BIÊN HÒA** chỉ phân phối xe **1:64 nguyên bản nguyên seal nhà máy**, **chưa nhận độ mâm/đèn, sơn custom, in 3D hay sửa chữa mô hình** ạ.\nNếu cần tư vấn thêm anh/chị nhắn **Zalo ${hotline}** hoặc gõ _"gặp Admin"_ nhé!`,
        suggestions: ['Xe nào đang có sẵn?', 'Phân biệt Box và Card', 'Gặp Admin hỗ trợ']
      };
    }
  }

  // Never intercept if customer mentions any car model/brand/SKU, order, voucher, cart, or human support
  const hasDynamicEntity = /(mgt\d|#\d|\bs15\b|silvia|porsche|rexy|roxy|skeleton|\bf1\b|red\s?bull|verstappen|lbwk|liberty|supra|skyline|\bgtr\b|gt-r|lambo|ferrari|bmw|mercedes|honda|nissan|toyota|bugatti|mclaren|aston|kaido|pop\s?race|don hang|ma don|kiem tra don|tra cuu don|voucher|ma giam|giam gia|khuyen mai|tinh tien|gio hang|admin|nhan vien|khieu nai|huy don|hoan tien|mua si|so sanh|tu van|goi y|bao nhieu xe|xe nao|xac nhan|len don|dat hang|chot don|dat coc|coc 30|da chuyen|chuyen khoan xong)/.test(t);
  if (hasDynamicEntity) return null;

  const asksAddress = /\b(dia chi (?:shop|cua hang|showroom|o dau|ben minh)|showroom o dau|shop o dau|cua hang o dau|shop nam o dau|may gio mo cua|gio mo cua|gio lam viec|hotline(?: shop)?|so dien thoai (?:shop|cua hang|showroom)|zalo shop)\b/.test(t);
  const asksShipping = /\b(phi ship|tien ship|ship bao nhieu|ship the nao|ship het|freeship|mien phi ship|chinh sach van chuyen|chinh sach giao hang|van chuyen the nao|giao hang mat bao lau|bao lau giao)\b/.test(t);
  const asksBoxCard = (/\bbox\b/.test(t) && /\b(card|vi|blister)\b/.test(t))
    || /\b(phan biet box|box khac card|ban hop va ban vi|hop giay va vi)\b/.test(t);
  const asksWarranty = /\b(bao hanh|doi tra|unbox 48h|quay video khui|chinh sach bao hanh|chinh sach doi tra)\b/.test(t);
  const asksChase = /\b(secret chase|chase la gi|ty le chase|san chase|ti le trung chase|xe chase)\b/.test(t);
  const asksPaymentPolicy = /\b(thanh toan the nao|cach thanh toan|hinh thuc thanh toan|payos la gi|vietqr la gi|co ship cod khong|co cod khong|chinh sach dat coc|dat coc bao nhieu)\b/.test(t);
  const asksCreators = /\b(ai tao web|ai la nguoi tao web|ai lam web|nhom tac gia|tac gia web|do an nay)\b/.test(t);
  // Pure short greeting or gratitude only (never intercept "ok/dạ/vâng" which confirm an active order)
  const isPureGreeting = /^(hi+|he+l+o+|hey+|chao|xin chao|chao shop|chao ban|chao em|chao bot|chao be bot|alo+|shop oi|bot oi|be bot oi|good morning|good afternoon|good evening)(?:\s+(?:nha|nhe|a))?[!?.~\s]*$/.test(t);
  const isPureThanks = /^(cam on|cam on shop|cam on em|cam on ban|cam on bot|cam on be bot|thank you|thanks|tks|ty)(?:\s+(?:nhieu|nha|nhe|a|lam|rat nhieu))?[!?.~\s]*$/.test(t);

  if (isPureGreeting) {
    return {
      message: `Dạ **MINI GT STORE BIÊN HÒA** xin chào anh/chị! Em là **Bé Bot AI 1:64**, sẵn sàng tra kho, báo giá **Box / Card**, check mã giảm giá và hỗ trợ lên đơn tự động 24/7.\nAnh/chị đang tìm mẫu xe nào hay cần em hỗ trợ gì ạ?`,
      suggestions: ['Xe nào đang có sẵn?', 'Shop đang có mã giảm giá nào?', 'Phân biệt Box và Card']
    };
  }
  if (isPureThanks) {
    return {
      message: `Dạ không có chi ạ! Khi nào anh/chị cần tra mẫu xe 1:64 mới, săn mã giảm giá hay kiểm tra đơn SPX cứ nhắn cho em bất cứ lúc nào nhé!`,
      suggestions: ['Xe nào đang có sẵn?', 'Kiểm tra đơn hàng của tôi']
    };
  }

  if (asksAddress && asksShipping) {
    return {
      message: `Dạ thông tin **Showroom & Vận chuyển** của MINI GT Biên Hòa ạ:\n- **Địa chỉ:** ${address} (mở cửa ${hours})\n- **Hotline / Zalo:** ${hotline}\n- **Giao SPX Express toàn quốc:** đồng giá **${shipFee}** (trả trực tiếp cho shipper SPX khi nhận hàng).\n- **Nhận tại Showroom:** phí ship **0đ**, hẹn ngày lấy và giữ xe tối đa **7 ngày**.`,
      suggestions: ['Xe nào đang có sẵn?', 'Shop đang có mã giảm giá nào?', 'Phân biệt Box và Card']
    };
  }
  if (asksAddress) {
    return {
      message: `Dạ Showroom **MINI GT Biên Hòa** ở tại:\n- **Địa chỉ:** ${address}\n- **Giờ mở cửa:** ${hours}\n- **Hotline / Zalo:** ${hotline}\nAnh/chị có thể đặt **Nhận trực tiếp tại Showroom (0đ ship)**, shop giữ xe tối đa **7 ngày** ạ!`,
      suggestions: ['Phí ship thế nào?', 'Xe nào đang có sẵn?']
    };
  }
  if (asksShipping) {
    return {
      message: `Dạ chính sách **Vận chuyển** hiện tại của shop ạ:\n- **SPX Express toàn quốc:** đồng giá **${shipFee}** (bọc chống sốc 3 lớp bảo vệ góc hộp, trả riêng cho bưu tá SPX khi nhận).\n- **Nhận tại Showroom Biên Hòa:** phí ship **0đ**, hẹn lịch lấy và giữ xe tối đa **7 ngày**.`,
      suggestions: ['Showroom ở đâu?', 'Xe nào đang giảm giá?']
    };
  }
  if (asksBoxCard) {
    return {
      message: `Dạ 2 phiên bản đều là xe diecast **1:64 chính hãng 100%** (xe bên trong giống hệt nhau), chỉ khác quy cách đóng gói:\n- **Bản Hộp (Box):** Hộp giấy vuông gọn gàng, mở ra ngắm/chụp sa bàn rồi cất lại hộp rất tiện.\n- **Bản Vỉ (Blister Card):** Ép vỉ nhựa trong suốt kèm bìa artwork lớn — chuyên để treo tường sưu tầm giữ nguyên seal.`,
      suggestions: ['Xe nào đang có sẵn?', 'Tìm xe dưới 400k']
    };
  }
  if (asksWarranty) {
    return {
      message: `Dạ chính sách **Bảo hành Unbox 48h** tại MINI GT Biên Hòa ạ:\n- Quay **video mở hộp liền mạch** từ lúc còn nguyên tem SPX khi nhận hàng.\n- **Đổi mới hoặc hoàn tiền 100%** trong vòng **48 giờ** nếu xe gãy cánh gió/bánh, lỗi sơn nặng từ nhà sản xuất hoặc cấn móp hộp nặng do vận chuyển.\n- Đơn Pre-Order hoàn cọc **100%** nếu hãng hủy lịch sản xuất.`,
      suggestions: ['Phí ship thế nào?', 'Xe nào đang có sẵn?']
    };
  }
  if (asksChase) {
    return {
      message: `Dạ **Secret Chase** là phiên bản siêu hiếm của MINI GT / Kaido House (thân mạ Chrome/Raw hoặc phối màu đặc biệt, tỷ lệ chuẩn nhà máy khoảng **1/24**).\n- Shop bán **100% nguyên seal xưởng chưa bóc/lựa trước**, bảo toàn trọn vẹn cơ hội săn trúng Chase cho anh/chị!`,
      suggestions: ['Xe nào đang có sẵn?', 'Phân biệt Box và Card']
    };
  }
  if (asksPaymentPolicy) {
    return {
      message: `Dạ shop hỗ trợ thanh toán **PayOS VietQR tự động duyệt 24/7** (hiệu lực mã QR 5 phút):\n- **Chuyển khoản Full 100%** hoặc **Đặt cọc 30% + COD phần còn lại** khi nhận xe SPX.\n- **Ship COD 100% (không cần cọc):** Mở khóa tự động cho hội viên **VIP Bạch Kim trở lên** (tích lũy > 1.000.000đ, áp dụng xe có sẵn).`,
      suggestions: ['Xe nào đang có sẵn?', 'Shop đang có mã giảm giá nào?']
    };
  }
  if (asksCreators) {
    return {
      message: `Website **MINI GT STORE BIÊN HÒA** là Đồ án Thiết kế Web Thương mại Điện tử tại **Trường Đại Học Lạc Hồng (LHU)**, thực hiện bởi 2 thành viên:\n- **Đỗ Quốc Thịnh:** Full-Stack Lead (Backend, PostgreSQL & AI Chatbox)\n- **Nguyễn Đình Nam:** Frontend & UI/UX Architect.`,
      suggestions: ['Xe nào đang có sẵn?', 'Showroom ở đâu và phí ship thế nào?']
    };
  }
  return null;
}

// =====================================================================
// 3. LIVE POSTGRESQL TOOLS (GROUNDED FACTUAL EXECUTION)
// =====================================================================
const TOOL_DECLARATIONS = [
  {
    name: 'search_products',
    description: 'Tìm/lọc xe 1:64 theo từ khóa, tầm giá, trạng thái (in_stock/pre_order), quy cách (box/card) hoặc sale.',
    parameters: {
      type: 'OBJECT',
      properties: {
        query: { type: 'STRING', description: 'Tên xe/hãng/màu/SKU (VD: "rexy", "s15", "MGT00465").' },
        status: { type: 'STRING', description: '"in_stock" | "pre_order" | "all".' },
        packaging: { type: 'STRING', description: '"box" | "card" | "any".' },
        min_price: { type: 'NUMBER', description: 'Giá min (VNĐ).' },
        max_price: { type: 'NUMBER', description: 'Giá max (VNĐ).' },
        discount_only: { type: 'BOOLEAN', description: 'True nếu chỉ lấy xe đang giảm giá.' },
        sort_by: { type: 'STRING', description: '"relevance" | "best_selling" | "price_asc" | "price_desc" | "discount_desc".' },
        limit: { type: 'NUMBER', description: 'Số mẫu (mặc định 6, max 10).' }
      }
    }
  },
  {
    name: 'get_product_details',
    description: 'Lấy chi tiết giá Box/Card, tồn kho, cọc Pre-Order và mô tả cho 1–4 SKU.',
    parameters: {
      type: 'OBJECT',
      properties: {
        skus: { type: 'ARRAY', items: { type: 'STRING' }, description: 'Danh sách SKU hoặc mã xe.' }
      },
      required: ['skus']
    }
  },
  {
    name: 'calculate_order_quote',
    description: 'Tính chính xác tổng tiền, giảm voucher, phí ship SPX/Showroom, tiền cọc 30% và điều kiện COD.',
    parameters: {
      type: 'OBJECT',
      properties: {
        items: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              sku: { type: 'STRING', description: 'Mã SKU.' },
              packaging: { type: 'STRING', description: '"box" | "card".' },
              quantity: { type: 'NUMBER', description: 'Số lượng.' }
            },
            required: ['sku']
          }
        },
        shipping_method: { type: 'STRING', description: '"SPX" | "PICKUP".' },
        voucher_code: { type: 'STRING', description: 'Mã giảm giá (nếu có).' }
      },
      required: ['items']
    }
  },
  {
    name: 'validate_customer_address',
    description: 'Chuẩn hóa địa chỉ VN (34 tỉnh mới 2 cấp & 63 tỉnh cũ 3 cấp). Gọi trước khi lên đơn SPX.',
    parameters: {
      type: 'OBJECT',
      properties: {
        address: { type: 'STRING', description: 'Địa chỉ đầy đủ khách gửi.' }
      },
      required: ['address']
    }
  },
  {
    name: 'create_order_from_chat',
    description: 'Tạo ĐƠN THẬT trong PostgreSQL + mã QR PayOS 24/7. Chỉ gọi sau khi đủ xe, thông tin nhận, hình thức TT và khách đồng ý chốt.',
    parameters: {
      type: 'OBJECT',
      properties: {
        items: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              sku: { type: 'STRING' },
              packaging: { type: 'STRING', description: '"box" | "card".' },
              quantity: { type: 'NUMBER' }
            },
            required: ['sku']
          }
        },
        customer_name: { type: 'STRING' },
        phone: { type: 'STRING', description: 'SĐT VN 10 số.' },
        email: { type: 'STRING' },
        address: { type: 'STRING', description: 'Địa chỉ giao SPX.' },
        shipping_method: { type: 'STRING', description: '"SPX" | "PICKUP".' },
        pickup_date: { type: 'STRING', description: 'YYYY-MM-DD (nếu PICKUP, <=7 ngày).' },
        payment_method: { type: 'STRING', description: '"VIETQR_PAYOS" (Full 100%) | "DEPOSIT" (Cọc 30%+COD) | "COD" (VIP4+).' },
        voucher_code: { type: 'STRING' },
        confirmed_by_customer: { type: 'BOOLEAN', description: 'true khi khách đã xác nhận chốt.' }
      },
      required: ['items', 'customer_name', 'phone', 'payment_method', 'confirmed_by_customer']
    }
  },
  {
    name: 'get_active_promotions_and_vouchers',
    description: 'Lấy danh sách voucher đang hoạt động, xe sale và quyền lợi hạng VIP.',
    parameters: { type: 'OBJECT', properties: {} }
  },
  {
    name: 'get_store_policies',
    description: 'Tra chính sách shop (ship SPX, Showroom 7 ngày, PayOS/COD, Box vs Card, tích điểm, tác giả).',
    parameters: {
      type: 'OBJECT',
      properties: {
        topic: { type: 'STRING', description: '"all"|"shipping"|"showroom_pickup"|"payment_cod_deposit"|"box_vs_card"|"loyalty"|"creators".' }
      }
    }
  },
  {
    name: 'get_my_account_and_orders',
    description: 'Xem hồ sơ/đơn hàng/SPX của khách đăng nhập, hoặc kiểm tra trạng thái PayOS thật của 1 order_code (kể cả khách vãng lai).',
    parameters: {
      type: 'OBJECT',
      properties: {
        order_code: { type: 'STRING', description: 'Mã đơn MGT-... (tùy chọn).' }
      }
    }
  },
  {
    name: 'escalate_to_human_admin',
    description: 'Chuyển Admin Thịnh & Nam khi khiếu nại lỗi, hoàn tiền, mua sỉ >=5 xe hoặc khách đòi gặp người thật.',
    parameters: {
      type: 'OBJECT',
      properties: {
        reason: { type: 'STRING', description: '"complaint"|"refund_cancel"|"wholesale"|"human_requested"|"complex_issue".' },
        summary: { type: 'STRING', description: 'Tóm tắt 1 câu.' }
      },
      required: ['reason', 'summary']
    }
  }
];

function serializeProductBrief(p) {
  const canBox = p.PackagingType !== 'card_only';
  const canCard = p.PackagingType !== 'box_only';
  const totalAvail = (canBox ? p.StockBox : 0) + (canCard ? p.StockCard : 0);
  const isSoldOut = p.Status === 'sold_out' || p.Status === 'out_of_stock' || totalAvail <= 0;
  const dep = p.Status === 'pre_order'
    ? (p.DepositAmount > 0 ? p.DepositAmount : Math.round((canBox ? p.PriceBox : p.PriceCard) * ((p.DepositPercent || 30) / 100)))
    : 0;
  return {
    sku: p.Sku,
    name: p.Name,
    brand: p.Brand,
    scale: p.Scale || '1:64',
    category: p.CategoryName,
    status: isSoldOut ? 'sold_out' : (p.Status === 'pre_order' ? 'pre_order' : 'in_stock'),
    packaging_type: p.PackagingType,
    price_box: canBox ? p.PriceBox : null,
    price_box_formatted: canBox ? formatVnd(p.PriceBox) : null,
    stock_box: canBox ? p.StockBox : 0,
    price_card: canCard ? p.PriceCard : null,
    price_card_formatted: canCard ? formatVnd(p.PriceCard) : null,
    stock_card: canCard ? p.StockCard : 0,
    discount_percent: p.DiscountPercent || 0,
    preorder_deposit: dep > 0 ? formatVnd(dep) : null,
    expected_delivery: p.Status === 'pre_order' ? (p.ExpectedDelivery || null) : null,
    sold_count: p.SoldCount || 0,
    ribbon: p.RibbonLabel || null
  };
}

function normalizeSkuParts(raw) {
  const clean = normVi(raw).replace(/[^a-z0-9]/g, '');
  if (!clean) return { clean: '', prefix: '', digits: '', digitsNoZero: '' };
  const m = clean.match(/^([a-z]*)(\d+)([a-z0-9]*)$/);
  if (!m) return { clean, prefix: clean, digits: '', digitsNoZero: '' };
  const digits = m[2] || '';
  const digitsNoZero = digits.replace(/^0+/, '') || (digits ? '0' : '');
  return { clean, prefix: m[1] || '', digits, digitsNoZero, suffix: m[3] || '' };
}

function matchExactProductByCode(products, rawQuery) {
  if (!Array.isArray(products) || !products.length || !rawQuery) return null;
  const q = normalizeSkuParts(rawQuery);
  if (!q.clean) return null;

  // 1. Exact SKU or ProductId match
  const byExact = products.find(p => {
    const skuClean = normVi(p.Sku).replace(/[^a-z0-9]/g, '');
    return skuClean === q.clean || String(p.ProductId) === q.clean;
  });
  if (byExact) return byExact;

  // 2. Leading-zero-insensitive SKU match (MGT01215 <-> MGT1215, PR0101 <-> PR101)
  if (q.digitsNoZero && q.digitsNoZero.length >= 2) {
    const byNormSku = products.find(p => {
      const sp = normalizeSkuParts(p.Sku);
      if (!sp.digitsNoZero) return false;
      if (q.prefix && sp.prefix && q.prefix === sp.prefix && sp.digitsNoZero === q.digitsNoZero && (q.suffix || '') === (sp.suffix || '')) {
        return true;
      }
      return false;
    });
    if (byNormSku) return byNormSku;

    // 3. Exact CarNumber match (e.g. "1215" -> MGT1215, "1201" -> #PR101)
    const isCodeLikeQuery = !q.prefix || /^(mgt|mg|pr|pop|kh|inno|tw|no|so)$/.test(q.prefix);
    if (isCodeLikeQuery) {
      const byCarNo = products.find(p => {
        const cn = String(p.CarNumber || '').replace(/[^0-9]/g, '').replace(/^0+/, '');
        return cn && cn === q.digitsNoZero;
      });
      if (byCarNo) return byCarNo;

      // 4. Pure-number match against SKU numeric core (e.g. "1052" -> MGT01052, "1215" -> MGT1215)
      if (!q.prefix && q.digitsNoZero.length >= 3) {
        const skuMatches = products.filter(p => {
          const sp = normalizeSkuParts(p.Sku);
          return sp.digitsNoZero === q.digitsNoZero;
        });
        if (skuMatches.length === 1) return skuMatches[0];
      }
    }
  }
  return null;
}

function isProductAvailable(p) {
  if (!p) return false;
  const canBox = p.PackagingType !== 'card_only';
  const canCard = p.PackagingType !== 'box_only';
  const totalAvail = (canBox ? Number(p.StockBox || 0) : 0) + (canCard ? Number(p.StockCard || 0) : 0);
  return p.Status !== 'sold_out' && p.Status !== 'out_of_stock' && totalAvail > 0;
}

function findSimilarInStockProducts(products, refProduct, limit = 3) {
  if (!Array.isArray(products) || !refProduct) return [];
  const refHay = normVi(`${refProduct.Name || ''} ${refProduct.Brand || ''} ${refProduct.CategoryName || ''} ${refProduct.RibbonLabel || ''}`);
  const refCat = normVi(refProduct.CategoryName || '');
  const refBrand = normVi(refProduct.Brand || '');
  const refPrice = Number(refProduct.PriceBox || refProduct.PriceCard || 0);
  const seriesKeys = ['ao racing', 'rexy', 'roxy', 'skeleton', 'gt3', 'imsa', 'lbwk', 'liberty walk', 'silhouette', 'formula 1', 'f1', 'red bull', 'porsche', 'bmw', 'lamborghini', 'nissan', 'ferrari', 'supra', 'kaido', 'pop race'];
  const refSeries = seriesKeys.filter(k => refHay.includes(k));

  return products
    .filter(p => p.ProductId !== refProduct.ProductId && isProductAvailable(p))
    .map(p => {
      const hay = normVi(`${p.Name || ''} ${p.Brand || ''} ${p.CategoryName || ''} ${p.RibbonLabel || ''}`);
      let sc = 0;
      for (const k of refSeries) {
        if (hay.includes(k)) sc += 25;
      }
      if (refCat && normVi(p.CategoryName || '') === refCat) sc += 18;
      if (refBrand && normVi(p.Brand || '') === refBrand) sc += 12;
      const pPrice = Number(p.PriceBox || p.PriceCard || 0);
      if (refPrice > 0 && pPrice > 0 && Math.abs(pPrice - refPrice) <= 150000) sc += 6;
      return { p, sc };
    })
    .filter(x => x.sc > 0)
    .sort((a, b) => b.sc - a.sc || Number(b.p.SoldCount || 0) - Number(a.p.SoldCount || 0))
    .slice(0, limit)
    .map(x => serializeProductBrief(x.p));
}

const VN_WEEKDAY_LABELS = ['Chủ Nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

function getVnDateParts(ms = Date.now()) {
  const vn = new Date(ms + 7 * 3600 * 1000);
  const y = vn.getUTCFullYear();
  const m = vn.getUTCMonth() + 1;
  const d = vn.getUTCDate();
  const dow = vn.getUTCDay();
  const iso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const dmy = `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
  return { y, m, d, dow, iso, dmy, label: VN_WEEKDAY_LABELS[dow] };
}

function buildVnUpcomingCalendarLine(nowMs = Date.now()) {
  const days = [];
  for (let i = 0; i <= 7; i++) {
    const p = getVnDateParts(nowMs + i * 86400000);
    days.push(i === 0 ? `Hôm nay ${p.label} ${p.iso}` : `${p.label} ${p.iso}`);
  }
  return `LỊCH VIỆT NAM (UTC+7, giữ Showroom ≤7 ngày): ${days.join('|')}.`;
}

function resolvePickupDateInput(rawVal, nowMs = Date.now()) {
  const today = getVnDateParts(nowMs);
  const maxDay = getVnDateParts(nowMs + 7 * 86400000);
  const raw = String(rawVal || '').trim();
  if (!raw) {
    return { valid: true, iso: today.iso, dmy: today.dmy, defaulted: true };
  }

  let candidateIso = null;
  // 1. ISO YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    candidateIso = raw;
  } else {
    // 2. DD/MM/YYYY or DD-MM-YYYY or DD/MM
    const dmyMatch = raw.match(/\b(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?\b/);
    if (dmyMatch) {
      const dd = parseInt(dmyMatch[1], 10);
      const mm = parseInt(dmyMatch[2], 10);
      let yy = dmyMatch[3] ? parseInt(dmyMatch[3], 10) : today.y;
      if (yy < 100) yy += 2000;
      if (!dmyMatch[3] && mm < today.m && today.m === 12 && mm === 1) yy = today.y + 1;
      if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
        candidateIso = `${yy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
      }
    } else {
      // 3. Natural Vietnamese relative words ("t5 tuần này", "thứ 5", "chủ nhật", "ngày mai", "mốt", "hôm nay")
      const n = normVi(raw);
      let targetDow = null;
      if (/\b(chu nhat|cn)\b/.test(n)) targetDow = 0;
      else {
        const thuMatch = n.match(/\b(?:thu|t)\s*([2-7])\b/);
        if (thuMatch) targetDow = parseInt(thuMatch[1], 10) - 1;
      }
      if (targetDow !== null) {
        const offset = (targetDow - today.dow + 7) % 7;
        candidateIso = getVnDateParts(nowMs + offset * 86400000).iso;
      } else if (/\b(ngay mai|mai|tomorrow)\b/.test(n)) {
        candidateIso = getVnDateParts(nowMs + 86400000).iso;
      } else if (/\b(ngay mot|mot)\b/.test(n)) {
        candidateIso = getVnDateParts(nowMs + 2 * 86400000).iso;
      } else if (/\b(hom nay|today)\b/.test(n) || (!/\b(tuan|thang|nam)\s+nay\b/.test(n) && /\bnay\b/.test(n))) {
        candidateIso = today.iso;
      }
    }
  }

  if (!candidateIso) {
    return {
      valid: false,
      error: `Chưa nhận diện được ngày hẹn "${raw}". Showroom chỉ giữ xe từ ${today.dmy} đến ${maxDay.dmy} (tối đa 7 ngày).`
    };
  }
  if (candidateIso < today.iso || candidateIso > maxDay.iso) {
    return {
      valid: false,
      error: `Ngày hẹn ${candidateIso} nằm ngoài phạm vi giữ xe tại Showroom. Vui lòng chọn ngày từ ${today.dmy} (${today.iso}) đến ${maxDay.dmy} (${maxDay.iso}).`
    };
  }
  const [yy, mm, dd] = candidateIso.split('-');
  return { valid: true, iso: candidateIso, dmy: `${dd}/${mm}/${yy}`, defaulted: false };
}

function buildCompactCatalogIndex(storeData) {
  const products = storeData?.products || [];
  if (!products.length || products.length > 80) return '';
  const lines = products.map(p => {
    const canBox = p.PackagingType !== 'card_only';
    const canCard = p.PackagingType !== 'box_only';
    const avail = isProductAvailable(p);
    const statusTxt = !avail ? 'HẾT' : (p.Status === 'pre_order' ? `PO${p.DepositPercent || 30}%` : 'Sẵn');
    const priceParts = [];
    if (canBox) priceParts.push(`B:${Math.round((p.PriceBox || 0) / 1000)}k(${p.StockBox || 0})`);
    if (canCard) priceParts.push(`C:${Math.round((p.PriceCard || 0) / 1000)}k(${p.StockCard || 0})`);
    const carTag = p.CarNumber ? `#${p.CarNumber}` : '';
    const discTag = p.DiscountPercent > 0 ? ` [đã giảm ${p.DiscountPercent}%]` : '';
    const shortName = String(p.Name || '').slice(0, 40);
    return `[${p.Sku}]${carTag ? `(${carTag})` : ''} ${shortName}|${priceParts.join(' ')}${discTag}|${statusTxt}`;
  });
  return `KHO (${products.length} mẫu; B=Box, C=Card, ()=tồn; giá B/C ĐÃ TRỪ giảm giá % sẵn — KHÔNG trừ thêm %):\n${lines.join('\n')}`;
}

function verifyAndRepairOrderMentions(text, { products = [], createdOrderCode = null, validToolOrderCodes = [] } = {}) {
  const raw = String(text || '');
  if (!raw) return raw;
  const skuSet = new Set((products || []).map(p => String(p.Sku || '').toUpperCase()).filter(Boolean));
  const allowedOrderSet = new Set(
    [createdOrderCode, ...(Array.isArray(validToolOrderCodes) ? validToolOrderCodes : [])]
      .filter(Boolean)
      .map(s => String(s).toUpperCase())
  );

  // Phát hiện mã đơn ảo do LLM tự bịa (VD: #MGT0054 hoặc MGT-20250522-XXXX không nằm trong DB/tool trả về)
  let hallucinatedOrderCode = null;
  const orderLikeRegex = /(?:#|mã đơn(?:\s*hàng)?[:\s#]*)\b(MGT(?:-\d{6,8}-[A-Z0-9]{4,8}|\d{3,6}))\b/gi;
  let m;
  while ((m = orderLikeRegex.exec(raw)) !== null) {
    const code = String(m[1] || '').toUpperCase();
    if (allowedOrderSet.has(code) || skuSet.has(code)) continue;
    hallucinatedOrderCode = code;
    break;
  }

  const claimsCreatedWithoutOrder = !createdOrderCode && (
    hallucinatedOrderCode ||
    /(?:đã tạo đơn|đơn hàng đã được tạo|quét(?:\s*mã)?\s*qr\s*payos\s*(?:sau|bên dưới)|hạn thanh toán:\s*5\s*phút)/i.test(raw)
  );

  if (claimsCreatedWithoutOrder) {
    return 'Dạ hệ thống chưa tạo được đơn hàng ở bước vừa rồi nên chưa có mã đơn và mã QR PayOS ạ. Anh/chị vui lòng xác nhận lại giúp em **mẫu xe (Box/Card), số lượng, hình thức thanh toán (Full 100% hay Cọc 30%)** và **ngày hẹn ghé Showroom (hoặc địa chỉ giao SPX)** để em tạo đơn thật và gửi mã QR ngay ạ!';
  }
  return raw;
}

function verifyAndRepairSkuMentions(text, products) {
  if (!text || !Array.isArray(products) || !products.length) return String(text || '');
  const validSkuSet = new Set(products.map(p => String(p.Sku || '').toUpperCase()).filter(Boolean));

  // 1. Bỏ dấu backtick thừa bọc quanh [SKU] (VD: `[MGT01052]` -> [MGT01052]) để UI luôn render thành nút bấm đồng nhất
  let out = String(text).replace(/`(\[[A-Z0-9][A-Z0-9\-_]{1,22}\])`/gi, '$1');

  // 2. Đối chiếu mọi mã [SKU] với kho thật: tự sửa lỗi gõ thừa số 0 (VD [MGT01215] -> [MGT1215]), bỏ ngoặc nếu mã không tồn tại
  out = out.replace(/\[([A-Z0-9][A-Z0-9\-_]{1,22})\]/gi, (full, rawCode) => {
    const up = String(rawCode || '').toUpperCase();
    if (up === 'SKU' || up === 'ESCALATE' || up.startsWith('PAYOS_CARD:')) return full;
    if (validSkuSet.has(up)) return `[${up}]`;
    const repaired = matchExactProductByCode(products, up);
    if (repaired && repaired.Sku) return `[${String(repaired.Sku).toUpperCase()}]`;
    return up;
  });

  // 3. Sửa thêm lỗi nhắc thẳng MGT0xxxx không có ngoặc nếu khớp duy nhất 1 mã thật (VD MGT01215 -> [MGT1215])
  out = out.replace(/(^|[\s(])((?:MGT|PR|KH|POP|INNO|TW)[0-9][A-Z0-9\-_]{2,14})(?=[\s).,!?:;]|$)/gi, (full, pre, rawCode) => {
    const up = String(rawCode || '').toUpperCase();
    if (validSkuSet.has(up)) return full;
    const repaired = matchExactProductByCode(products, up);
    if (repaired && repaired.Sku) return `${pre}[${String(repaired.Sku).toUpperCase()}]`;
    return full;
  });

  return out;
}

function scoreProductMatch(p, rawQuery) {
  if (!rawQuery) return 1;
  const q = normVi(rawQuery);
  if (!q) return 1;
  const hay = normVi([
    p.Sku, p.CarNumber, p.Name, p.Brand, p.CategoryName,
    p.RibbonLabel, p.EditionNote, p.Description,
    Array.isArray(p.SpecAttributes) ? p.SpecAttributes.map(s => `${s.label} ${s.value}`).join(' ') : ''
  ].filter(Boolean).join(' '));

  const skuLow = normVi(p.Sku).replace(/[^a-z0-9]/g, '');
  const qClean = q.replace(/[^a-z0-9]/g, '');
  if (qClean && (skuLow === qClean || (skuLow.endsWith(qClean) && qClean.length >= 3))) return 120;

  const qParts = normalizeSkuParts(rawQuery);
  const sParts = normalizeSkuParts(p.Sku);
  const carNoNorm = String(p.CarNumber || '').replace(/[^0-9]/g, '').replace(/^0+/, '');
  if (qParts.digitsNoZero && qParts.digitsNoZero.length >= 2) {
    if (qParts.prefix && sParts.prefix && qParts.prefix === sParts.prefix && qParts.digitsNoZero === sParts.digitsNoZero) return 125;
    if (carNoNorm && carNoNorm === qParts.digitsNoZero) return 120;
    if (!qParts.prefix && sParts.digitsNoZero && sParts.digitsNoZero === qParts.digitsNoZero) return 115;
  }

  // Synonym expansion for common Vietnamese collector queries
  const expandedTokens = new Set(q.split(/\s+/).filter(w => w.length >= 2));
  if (/\bkhung long hong\b|\bmau hong\b/.test(q)) ['roxy', 'pink', '77'].forEach(t => expandedTokens.add(t));
  if (/\bkhung long xanh\b/.test(q)) ['rexy', 'green', '80'].forEach(t => expandedTokens.add(t));
  if (/\bxuong\b|\bhalloween\b/.test(q)) ['skeleton'].forEach(t => expandedTokens.add(t));
  if (/\bbo tot\b|\bredbull\b/.test(q)) ['red', 'bull', 'rb18', 'rb19', 'verstappen'].forEach(t => expandedTokens.add(t));
  if (/\bthan rong\b|\bxe do\b/.test(q)) ['lbwk', 'liberty', 'silhouette'].forEach(t => expandedTokens.add(t));
  if (/\bxe nhat\b|\bjdm\b/.test(q)) ['nissan', 'silvia', 's15', 'skyline', 'gtr', 'supra', 'toyota', 'lbwk'].forEach(t => expandedTokens.add(t));

  let score = 0;
  if (hay.includes(q)) score += 45;
  for (const tok of expandedTokens) {
    if (['xe', 'mo', 'hinh', 'mau', 'con', 'ban', 'gia', 'shop', 'cho', 'hoi', 'tim', 'mua'].includes(tok)) continue;
    if (hay.includes(tok)) score += tok.length >= 4 ? 14 : 9;
  }
  return score;
}

async function executeAgentTool(name, args = {}, context = {}) {
  const { storeData, opts = {}, collectedSkus, escalationState } = context;
  const products = storeData?.products || [];
  const coupons = storeData?.coupons || [];
  const shop = storeData?.shop || {};

  if (name === 'search_products') {
    const q = String(args.query || '').trim();
    const statusFilter = String(args.status || 'all').toLowerCase();
    const packFilter = String(args.packaging || 'any').toLowerCase();
    const minP = Number(args.min_price) > 0 ? Number(args.min_price) : 0;
    const maxP = Number(args.max_price) > 0 ? Number(args.max_price) : Infinity;
    const discOnly = Boolean(args.discount_only);
    const sortBy = String(args.sort_by || 'relevance').toLowerCase();
    const lim = Math.max(1, Math.min(10, parseInt(args.limit, 10) || 6));

    let list = products.map(p => ({ p, score: scoreProductMatch(p, q) }));
    if (q) list = list.filter(x => x.score > 0);

    list = list.filter(({ p }) => {
      const canBox = p.PackagingType !== 'card_only';
      const canCard = p.PackagingType !== 'box_only';
      const totalAvail = (canBox ? p.StockBox : 0) + (canCard ? p.StockCard : 0);
      const isSoldOut = p.Status === 'sold_out' || p.Status === 'out_of_stock' || totalAvail <= 0;

      if (statusFilter === 'in_stock' && (isSoldOut || p.Status === 'pre_order')) return false;
      if (statusFilter === 'pre_order' && (isSoldOut || p.Status !== 'pre_order')) return false;
      if (packFilter === 'box' && (!canBox || p.StockBox <= 0)) return false;
      if (packFilter === 'card' && (!canCard || p.StockCard <= 0)) return false;
      if (discOnly && !(p.DiscountPercent > 0)) return false;

      const refPrice = packFilter === 'card' && canCard ? p.PriceCard : (canBox ? p.PriceBox : p.PriceCard);
      if (refPrice < minP || refPrice > maxP) return false;
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'price_asc') return (a.p.PriceBox || a.p.PriceCard) - (b.p.PriceBox || b.p.PriceCard);
      if (sortBy === 'price_desc') return (b.p.PriceBox || b.p.PriceCard) - (a.p.PriceBox || a.p.PriceCard);
      if (sortBy === 'best_selling') return (b.p.SoldCount || 0) - (a.p.SoldCount || 0) || b.score - a.score;
      if (sortBy === 'discount_desc') return (b.p.DiscountPercent || 0) - (a.p.DiscountPercent || 0) || b.score - a.score;
      return b.score - a.score || (b.p.SoldCount || 0) - (a.p.SoldCount || 0);
    });

    const top = list.slice(0, lim).map(x => serializeProductBrief(x.p));
    top.slice(0, 4).forEach(item => collectedSkus.add(item.sku));

    // Nếu khách tìm đúng 1 mã SKU / số xe nhưng bị statusFilter loại do đã HẾT HÀNG -> trả rõ xe đó kèm gợi ý cùng dòng còn hàng!
    let exactSoldOutMatch = null;
    let similarInStockAlternatives = [];
    if (q && top.length === 0) {
      const exactCode = matchExactProductByCode(products, q);
      if (exactCode) {
        exactSoldOutMatch = serializeProductBrief(exactCode);
        collectedSkus.add(exactCode.Sku);
        similarInStockAlternatives = findSimilarInStockProducts(products, exactCode, 3);
        similarInStockAlternatives.forEach(a => collectedSkus.add(a.sku));
      }
    }

    return {
      total_matched: list.length,
      returned: top.length,
      products: top,
      ...(exactSoldOutMatch ? { exact_sold_out_match: exactSoldOutMatch } : {}),
      ...(similarInStockAlternatives.length ? { similar_in_stock_alternatives: similarInStockAlternatives } : {})
    };
  }

  if (name === 'get_product_details') {
    const rawSkus = Array.isArray(args.skus) ? args.skus.slice(0, 4) : [];
    const found = [];
    const notFoundSkus = [];
    for (const raw of rawSkus) {
      const exact = matchExactProductByCode(products, raw)
        || products.map(p => ({ p, s: scoreProductMatch(p, raw) })).filter(x => x.s >= 20).sort((a, b) => b.s - a.s)[0]?.p
        || null;
      if (exact) {
        if (!found.some(f => f.ProductId === exact.ProductId)) found.push(exact);
      } else if (String(raw || '').trim()) {
        notFoundSkus.push(String(raw).trim());
      }
    }
    found.forEach(p => collectedSkus.add(p.Sku));
    const alternatives = [];
    for (const p of found) {
      if (!isProductAvailable(p)) {
        for (const alt of findSimilarInStockProducts(products, p, 3)) {
          if (!alternatives.some(a => a.sku === alt.sku)) alternatives.push(alt);
        }
      }
    }
    alternatives.slice(0, 3).forEach(a => collectedSkus.add(a.sku));

    return {
      found_count: found.length,
      not_found_skus: notFoundSkus,
      products: found.map(p => ({
        ...serializeProductBrief(p),
        car_number: p.CarNumber || null,
        base_price_box: p.PackagingType !== 'card_only' ? formatVnd(p.BasePriceBox) : null,
        base_price_card: p.PackagingType !== 'box_only' ? formatVnd(p.BasePriceCard) : null,
        description: p.Description || null,
        edition_note: p.EditionNote || null,
        specs: p.SpecAttributes || []
      })),
      ...(alternatives.length ? { similar_in_stock_alternatives: alternatives.slice(0, 3) } : {})
    };
  }

  if (name === 'calculate_order_quote') {
    const reqItems = Array.isArray(args.items) ? args.items.slice(0, 8) : [];
    const shipMethod = String(args.shipping_method || 'SPX').toUpperCase() === 'PICKUP' ? 'PICKUP' : 'SPX';
    const protectorFee = args.box_protector ? 15000 : 0;
    const voucherCode = String(args.voucher_code || '').trim().toUpperCase();

    let subtotal = 0;
    let hasPreOrder = false;
    let rawPreDeposit = 0;
    const lines = [];
    const warnings = [];

    for (const it of reqItems) {
      const p = matchExactProductByCode(products, it.sku)
        || products.map(x => ({ x, s: scoreProductMatch(x, it.sku) })).filter(o => o.s >= 20).sort((a, b) => b.s - a.s)[0]?.x;
      if (!p) {
        warnings.push(`Không tìm thấy mã xe "${it.sku}".`);
        continue;
      }
      collectedSkus.add(p.Sku);
      const qty = Math.max(1, Math.min(20, parseInt(it.quantity, 10) || 1));
      let pack = String(it.packaging || 'box').toLowerCase() === 'card' ? 'card' : 'box';
      if (p.PackagingType === 'box_only') pack = 'box';
      if (p.PackagingType === 'card_only') pack = 'card';

      const avail = pack === 'card' ? p.StockCard : p.StockBox;
      if (avail < qty) {
        warnings.push(`Mẫu [${p.Sku}] bản ${pack === 'card' ? 'Card' : 'Box'} hiện chỉ còn ${avail} chiếc.`);
      }
      const unit = pack === 'card' ? p.PriceCard : p.PriceBox;
      const lineTotal = unit * qty;
      subtotal += lineTotal;

      if (p.Status === 'pre_order') {
        hasPreOrder = true;
        const pct = Math.min(100, Math.max(10, Number(p.DepositPercent || 30)));
        rawPreDeposit += Math.round(unit * (pct / 100)) * qty;
      }
      lines.push({
        sku: p.Sku,
        name: p.Name,
        packaging: pack === 'card' ? 'Bản Card (Blister)' : 'Bản Hộp (Box)',
        quantity: qty,
        unit_price: formatVnd(unit),
        line_total: formatVnd(lineTotal),
        is_pre_order: p.Status === 'pre_order'
      });
    }

    const cfg = await settingsService.getAll().catch(() => ({}));
    const baseShip = Number.isFinite(Number(cfg?.shipping_fee)) && Number(cfg.shipping_fee) >= 0 ? Number(cfg.shipping_fee) : (shop.shippingFee || 11000);
    const shippingFee = shipMethod === 'PICKUP' ? 0 : baseShip;

    let voucherDiscount = 0;
    let voucherNote = null;
    if (voucherCode && subtotal > 0) {
      try {
        const userContext = opts.userId ? { userId: opts.userId, email: opts.customerEmail, phone: opts.customerPhone } : null;
        const vRes = await couponService.validateAndApplyCoupon(voucherCode, subtotal, userContext, {
          email: opts.customerEmail || '',
          phone: opts.customerPhone || ''
        });
        if (vRes && vRes.valid) {
          voucherDiscount = Number(vRes.discount || 0);
          voucherNote = `Áp mã ${voucherCode} thành công (-${formatVnd(voucherDiscount)}).`;
        } else {
          voucherNote = vRes?.message || `Mã ${voucherCode} chưa đủ điều kiện áp dụng.`;
        }
      } catch (e) {
        voucherNote = e.message || `Không kiểm tra được mã ${voucherCode}.`;
      }
    }

    const productPayable = Math.max(0, subtotal - voucherDiscount);
    const grandTotal = productPayable + shippingFee;
    const deposit30 = hasPreOrder && rawPreDeposit > 0
      ? Math.min(productPayable, rawPreDeposit)
      : Math.min(productPayable, Math.round(productPayable * 0.3));

    // Gợi ý Voucher thông minh (nếu khách chưa áp mã và có mã thật phù hợp hoặc sắp chạm ngưỡng)
    let voucherUpsellHint = null;
    if (!voucherCode && subtotal > 0 && Array.isArray(coupons) && coupons.length) {
      const nowMs = Date.now();
      const publicActive = coupons.filter(c => {
        if ((c.isActive ?? c.IsActive) === false) return false;
        const minVip = Number(c.minVipLevel ?? c.MinVipLevel ?? 0);
        if (minVip > 0 && !opts.userId) return false;
        const exp = c.endDate || c.EndDate || c.expiresAt || c.ExpiresAt;
        return !exp || new Date(exp).getTime() > nowMs;
      });
      const readyBest = publicActive
        .filter(c => subtotal >= Number(c.minOrderAmount ?? c.MinOrderAmount ?? 0))
        .sort((a, b) => Number(b.discountValue ?? b.DiscountValue ?? 0) - Number(a.discountValue ?? a.DiscountValue ?? 0))[0];
      if (readyBest) {
        const code = readyBest.code || readyBest.Code;
        const val = Number(readyBest.discountValue ?? readyBest.DiscountValue ?? 0);
        const type = String(readyBest.discountType || readyBest.DiscountType || 'fixed').toLowerCase();
        voucherUpsellHint = `Đơn này ĐỦ ĐIỀU KIỆN áp ngay mã ${code} (${type.includes('percent') ? `giảm ${val}%` : `giảm ${formatVnd(val)}`}).`;
      } else {
        const nearNext = publicActive
          .filter(c => Number(c.minOrderAmount ?? c.MinOrderAmount ?? 0) > subtotal)
          .sort((a, b) => Number(a.minOrderAmount ?? a.MinOrderAmount ?? 0) - Number(b.minOrderAmount ?? b.MinOrderAmount ?? 0))[0];
        if (nearNext) {
          const need = Number(nearNext.minOrderAmount ?? nearNext.MinOrderAmount ?? 0) - subtotal;
          if (need > 0 && need <= 250000) {
            voucherUpsellHint = `Chỉ cần thêm ${formatVnd(need)} nữa là đủ điều kiện áp mã ${nearNext.code || nearNext.Code}.`;
          }
        }
      }
    }

    // Gợi ý ghép bộ sưu tập cùng dòng xe (nếu có mẫu còn hàng liên quan)
    let collectionPairings = [];
    if (lines.length === 1) {
      const firstProd = matchExactProductByCode(products, lines[0].sku);
      if (firstProd) {
        collectionPairings = findSimilarInStockProducts(products, firstProd, 2);
      }
    }

    const isPickupQuote = shipMethod === 'PICKUP';
    return {
      lines,
      subtotal: formatVnd(subtotal),
      voucher_discount: voucherDiscount > 0 ? `-${formatVnd(voucherDiscount)}` : '0đ',
      voucher_note: voucherNote,
      ...(voucherUpsellHint ? { voucher_upsell_hint: voucherUpsellHint } : {}),
      ...(collectionPairings.length ? { collection_pairings: collectionPairings } : {}),
      shipping_method: isPickupQuote ? 'Nhận trực tiếp tại Showroom Biên Hòa (0đ • giữ xe tối đa 7 ngày)' : `Giao tận nơi SPX Express (${formatVnd(shippingFee)} — trả riêng cho bưu tá SPX)`,
      shipping_fee: formatVnd(shippingFee),
      product_payable_for_shop: formatVnd(productPayable),
      grand_total: formatVnd(grandTotal),
      payos_full_100pct: formatVnd(productPayable),
      payos_deposit_30pct: formatVnd(deposit30),
      remaining_if_deposit: formatVnd((productPayable - deposit30) + shippingFee),
      remaining_if_deposit_note: isPickupQuote
        ? `Trả ${formatVnd(productPayable - deposit30)} còn lại trực tiếp tại Showroom Biên Hòa khi đến nhận xe (không có phí ship SPX).`
        : `Trả ${formatVnd((productPayable - deposit30) + shippingFee)} cho bưu tá SPX khi nhận xe (gồm tiền hàng còn lại + ship SPX).`,
      remaining_if_full: formatVnd(shippingFee),
      remaining_if_full_note: isPickupQuote
        ? 'Đến Showroom nhận xe không cần trả thêm (0đ).'
        : `Chỉ trả ${formatVnd(shippingFee)} phí ship cho bưu tá SPX khi nhận xe.`,
      payment_note: isPickupQuote
        ? 'Nhận trực tiếp tại Showroom Biên Hòa (0đ ship, giữ tối đa 7 ngày): Khách chọn Chuyển khoản Full 100% qua PayOS VietQR (đến lấy xe 0đ) HOẶC Đặt cọc 30% qua PayOS VietQR để giữ xe + trả 70% còn lại trực tiếp tại Showroom khi nhận xe (VIP Bạch Kim+ đơn hàng sẵn được chọn trả 100% tại quầy).'
        : 'Giao SPX Express: Thanh toán tự động 24/7 qua PayOS VietQR (Chuyển khoản Full 100% tiền hàng hoặc Đặt cọc 30% + COD phần còn lại). Ship COD 100% chỉ mở cho VIP Bạch Kim trở lên (> 1.000.000đ) và đơn không có Pre-Order.',
      warnings
    };
  }

  if (name === 'validate_customer_address') {
    return validateVietnameseAddress(args.address);
  }

  if (name === 'create_order_from_chat') {
    // Chống tạo trùng đơn khi model dự phòng retry trong cùng 1 lượt chat (Idempotency Guard)
    if (context.requestState?.createdOrder) {
      if (context.requestState.createdOrder.payosCard && context.payosState) {
        context.payosState.card = context.requestState.createdOrder.payosCard;
      }
      return context.requestState.createdOrder.toolResult;
    }
    if (args.confirmed_by_customer !== true) {
      return {
        created: false,
        error: 'Cần xác nhận từ khách hàng (confirmed_by_customer = true) trước khi tạo đơn thật.'
      };
    }

    const shipMethod = String(args.shipping_method || 'SPX').toUpperCase().includes('PICKUP') ? 'PICKUP' : 'SPX';
    const rawPay = String(args.payment_method || 'VIETQR_PAYOS').toUpperCase();
    const payMethod = rawPay === 'DEPOSIT' ? 'DEPOSIT' : (rawPay === 'COD' ? 'COD' : 'VIETQR_PAYOS');
    const cleanPhone = String(args.phone || '').replace(/[\s.\-()]/g, '');
    if (!/^0[35789]\d{8}$/.test(cleanPhone)) {
      return {
        created: false,
        error: 'Số điện thoại không hợp lệ (cần đúng 10 số Việt Nam bắt đầu bằng 03/05/07/08/09). Hãy hỏi lại SĐT của khách.'
      };
    }
    const custName = String(args.customer_name || '').trim();
    if (custName.length < 2) {
      return { created: false, error: 'Thiếu họ tên người nhận hàng. Hãy hỏi họ tên đầy đủ của khách.' };
    }

    let addrCheck = null;
    if (shipMethod === 'SPX') {
      addrCheck = validateVietnameseAddress(args.address);
      if (!addrCheck.valid) {
        return {
          created: false,
          error: addrCheck.hint,
          missing_fields: addrCheck.missing_fields
        };
      }
    }

    const reqItems = Array.isArray(args.items) ? args.items.slice(0, 8) : [];
    const orderItemsPayload = [];
    for (const it of reqItems) {
      const p = matchExactProductByCode(products, it.sku)
        || products.map(x => ({ x, s: scoreProductMatch(x, it.sku) })).filter(o => o.s >= 25).sort((a, b) => b.s - a.s)[0]?.x;
      if (!p) {
        return { created: false, error: `Không tìm thấy mẫu xe "${it.sku}" trong kho.` };
      }
      collectedSkus.add(p.Sku);
      const pack = String(it.packaging || 'box').toLowerCase() === 'card' ? 'card' : 'box';
      const qty = Math.max(1, Math.min(20, parseInt(it.quantity, 10) || 1));
      orderItemsPayload.push({
        productId: p.ProductId,
        packType: p.PackagingType === 'card_only' ? 'card' : (p.PackagingType === 'box_only' ? 'box' : pack),
        quantity: qty
      });
    }
    if (!orderItemsPayload.length) {
      return { created: false, error: 'Chưa có sản phẩm hợp lệ trong đơn hàng.' };
    }

    // Chuẩn hóa & kiểm tra ngày hẹn lấy tại Showroom theo giờ Việt Nam UTC+7 (hỗ trợ cả "t5 tuần này", "ngày mai", DD/MM, YYYY-MM-DD)
    let pickupDate = null;
    if (shipMethod === 'PICKUP') {
      const pdResolved = resolvePickupDateInput(args.pickup_date);
      if (!pdResolved.valid) {
        return {
          created: false,
          error: pdResolved.error
        };
      }
      pickupDate = pdResolved.iso;
    }

    try {
      const authUser = opts.userId ? { userId: Number(opts.userId), email: opts.customerEmail || '', phone: opts.customerPhone || '' } : null;
      const createdOrder = await orderService.createOrder({
        fullName: custName,
        phone: cleanPhone,
        email: String(args.email || opts.customerEmail || '').trim(),
        address: shipMethod === 'PICKUP' ? 'Nhận trực tiếp tại Showroom Biên Hòa' : addrCheck.full_address,
        addressType: addrCheck?.address_type || 'new',
        provinceCode: addrCheck?.province_code || '',
        provinceName: addrCheck?.province_name || '',
        districtCode: addrCheck?.district_code || '',
        districtName: addrCheck?.district_name || '',
        wardCode: addrCheck?.ward_code || '',
        wardName: addrCheck?.ward_name || '',
        streetDetail: addrCheck?.street_detail || '',
        shippingMethod: shipMethod,
        pickupDate,
        paymentMethod: payMethod,
        voucherCode: String(args.voucher_code || '').trim().toUpperCase(),
        note: '[Đặt hàng qua Bé Bot AI Chatbox]',
        items: orderItemsPayload
      }, authUser);

      let payosLink = null;
      if (payMethod === 'VIETQR_PAYOS' || payMethod === 'DEPOSIT') {
        payosLink = await orderService.createPayosLinkForOrder(createdOrder, {
          clientOrigin: process.env.PUBLIC_APP_URL || 'https://projectnhom2.vercel.app'
        }).catch((payErr) => {
          console.warn('[AI CHAT PAYOS LINK ERROR]:', payErr?.message || payErr);
          return null;
        });
      }

      if (payosLink && context.payosState) {
        const orderCreatedMs = new Date(createdOrder.createdAt || createdOrder.CreatedAt || Date.now()).getTime();
        const cardExpiresAt = Number(payosLink.expiresAt || ((Number.isFinite(orderCreatedMs) ? orderCreatedMs : Date.now()) + 5 * 60 * 1000));
        context.payosState.card = {
          orderCode: createdOrder.orderCode || createdOrder.code,
          amount: Math.round(Number(payosLink.amount || 0)),
          isDeposit: Boolean(payosLink.isPartialDeposit || payMethod === 'DEPOSIT'),
          payableOnDelivery: Math.round(Number(payosLink.payableOnDelivery || 0)),
          checkoutUrl: payosLink.checkoutUrl || '',
          bin: payosLink.bin || '970422',
          accountNumber: payosLink.accountNumber || '',
          accountName: payosLink.accountName || '',
          expiresAt: cardExpiresAt
        };
      }

      const fin = orderService.computeOrderFinancials(createdOrder);
      const toolResult = {
        created: true,
        order_code: createdOrder.orderCode || createdOrder.code,
        status: createdOrder.status,
        payment_method: createdOrder.paymentMethod,
        shipping_method: createdOrder.shippingMethod,
        address: createdOrder.address,
        product_payable: formatVnd(fin.productPayable),
        shipping_fee: formatVnd(fin.shippingFee),
        grand_total: formatVnd(createdOrder.total),
        pay_now_via_payos: payosLink ? formatVnd(payosLink.amount) : '0đ',
        payable_on_delivery: formatVnd(fin.payableOnDelivery),
        payos_checkout_url: payosLink?.checkoutUrl || null,
        next_step_note: payMethod === 'COD'
          ? 'Đơn COD VIP đã được tạo thật trong hệ thống và gửi tới Admin để đóng gói, lên mã vận đơn SPX.'
          : 'Đơn hàng THẬT và thẻ mã QR PayOS 24/7 đã được tạo! Hãy báo khách bấm thanh toán / quét mã PayOS ngay thẻ bên dưới. Ngay khi chuyển thành công, PayOS sẽ tự động duyệt đơn sang CONFIRMED và báo Admin đóng gói lên mã vận đơn SPX (tuyệt đối KHÔNG yêu cầu khách nhắn "đã chuyển").'
      };
      if (context.requestState) {
        context.requestState.createdOrder = {
          toolResult,
          payosCard: context.payosState?.card || null
        };
      }
      return toolResult;
    } catch (ordErr) {
      return {
        created: false,
        error: ordErr.message || 'Không thể tạo đơn hàng lúc này.'
      };
    }
  }

  if (name === 'get_active_promotions_and_vouchers') {
    const now = Date.now();
    const activeCoupons = (coupons || [])
      .filter(c => (c.isActive ?? c.IsActive) !== false)
      .filter(c => {
        const exp = c.endDate || c.EndDate || c.expiresAt || c.ExpiresAt;
        return !exp || new Date(exp).getTime() > now;
      })
      .slice(0, 8)
      .map(c => {
        const code = c.code || c.Code;
        const type = String(c.discountType || c.DiscountType || 'fixed').toLowerCase();
        const val = Number(c.discountValue ?? c.DiscountValue ?? 0);
        const minOrd = Number(c.minOrderAmount ?? c.MinOrderAmount ?? 0);
        const maxDisc = Number(c.maxDiscountAmount ?? c.MaxDiscountAmount ?? 0);
        const minVip = Number(c.minVipLevel ?? c.MinVipLevel ?? 0);
        return {
          code,
          benefit: type === 'percent' || type === 'percentage'
            ? `Giảm ${val}%${maxDisc > 0 ? ` (tối đa ${formatVnd(maxDisc)})` : ''}`
            : `Giảm ${formatVnd(val)}`,
          min_order: minOrd > 0 ? formatVnd(minOrd) : '0đ',
          vip_requirement: minVip > 0 ? `Từ hạng VIP cấp ${minVip}` : 'Mọi khách hàng'
        };
      });

    const saleModels = products
      .filter(p => p.DiscountPercent > 0 && p.Status !== 'sold_out' && (p.StockBox + p.StockCard) > 0)
      .sort((a, b) => b.DiscountPercent - a.DiscountPercent)
      .slice(0, 5)
      .map(serializeProductBrief);

    return {
      shipping_policy: `Phí ship đồng giá SPX Express ${formatVnd(shop.shippingFee || 11000)} (hoặc 0đ nếu nhận trực tiếp tại Showroom Biên Hòa).`,
      active_vouchers: activeCoupons,
      top_discounted_models: saleModels,
      vip_tiers: [
        'Hạng Đồng (Mặc định khi tạo tài khoản)',
        'Hạng Bạc (Tích lũy tiền hàng đã giao từ 200.000đ)',
        'Hạng Vàng (Từ 500.000đ)',
        'VIP Bạch Kim (Trên 1.000.000đ — Mở khóa đặc quyền Ship COD 100%)',
        'VIP Kim Cương (Trên 5.000.000đ — Giảm 10% & ưu tiên suất Secret Chase)'
      ]
    };
  }

  if (name === 'get_store_policies') {
    const cfg = await settingsService.getAll().catch(() => ({}));
    const shipFee = Number.isFinite(Number(cfg?.shipping_fee)) ? Number(cfg.shipping_fee) : (shop.shippingFee || 11000);
    return {
      store_name: shop.name || 'MINI GT STORE BIÊN HÒA',
      address: shop.address || '38/2 Võ Thị Sáu, P. Quyết Thắng, TP. Biên Hòa, Đồng Nai',
      hours: shop.hours || '8:00 – 21:00 hằng ngày',
      hotline_zalo: shop.hotline || '0981.903.400',
      shipping_spx: `Giao toàn quốc qua SPX Express đồng giá ${formatVnd(shipFee)} (trả riêng cho bưu tá SPX khi nhận). Có bọc chống sốc 3 lớp bảo vệ góc hộp.`,
      showroom_pickup: 'Khách có thể chọn Nhận trực tiếp tại Showroom Biên Hòa (phí ship 0đ), hẹn ngày đến lấy và được giữ xe tối đa 7 ngày. Quá 7 ngày không đến nhận đơn sẽ tự động hủy.',
      payment_and_cod: 'Thanh toán tự động 24/7 qua cổng PayOS VietQR: chọn Chuyển khoản Full 100% tiền hàng hoặc Đặt cọc trước 30% + COD phần còn lại. PayOS tự động duyệt đơn sang CONFIRMED ngay khi tiền về, sau đó Admin đóng gói và lên mã vận đơn SPX. Ship COD 100% chỉ dành cho thành viên VIP Bạch Kim trở lên (đã tích lũy > 1.000.000đ) và đơn không có xe Pre-Order.',
      box_vs_card: '100% chính hãng TSM-Model / Pop Race / Kaido House tỷ lệ 1:64. Bản Hộp giấy (Box) nhỏ gọn, dễ mở trưng bày sa bàn. Bản Vỉ nhựa (Blister Card) ép seal nhựa trong suốt kèm bìa artwork đẹp để treo tường sưu tầm giữ giá.',
      loyalty_points: 'Khách đăng ký hội viên được tích điểm khi mua hàng & làm nhiệm vụ để đổi voucher hoặc mô hình quà tặng trong mục Hồ sơ hội viên.',
      unsupported_services: 'Shop CHỈ bán mô hình xe 1:64 mới nguyên seal chính hãng; hiện CHƯA có chính sách thu mua lại xe cũ (thu xe), ký gửi, trao đổi (trade-in), độ xe/custom/sơn lại/in 3D hay sửa chữa mô hình. Tuyệt đối KHÔNG trả lời là shop có thu xe; nếu khách muốn hỏi riêng chủ shop thì hướng dẫn nhắn Zalo 0981.903.400 hoặc gọi escalate_to_human_admin.',
      creators_and_project: 'Website thuộc Đồ án Thiết kế Web Thương mại Điện tử tại Trường Đại Học Lạc Hồng (LHU) — TP. Biên Hòa, phát triển bởi 2 đồng sáng lập: Đỗ Quốc Thịnh (Full-Stack Lead, Backend, DB & AI) và Nguyễn Đình Nam (Frontend & UI/UX Architect).'
    };
  }

  if (name === 'get_my_account_and_orders') {
    const uid = Number(opts.userId || 0);
    const specificCode = String(args.order_code || '').trim().replace(/^#/, '').toUpperCase();
    if (!uid || uid <= 0) {
      // Cho phép khách vãng lai kiểm tra trạng thái thanh toán thật của đúng mã đơn vừa tạo (KHÔNG trả PII SĐT/địa chỉ)
      if (specificCode && /^MGT-[A-Z0-9\-]{5,}$/i.test(specificCode)) {
        try {
          const oRes = await db.query(`
            SELECT OrderCode, Status, PaymentStatus, PaymentMethod, ShippingMethod, TrackingCode, Total, DepositAmount
            FROM Orders WHERE UPPER(OrderCode) = @code LIMIT 1
          `, { code: specificCode });
          const row = oRes.recordset?.[0];
          if (row) {
            const paySt = String(row.PaymentStatus ?? row.paymentstatus ?? 'UNPAID').toUpperCase();
            const ordSt = String(row.Status ?? row.status ?? 'PENDING').toUpperCase();
            const isPaid = paySt === 'PAID' || paySt === 'PARTIALLY_PAID' || ['CONFIRMED', 'PREPARING', 'SHIPPING', 'DELIVERED'].includes(ordSt);
            return {
              authenticated: false,
              checked_by_order_code: true,
              order_code: row.OrderCode ?? row.ordercode,
              status: ordSt,
              payment_status: paySt,
              payment_method: row.PaymentMethod ?? row.paymentmethod,
              shipping_method: row.ShippingMethod ?? row.shippingmethod,
              tracking_code: row.TrackingCode ?? row.trackingcode ?? null,
              is_payment_confirmed: isPaid,
              note: isPaid
                ? 'PayOS đã xác nhận nhận tiền và tự động duyệt đơn! Admin sẽ đóng gói và lên mã vận đơn SPX sớm nhất.'
                : 'Hệ thống PayOS CHƯA ghi nhận giao dịch chuyển khoản vào đơn này (vẫn đang PENDING / UNPAID). Vui lòng hướng dẫn khách quét mã PayOS trên thẻ hoặc bấm nút "Kiểm tra đã duyệt chưa" sau 10–20 giây.'
            };
          }
          return {
            authenticated: false,
            checked_by_order_code: true,
            order_code: specificCode,
            found: false,
            note: `Không tìm thấy mã đơn ${specificCode} trong hệ thống.`
          };
        } catch (_) {}
      }
      return {
        authenticated: false,
        instruction: 'Khách hàng CHƯA đăng nhập. Khách vãng lai vẫn có thể ĐẶT HÀNG trực tiếp qua chat bằng cách cung cấp Họ tên, SĐT (10 số) và Địa chỉ; nếu khách hỏi đã chuyển khoản cho mã đơn vừa tạo thì truyền order_code (MGT-...) vào tool này để kiểm tra trạng thái PayOS thật.'
      };
    }
    const [userRes, listRes, loyalty] = await Promise.all([
      db.query(`
        SELECT FullName, Email, Phone, Address, address_type, province_name, district_name, ward_name, street_detail,
               COALESCE(vip_level, 1)::int AS vip_level, COALESCE(total_spent, 0) AS total_spent
        FROM Users WHERE UserId = @uid LIMIT 1
      `, { uid }).catch(() => ({ recordset: [] })),
      orderService.listOrders({
        userId: uid,
        userEmail: opts.customerEmail || '',
        userPhone: opts.customerPhone || '',
        q: specificCode || undefined,
        page: 1,
        pageSize: 5,
        skipAutoCancel: true
      }).catch(() => ({ items: [] })),
      loyaltyService.getUserOverview(uid).catch(() => null)
    ]);

    const uRow = userRes.recordset?.[0] || {};
    const savedName = uRow.FullName || uRow.fullname || opts.customerName || '';
    const savedPhone = uRow.Phone || uRow.phone || opts.customerPhone || '';
    const savedAddr = uRow.Address || uRow.address || '';
    const vipLevel = Number(uRow.vip_level || 1);
    const totalSpent = Number(uRow.total_spent || 0);
    const canUseCod = vipLevel >= 4 || totalSpent > 1000000;

    const orders = (listRes?.items || []).map(o => ({
      order_code: o.code,
      status: o.status,
      payment_status: o.paymentStatus,
      payment_method: o.paymentMethod,
      shipping_method: o.shippingMethod,
      tracking_code: o.trackingCode || null,
      total: formatVnd(o.total),
      deposit_amount: o.depositAmount > 0 ? formatVnd(o.depositAmount) : null,
      payable_on_delivery: o.payableOnDelivery != null ? formatVnd(o.payableOnDelivery) : null,
      created_at: o.createdAt,
      items: (o.items || []).map(it => `${it.productName} (${it.packagingOption === 'card' ? 'Card' : 'Box'} x${it.quantity})`)
    }));

    return {
      authenticated: true,
      profile: {
        full_name: savedName,
        phone: savedPhone,
        email: uRow.Email || uRow.email || opts.customerEmail || '',
        address: savedAddr,
        address_type: uRow.address_type || 'new',
        province_name: uRow.province_name || '',
        district_name: uRow.district_name || '',
        ward_name: uRow.ward_name || '',
        street_detail: uRow.street_detail || '',
        is_profile_complete: Boolean(savedName && savedPhone && savedAddr && savedAddr.length >= 8),
        vip_level: vipLevel,
        can_use_cod: canUseCod
      },
      loyalty_points: loyalty?.balance ?? null,
      orders_count_returned: orders.length,
      orders
    };
  }

  if (name === 'escalate_to_human_admin') {
    escalationState.triggered = true;
    escalationState.reason = String(args.reason || 'human_requested').slice(0, 60);
    escalationState.summary = String(args.summary || '').slice(0, 200);
    return {
      escalated: true,
      note: 'Đã gắn cờ chuyển cuộc trò chuyện lên bảng chờ ưu tiên của Admin Thịnh & Nam. Hãy thông báo lịch sự, ngắn gọn cho khách biết Admin đã nhận thông báo và sẽ phản hồi sớm.'
    };
  }

  return { error: `Unknown tool: ${name}` };
}

// =====================================================================
// 4. SYSTEM PROMPT — SHARP, THOUGHTFUL, NON-ROBOTIC DIECAST CONSULTANT
// =====================================================================
function buildAgentSystemPrompt(opts = {}, storeData = null) {
  const authLine = opts.userId
    ? `Khách đã đăng nhập: "${opts.customerName || 'Hội viên'}" (được gọi get_my_account_and_orders).`
    : 'Khách vãng lai (đặt hàng qua chat bình thường; hỏi đơn cũ/VIP thì nhắc đăng nhập).';

  const products = storeData?.products || [];
  const contextLines = [];
  if (opts.activeProductSku && products.length) {
    const activeProd = matchExactProductByCode(products, opts.activeProductSku);
    if (activeProd) {
      const b = serializeProductBrief(activeProd);
      contextLines.push(`XE ĐANG XEM: [${b.sku}] ${b.name} (${b.status}, B:${b.price_box_formatted || '-'}/${b.stock_box}, C:${b.price_card_formatted || '-'}/${b.stock_card}). Khách nói "mẫu này" -> [${b.sku}].`);
    }
  }
  if (Array.isArray(opts.cartItems) && opts.cartItems.length > 0 && products.length) {
    const resolvedCart = opts.cartItems.slice(0, 8).map(ci => {
      const p = matchExactProductByCode(products, ci.sku || ci.productId);
      const skuTxt = p ? `[${p.Sku}]` : (ci.sku || 'SKU?');
      const packTxt = String(ci.packaging || 'box').toLowerCase() === 'card' ? 'Card' : 'Box';
      const qty = Math.max(1, parseInt(ci.quantity, 10) || 1);
      return `${qty}x${skuTxt}(${packTxt})`;
    });
    if (resolvedCart.length) {
      contextLines.push(`GIỎ HÀNG TRÌNH DUYỆT: ${resolvedCart.join(', ')}. Hỏi tính/chốt giỏ -> gọi calculate_order_quote.`);
    }
  }

  const compactCatalog = buildCompactCatalogIndex(storeData);

  return [
    'Bạn là "Bé Bot 1:64" của MINI GT STORE BIÊN HÒA (38/2 Võ Thị Sáu, Biên Hòa). Xưng "em", gọi "anh/chị", trả lời gọn 2–6 dòng.',
    buildVnUpcomingCalendarLine(),
    authLine,
    ...contextLines,
    compactCatalog ? `\n${compactCatalog}` : '',
    '',
    'LUẬT:',
    '1. THẬT 100%: Không bịa SKU, giá, tồn, STK, mã đơn, voucher. Nhắc xe ghi `[SKU]` (không backtick). Giá B/C đã giảm — KHÔNG trừ thêm %. Xe hết gợi ý 1–2 mẫu sẵn.',
    '2. CHÍNH SÁCH: Box=Hộp giấy; Card=Vỉ Blister. Báo tổng tiền PHẢI gọi `calculate_order_quote`. KHÔNG Freeship 1tr, KHÔNG hộp PVC +15k.',
    '3. LÊN ĐƠN (SPX & GDTT): Đủ (a) `[SKU]`+Box/Card+SL; (b) "gdtt/ghé shop/qua showroom/nhận trực tiếp" => `PICKUP` (ship 0đ, không hỏi địa chỉ nhà, chỉ cần Tên+SĐT+ngày hẹn ≤7 ngày theo LỊCH, KHÔNG nhắc SPX). Giao SPX => gọi `get_my_account_and_orders` & `get_active_promotions_and_vouchers` (đăng nhập) hoặc `validate_customer_address` (vãng lai, báo 34 tỉnh MỚI/63 tỉnh CŨ); (c) chọn PayOS Full 100% / Cọc 30% (+ trả 70% tại Showroom nếu PICKUP, COD SPX nếu SPX; trả 100% khi nhận cho VIP4+ xe sẵn); (d) báo giá `calculate_order_quote`, khách xác nhận mới gọi `create_order_from_chat(confirmed_by_customer:true)`.',
    '4. PAYOS: CHỈ báo mã đơn & quét QR khi `create_order_from_chat` trả `created:true` (CẤM bịa mã đơn!). Hạn QR 5p, bấm thẻ PayOS bên dưới (không dán link). "Đã chuyển" PHẢI gọi `get_my_account_and_orders(order_code)` check DB.',
    '5. NGOÀI PHẠM VI: Shop CHƯA thu xe cũ/ký gửi/trade-in/độ/sửa xe — báo thẳng chưa hỗ trợ. Việc ngoài `get_store_policies` gợi ý Zalo 0981.903.400 / `escalate_to_human_admin`.'
  ].filter(Boolean).join('\n');
}

function cleanModelOutput(rawText) {
  return String(rawText || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/\[ESCALATE\]/gi, '')
    .trim();
}

// =====================================================================
// 5. PROVIDER RUNNERS: GEMINI (NATIVE THINKING + TOOLS) & GROQ (OPENAI TOOLS)
// =====================================================================
async function runGeminiAgent({ userMessage, history, storeData, opts, requestState }) {
  const apiKeys = getGeminiApiKeys();
  if (!apiKeys.length || Date.now() < providerCooldownUntil.gemini) return null;

  const thinkingBudget = computeThinkingBudget(userMessage);
  const systemText = buildAgentSystemPrompt(opts, storeData);
  const trimmedPrior = buildTrimmedHistory(history);
  const baseContents = [];
  for (const h of trimmedPrior) {
    const role = h.isUser ? 'user' : 'model';
    if (baseContents.length && baseContents[baseContents.length - 1].role === role) {
      baseContents[baseContents.length - 1].parts[0].text += `\n${h.text}`;
    } else {
      baseContents.push({ role, parts: [{ text: h.text }] });
    }
  }
  if (baseContents.length && baseContents[0].role === 'model') baseContents.shift();
  baseContents.push({ role: 'user', parts: [{ text: String(userMessage || '').trim() }] });

  const modelsToTry = Array.from(new Set(DEFAULT_GEMINI_MODELS.filter(Boolean)));

  for (let ki = 0; ki < apiKeys.length; ki++) {
    const apiKey = apiKeys[ki];
    for (const modelName of modelsToTry) {
      const modelKey = `k${ki}:${modelName}`;
      if (isModelCoolingDown('gemini', modelKey)) continue;
      const contents = baseContents.map(c => ({ role: c.role, parts: c.parts.map(p => ({ ...p })) }));
      const collectedSkus = new Set();
      const escalationState = { triggered: false, reason: null, summary: null };
      const payosState = { card: null };
      let apiCalls = 0;
      let toolCalls = 0;
      let promptTokens = 0;
      let completionTokens = 0;
      const startedAt = Date.now();
      let switchNextModel = false;

      for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
        const controller = new AbortController();
        const timeoutMs = resolveTurnTimeoutMs(userMessage, Boolean(requestState?.createdOrder));
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        try {
          const generationConfig = {
            temperature: 0.25,
            topP: 0.9,
            maxOutputTokens: 900
          };
          if (/2\.5|3/.test(modelName) && !/flash-lite/i.test(modelName)) {
            generationConfig.thinkingConfig = { thinkingBudget: round === 0 ? thinkingBudget : 0 };
          }

          apiCalls += 1;
          const resp = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent?key=${encodeURIComponent(apiKey)}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              signal: controller.signal,
              body: JSON.stringify({
                systemInstruction: { parts: [{ text: systemText }] },
                contents,
                tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
                generationConfig
              })
            }
          );

          if (resp.status === 429) {
            markModelCooldown('gemini', modelKey, COOLDOWN_ON_429_MS);
            recordAiUsage({
              provider: 'gemini',
              apiCalls: 1,
              rateLimit429: 1,
              model: modelName,
              errorMsg: `HTTP 429 on ${modelName}`
            }).catch(() => {});
            switchNextModel = true;
            break;
          }

          if (!resp.ok) {
            const errBody = await resp.text().catch(() => '');
            if (resp.status === 400 || resp.status === 404) {
              markModelCooldown('gemini', modelKey, BROKEN_MODEL_COOLDOWN_MS);
            }
          recordAiUsage({
            provider: 'gemini',
            apiCalls: 1,
            errors: 1,
            model: modelName,
            errorMsg: `HTTP ${resp.status}: ${errBody.slice(0, 140)}`
          }).catch(() => {});
          switchNextModel = true;
          break;
        }

        const data = await resp.json();
        promptTokens += Number(data?.usageMetadata?.promptTokenCount || 0);
        completionTokens += Number(data?.usageMetadata?.candidatesTokenCount || 0) + Number(data?.usageMetadata?.thoughtsTokenCount || 0);

        const cand = data?.candidates?.[0];
        const parts = cand?.content?.parts || [];
        if (!cand || cand.finishReason === 'SAFETY' || !parts.length) {
          switchNextModel = true;
          break;
        }

        const fnCalls = parts.filter(p => p && p.functionCall && p.functionCall.name);
        if (fnCalls.length > 0 && round < MAX_TOOL_ROUNDS) {
          // Preserve complete model content parts (including thoughtSignature for Gemini 2.5/3)
          contents.push({ role: 'model', parts });
          const responseParts = [];
          for (const fcPart of fnCalls) {
            toolCalls += 1;
            const fnName = fcPart.functionCall.name;
            const fnArgs = fcPart.functionCall.args || {};
            const toolResult = await executeAgentTool(fnName, fnArgs, {
              storeData,
              opts,
              collectedSkus,
              escalationState,
              payosState,
              requestState
            });
            responseParts.push({
              functionResponse: {
                name: fnName,
                response: toolResult
              }
            });
          }
          contents.push({ role: 'user', parts: responseParts });
          continue;
        }

        const finalText = cleanModelOutput(
          parts
            .filter(p => p && typeof p.text === 'string' && !p.thought)
            .map(p => p.text)
            .join('')
        );

        if (finalText) {
          const latencyMs = Date.now() - startedAt;
          await recordAiUsage({
            provider: 'gemini',
            apiCalls,
            chatReplies: 1,
            toolCalls,
            promptTokens,
            completionTokens,
            latencyMs,
            model: modelName
          });
          return {
            provider: 'gemini',
            model: modelName,
            text: finalText,
            collectedSkus: Array.from(collectedSkus),
            escalationState,
            payosCard: payosState.card || null
          };
        }
        switchNextModel = true;
        break;
      } catch (err) {
        await recordAiUsage({
          provider: 'gemini',
          apiCalls: 1,
          errors: 1,
          model: modelName,
          errorMsg: err.message
        });
        switchNextModel = true;
        break;
      } finally {
        clearTimeout(timer);
      }
    }

      if (!switchNextModel) break;
    }
  }

  // All Gemini Flash models failed or hit 429 -> short 45s cooldown so traffic fails over fast
  providerCooldownUntil.gemini = Date.now() + COOLDOWN_ON_429_MS;
  return null;
}

function toOpenAiTools() {
  const convertSchema = (node) => {
    if (!node || typeof node !== 'object') return node;
    const out = { ...node };
    if (typeof out.type === 'string') out.type = out.type.toLowerCase();
    if (out.properties) {
      const nextProps = {};
      for (const [k, v] of Object.entries(out.properties)) nextProps[k] = convertSchema(v);
      out.properties = nextProps;
    }
    if (out.items) out.items = convertSchema(out.items);
    return out;
  };
  return TOOL_DECLARATIONS.map(t => ({
    type: 'function',
    function: {
      name: t.name,
      description: t.description,
      parameters: convertSchema(t.parameters)
    }
  }));
}

async function runOpenAiCompatAgent({
  providerName,
  apiKey,
  baseUrl,
  candidateModels,
  userMessage,
  history,
  storeData,
  opts,
  requestState
}) {
  if (!providerName || !apiKey || !baseUrl || !Array.isArray(candidateModels) || !candidateModels.length) {
    return null;
  }

  const systemText = buildAgentSystemPrompt(opts, storeData);
  const trimmedPrior = buildTrimmedHistory(history);
  const baseMessages = [{ role: 'system', content: systemText }];
  for (const h of trimmedPrior) {
    baseMessages.push({
      role: h.isUser ? 'user' : 'assistant',
      content: h.text
    });
  }
  baseMessages.push({ role: 'user', content: String(userMessage || '').trim() });
  const tools = toOpenAiTools();

  for (const modelName of candidateModels) {
    if (isModelCoolingDown(providerName, modelName)) continue;
    const messages = baseMessages.map(m => ({ ...m }));
    const collectedSkus = new Set();
    const escalationState = { triggered: false, reason: null, summary: null };
    const payosState = { card: null };
    let apiCalls = 0;
    let toolCalls = 0;
    let promptTokens = 0;
    let completionTokens = 0;
    const startedAt = Date.now();
    let tryNext = false;

    for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
      const controller = new AbortController();
      const timeoutMs = resolveTurnTimeoutMs(userMessage, Boolean(requestState?.createdOrder));
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        apiCalls += 1;
        const resp = await fetch(`${baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`
          },
          signal: controller.signal,
          body: JSON.stringify({
            model: modelName,
            temperature: 0.25,
            max_tokens: 850,
            messages,
            tools,
            tool_choice: round < MAX_TOOL_ROUNDS ? 'auto' : 'none'
          })
        });

        if (resp.status === 429) {
          markModelCooldown(providerName, modelName, COOLDOWN_ON_429_MS);
          recordAiUsage({
            provider: providerName,
            apiCalls: 1,
            rateLimit429: 1,
            model: modelName,
            errorMsg: `HTTP 429 on ${modelName}`
          }).catch(() => {});
          tryNext = true;
          break;
        }

        if (!resp.ok) {
          const errBody = await resp.text().catch(() => '');
          if (resp.status === 400 || resp.status === 404) {
            markModelCooldown(providerName, modelName, BROKEN_MODEL_COOLDOWN_MS);
          }
          recordAiUsage({
            provider: providerName,
            apiCalls: 1,
            errors: 1,
            model: modelName,
            errorMsg: `HTTP ${resp.status}: ${errBody.slice(0, 140)}`
          }).catch(() => {});
          tryNext = true;
          break;
        }

        const data = await resp.json();
        promptTokens += Number(data?.usage?.prompt_tokens || 0);
        completionTokens += Number(data?.usage?.completion_tokens || 0);

        const msg = data?.choices?.[0]?.message;
        if (!msg) {
          tryNext = true;
          break;
        }

        if (Array.isArray(msg.tool_calls) && msg.tool_calls.length > 0 && round < MAX_TOOL_ROUNDS) {
          messages.push({
            role: 'assistant',
            content: msg.content || '',
            tool_calls: msg.tool_calls
          });
          for (const tc of msg.tool_calls) {
            toolCalls += 1;
            let parsedArgs = {};
            try {
              parsedArgs = tc.function?.arguments ? JSON.parse(tc.function.arguments) : {};
            } catch (_) {
              parsedArgs = {};
            }
            const toolResult = await executeAgentTool(tc.function?.name, parsedArgs, {
              storeData,
              opts,
              collectedSkus,
              escalationState,
              payosState,
              requestState
            });
            messages.push({
              role: 'tool',
              tool_call_id: tc.id,
              content: JSON.stringify(toolResult)
            });
          }
          continue;
        }

        const finalText = cleanModelOutput(msg.content);
        if (finalText) {
          const latencyMs = Date.now() - startedAt;
          await recordAiUsage({
            provider: providerName,
            apiCalls,
            chatReplies: 1,
            toolCalls,
            promptTokens,
            completionTokens,
            latencyMs,
            model: modelName
          });
          return {
            provider: providerName,
            model: modelName,
            text: finalText,
            collectedSkus: Array.from(collectedSkus),
            escalationState,
            payosCard: payosState.card || null
          };
        }
        tryNext = true;
        break;
      } catch (err) {
        await recordAiUsage({
          provider: providerName,
          apiCalls: 1,
          errors: 1,
          model: modelName,
          errorMsg: err.message
        });
        tryNext = true;
        break;
      } finally {
        clearTimeout(timer);
      }
    }

    if (!tryNext) break;
  }

  if (providerName in providerCooldownUntil) {
    providerCooldownUntil[providerName] = Date.now() + COOLDOWN_ON_429_MS;
  }
  return null;
}

async function runGroqOrOpenAiAgent({ userMessage, history, storeData, opts, requestState }) {
  if (process.env.GROQ_API_KEY && Date.now() >= providerCooldownUntil.groq) {
    return runOpenAiCompatAgent({
      providerName: 'groq',
      apiKey: process.env.GROQ_API_KEY,
      baseUrl: (process.env.GROQ_BASE_URL || 'https://api.groq.com/openai/v1').replace(/\/+$/, ''),
      candidateModels: Array.from(new Set(DEFAULT_GROQ_MODELS.filter(Boolean))),
      userMessage, history, storeData, opts, requestState
    });
  }
  if (process.env.OPENAI_API_KEY) {
    return runOpenAiCompatAgent({
      providerName: 'openai',
      apiKey: process.env.OPENAI_API_KEY,
      baseUrl: (process.env.LLM_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, ''),
      candidateModels: [process.env.LLM_MODEL || 'gpt-4o-mini'],
      userMessage, history, storeData, opts, requestState
    });
  }
  if (process.env.OPENROUTER_API_KEY) {
    return runOpenAiCompatAgent({
      providerName: 'openai',
      apiKey: process.env.OPENROUTER_API_KEY,
      baseUrl: 'https://openrouter.ai/api/v1',
      candidateModels: [process.env.LLM_MODEL || 'google/gemini-2.5-flash'],
      userMessage, history, storeData, opts, requestState
    });
  }
  return null;
}

async function runCloudflareWorkersAiAgent({ userMessage, history, storeData, opts, requestState }) {
  if (!hasCloudflareWorkersAi() || Date.now() < providerCooldownUntil.cloudflare) return null;
  const accountId = encodeURIComponent(String(process.env.CLOUDFLARE_ACCOUNT_ID).trim());
  return runOpenAiCompatAgent({
    providerName: 'cloudflare',
    apiKey: String(process.env.CLOUDFLARE_API_TOKEN).trim(),
    baseUrl: `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/v1`,
    candidateModels: Array.from(new Set(DEFAULT_CLOUDFLARE_MODELS.filter(Boolean))),
    userMessage, history, storeData, opts, requestState
  });
}

// =====================================================================
// 6. MAIN AGENT ENTRYPOINT
// =====================================================================
function hasConfiguredLlm() {
  return Boolean(
    getGeminiApiKeys().length > 0 ||
    process.env.GROQ_API_KEY ||
    hasCloudflareWorkersAi() ||
    process.env.OPENAI_API_KEY ||
    process.env.OPENROUTER_API_KEY ||
    (process.env.LLM_API_KEY && process.env.LLM_BASE_URL)
  );
}

async function runSmartSalesAgent({ userMessage, conversationHistory = [], storeData, opts = {} }) {
  if (!hasConfiguredLlm()) return null;

  const sessionKey = opts.userId ? `u:${opts.userId}` : (opts.sessionId ? `s:${opts.sessionId}` : null);
  const rate = checkSessionRateLimit(sessionKey);
  if (!rate.allowed) {
    return {
      rateLimited: true,
      message: `Dạ anh/chị nhắn hơi nhanh nên hệ thống tạm nghỉ ${rate.retrySec} giây để xử lý chuẩn xác nhất. Anh/chị chờ vài giây rồi nhắn lại giúp em nhé!`,
      matchedSkus: [],
      isEscalated: false
    };
  }

  // Tier 0 Fast-path: 0-token instant answer for static/settings store FAQs
  const fastFaq = tryFastPathFaq(userMessage, storeData);
  if (fastFaq) {
    await recordAiUsage({
      provider: 'local_fallback',
      chatReplies: 1,
      latencyMs: 1,
      model: 'fast_path_0token'
    });
    return {
      provider: 'local_fallback',
      model: 'fast_path_0token',
      message: fastFaq.message,
      suggestions: fastFaq.suggestions || [],
      matchedSkus: [],
      isEscalated: false
    };
  }

  const requestState = { createdOrder: null };

  // Tier 1: Gemini (Thinking + Function Calling)
  let res = await runGeminiAgent({
    userMessage,
    history: conversationHistory,
    storeData,
    opts,
    requestState
  });

  // Tier 2: Groq / OpenAI-compat Function Calling backup
  if (!res) {
    res = await runGroqOrOpenAiAgent({
      userMessage,
      history: conversationHistory,
      storeData,
      opts,
      requestState
    });
  }

  // Tier 3: Cloudflare Workers AI backup (10,000 Neurons/day free)
  if (!res) {
    res = await runCloudflareWorkersAiAgent({
      userMessage,
      history: conversationHistory,
      storeData,
      opts,
      requestState
    });
  }

  if (!res) {
    if (requestState.createdOrder?.toolResult?.order_code) {
      const tr = requestState.createdOrder.toolResult;
      const isPickupCreated = String(tr.shipping_method || '').toUpperCase().includes('PICKUP') || String(tr.shipping_fee || '').startsWith('0');
      const shipDesc = isPickupCreated
        ? `Nhận trực tiếp tại Showroom Biên Hòa (0đ)`
        : `Phí ship SPX: ${tr.shipping_fee}`;
      const remainLbl = isPickupCreated ? 'Trả trực tiếp tại Showroom khi nhận' : 'Thanh toán cho bưu tá SPX (COD)';
      const afterNote = isPickupCreated
        ? 'PayOS sẽ tự duyệt đơn & giữ xe tại Showroom Biên Hòa tối đa 7 ngày ạ!'
        : 'PayOS sẽ tự duyệt đơn ngay khi nhận tiền, sau đó Admin đóng gói lên mã SPX ạ!';
      res = {
        provider: 'local_fallback',
        model: 'order_confirmed_guard',
        text: `Dạ em đã tạo đơn hàng **#${tr.order_code}** thành công!\n- **Tổng tiền:** ${tr.grand_total} (${shipDesc})\n- **Cần thanh toán qua PayOS:** ${tr.pay_now_via_payos} | **${remainLbl}:** ${tr.payable_on_delivery}\nAnh/chị quét mã QR hoặc bấm nút PayOS bên dưới để hoàn tất — ${afterNote}`,
        collectedSkus: [],
        escalationState: { triggered: false },
        payosCard: requestState.createdOrder.payosCard || null
      };
    } else {
      return null;
    }
  }

  // Self-Verification Guardrail: kiểm chứng & sửa mã [SKU] + chặn ảo giác mã đơn giả khi chưa tạo đơn thật
  let finalMessage = verifyAndRepairSkuMentions(res.text, storeData?.products || []);
  finalMessage = verifyAndRepairOrderMentions(finalMessage, {
    products: storeData?.products || [],
    createdOrderCode: requestState.createdOrder?.toolResult?.order_code || res.payosCard?.orderCode || null
  });
  if (res.payosCard && res.payosCard.orderCode) {
    const c = res.payosCard;
    const expMs = Number(c.expiresAt || (Date.now() + 5 * 60 * 1000));
    const tag = `[PAYOS_CARD:${c.orderCode}|${c.amount}|${c.isDeposit ? 1 : 0}|${c.payableOnDelivery}|${c.checkoutUrl || ''}|${c.bin || '970422'}|${c.accountNumber || ''}|${encodeURIComponent(c.accountName || '')}|${expMs}]`;
    if (!finalMessage.includes('[PAYOS_CARD:')) {
      finalMessage = `${finalMessage}\n${tag}`;
    }
  }

  return {
    provider: res.provider,
    model: res.model,
    message: finalMessage,
    matchedSkus: res.collectedSkus || [],
    payosCard: res.payosCard || null,
    isEscalated: Boolean(res.escalationState?.triggered),
    reason: res.escalationState?.reason || undefined,
    escalationSummary: res.escalationState?.summary || undefined
  };
}

module.exports = {
  DEFAULT_GEMINI_MODELS,
  hasConfiguredLlm,
  getGeminiApiKeys,
  runSmartSalesAgent,
  recordAiUsage,
  getAiUsageDashboard,
  computeThinkingBudget,
  buildTrimmedHistory,
  buildAgentSystemPrompt,
  tryFastPathFaq,
  validateVietnameseAddress,
  matchExactProductByCode,
  findSimilarInStockProducts,
  buildCompactCatalogIndex,
  verifyAndRepairSkuMentions,
  buildVnUpcomingCalendarLine,
  resolvePickupDateInput,
  verifyAndRepairOrderMentions
};
