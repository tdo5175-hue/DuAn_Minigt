/**
 * Tải dữ liệu địa chính Việt Nam tĩnh (Trước sáp nhập 3 cấp 63 tỉnh & Sau sáp nhập 2 cấp 34 tỉnh)
 * Nguồn: provinces.open-api.vn (v1 & v2)
 * Đầu ra:
 *  - data/vn-address-old.json
 *  - data/vn-address-new.json
 *
 * Chạy: node server/scripts/fetch_vn_address.js
 */
const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '../..');
const DATA_DIR = path.join(ROOT_DIR, 'data');

const OLD_API_URL = 'https://provinces.open-api.vn/api/v1/?depth=3';
const NEW_API_URL = 'https://provinces.open-api.vn/api/v2/?depth=2';
const REQUEST_TIMEOUT_MS = 25000;
const MAX_RETRIES = 3;

async function fetchJsonWithRetry(url, label) {
  let lastError = null;
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      console.log(`[VN-ADDRESS] (${attempt}/${MAX_RETRIES}) Đang tải ${label}: ${url}`);
      const res = await fetch(url, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'User-Agent': 'MiniGTStore-VNAddressFetcher/1.0'
        },
        signal: controller.signal
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} ${res.statusText}`);
      }
      const data = await res.json();
      if (!Array.isArray(data)) {
        throw new Error(`Dữ liệu ${label} không phải mảng JSON hợp lệ`);
      }
      return data;
    } catch (err) {
      lastError = err;
      console.warn(`[VN-ADDRESS] Lần ${attempt} thất bại (${label}): ${err.message}`);
      if (attempt < MAX_RETRIES) {
        await new Promise((r) => setTimeout(r, 1000 * attempt));
      }
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error(`Không thể tải ${label} sau ${MAX_RETRIES} lần thử: ${lastError?.message || 'Unknown error'}`);
}

function normalizeOldData(rawProvinces) {
  return rawProvinces.map((p) => ({
    code: String(p.code),
    name: String(p.name || '').trim(),
    districts: Array.isArray(p.districts)
      ? p.districts.map((d) => ({
          code: String(d.code),
          name: String(d.name || '').trim(),
          wards: Array.isArray(d.wards)
            ? d.wards.map((w) => ({
                code: String(w.code),
                name: String(w.name || '').trim()
              }))
            : []
        }))
      : []
  }));
}

function normalizeNewData(rawProvinces) {
  return rawProvinces.map((p) => ({
    code: String(p.code),
    name: String(p.name || '').trim(),
    wards: Array.isArray(p.wards)
      ? p.wards.map((w) => ({
          code: String(w.code),
          name: String(w.name || '').trim()
        }))
      : []
  }));
}

function validateOldData(provinces) {
  if (!Array.isArray(provinces) || provinces.length !== 63) {
    throw new Error(`Dữ liệu CŨ không hợp lệ: kỳ vọng 63 Tỉnh/TP, nhận được ${provinces?.length ?? 0}`);
  }
  let districtCount = 0;
  let wardCount = 0;
  for (const p of provinces) {
    if (!p.code || !p.name || !Array.isArray(p.districts) || p.districts.length === 0) {
      throw new Error(`Tỉnh/TP CŨ thiếu quận/huyện: ${p?.name || p?.code}`);
    }
    districtCount += p.districts.length;
    for (const d of p.districts) {
      if (!d.code || !d.name || !Array.isArray(d.wards)) {
        throw new Error(`Quận/Huyện CŨ không hợp lệ: ${d?.name || d?.code}`);
      }
      wardCount += d.wards.length;
    }
  }
  if (districtCount < 600 || wardCount < 9000) {
    throw new Error(`Số lượng ĐVHC CŨ bất thường: ${districtCount} quận/huyện, ${wardCount} phường/xã`);
  }
  return { provinces: provinces.length, districts: districtCount, wards: wardCount };
}

function validateNewData(provinces) {
  if (!Array.isArray(provinces) || provinces.length !== 34) {
    throw new Error(`Dữ liệu MỚI không hợp lệ: kỳ vọng 34 Tỉnh/TP, nhận được ${provinces?.length ?? 0}`);
  }
  let wardCount = 0;
  for (const p of provinces) {
    if (!p.code || !p.name || !Array.isArray(p.wards) || p.wards.length === 0) {
      throw new Error(`Tỉnh/TP MỚI thiếu phường/xã: ${p?.name || p?.code}`);
    }
    wardCount += p.wards.length;
  }
  if (wardCount < 3000) {
    throw new Error(`Tổng số phường/xã MỚI quá thấp (${wardCount} < 3000)`);
  }
  return { provinces: provinces.length, wards: wardCount };
}

function writeJsonAtomic(targetPath, data) {
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  const tmpPath = `${targetPath}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data), 'utf8');
  fs.renameSync(tmpPath, targetPath);
}

async function main() {
  const [rawOld, rawNew] = await Promise.all([
    fetchJsonWithRetry(OLD_API_URL, 'Địa chỉ CŨ (v1 3 cấp)'),
    fetchJsonWithRetry(NEW_API_URL, 'Địa chỉ MỚI (v2 2 cấp)')
  ]);

  const oldNormalized = normalizeOldData(rawOld);
  const newNormalized = normalizeNewData(rawNew);

  const oldStats = validateOldData(oldNormalized);
  const newStats = validateNewData(newNormalized);

  const oldFile = path.join(DATA_DIR, 'vn-address-old.json');
  const newFile = path.join(DATA_DIR, 'vn-address-new.json');

  writeJsonAtomic(oldFile, oldNormalized);
  writeJsonAtomic(newFile, newNormalized);

  const oldSizeKb = (fs.statSync(oldFile).size / 1024).toFixed(1);
  const newSizeKb = (fs.statSync(newFile).size / 1024).toFixed(1);

  console.log('✅ [VN-ADDRESS] Đã tạo dữ liệu tĩnh thành công:');
  console.log(`   - ${oldFile} (${oldSizeKb} KB): ${oldStats.provinces} Tỉnh/TP, ${oldStats.districts} Quận/Huyện, ${oldStats.wards} Phường/Xã`);
  console.log(`   - ${newFile} (${newSizeKb} KB): ${newStats.provinces} Tỉnh/TP, ${newStats.wards} Phường/Xã/Đặc khu`);
}

if (require.main === module) {
  main().catch((err) => {
    console.error('❌ [VN-ADDRESS] Lỗi:', err.message);
    process.exit(1);
  });
}

module.exports = { main };
