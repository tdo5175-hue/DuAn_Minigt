'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

interface WardItem {
  code: string;
  name: string;
}

interface DistrictItem {
  code: string;
  name: string;
  wards: WardItem[];
}

interface NewProvinceItem {
  code: string;
  name: string;
  wards: WardItem[];
}

interface OldProvinceItem {
  code: string;
  name: string;
  districts: DistrictItem[];
}

export interface StructuredAddressValue {
  addressType: 'new' | 'old';
  provinceCode: string;
  provinceName: string;
  districtCode: string;
  districtName: string;
  wardCode: string;
  wardName: string;
  streetDetail: string;
  fullAddress: string;
}

let _newCache: NewProvinceItem[] | null = null;
let _oldCache: OldProvinceItem[] | null = null;

export default function VnAddressPicker({
  onChange,
  initialStreet = '',
}: {
  onChange: (val: StructuredAddressValue) => void;
  initialStreet?: string;
}) {
  const [addressType, setAddressType] = useState<'new' | 'old'>('new');
  const [newList, setNewList] = useState<NewProvinceItem[]>(_newCache || []);
  const [oldList, setOldList] = useState<OldProvinceItem[]>(_oldCache || []);
  const [loading, setLoading] = useState(false);

  const [provinceCode, setProvinceCode] = useState('');
  const [districtCode, setDistrictCode] = useState('');
  const [wardCode, setWardCode] = useState('');
  const [streetDetail, setStreetDetail] = useState(initialStreet);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (addressType === 'new' && _newCache) {
        setNewList(_newCache);
        return;
      }
      if (addressType === 'old' && _oldCache) {
        setOldList(_oldCache);
        return;
      }
      setLoading(true);
      try {
        const url = addressType === 'new' ? '/data/vn-address-new.json' : '/data/vn-address-old.json';
        const res = await fetch(url);
        if (!res.ok) return;
        const json = await res.json();
        if (!active || !Array.isArray(json)) return;
        if (addressType === 'new') {
          _newCache = json;
          setNewList(json);
        } else {
          _oldCache = json;
          setOldList(json);
        }
      } catch {
        // Fallback silently; user can still type street detail
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [addressType]);

  const selectedProvince = useMemo(() => {
    if (addressType === 'new') return newList.find((p) => String(p.code) === provinceCode) || null;
    return oldList.find((p) => String(p.code) === provinceCode) || null;
  }, [addressType, newList, oldList, provinceCode]);

  const districts = useMemo(() => {
    if (addressType !== 'old' || !selectedProvince) return [];
    return (selectedProvince as OldProvinceItem).districts || [];
  }, [addressType, selectedProvince]);

  const selectedDistrict = useMemo(
    () => districts.find((d) => String(d.code) === districtCode) || null,
    [districts, districtCode]
  );

  const wards = useMemo(() => {
    if (!selectedProvince) return [];
    if (addressType === 'new') return (selectedProvince as NewProvinceItem).wards || [];
    return selectedDistrict?.wards || [];
  }, [addressType, selectedProvince, selectedDistrict]);

  const selectedWard = useMemo(
    () => wards.find((w) => String(w.code) === wardCode) || null,
    [wards, wardCode]
  );

  useEffect(() => {
    const pName = selectedProvince?.name || '';
    const dName = addressType === 'old' ? selectedDistrict?.name || '' : '';
    const wName = selectedWard?.name || '';
    const fullAddress = [streetDetail.trim(), wName, dName, pName].filter(Boolean).join(', ');
    onChangeRef.current({
      addressType,
      provinceCode,
      provinceName: pName,
      districtCode: addressType === 'old' ? districtCode : '',
      districtName: dName,
      wardCode,
      wardName: wName,
      streetDetail: streetDetail.trim(),
      fullAddress,
    });
  }, [addressType, provinceCode, districtCode, wardCode, streetDetail, selectedProvince, selectedDistrict, selectedWard]);

  const switchMode = (nextMode: 'new' | 'old') => {
    if (nextMode === addressType) return;
    setAddressType(nextMode);
    setProvinceCode('');
    setDistrictCode('');
    setWardCode('');
  };

  return (
    <div className="vn-addr-box">
      <div className="vn-addr-tabs">
        <button
          type="button"
          className={`vn-addr-tab ${addressType === 'new' ? 'active' : ''}`}
          onClick={() => switchMode('new')}
        >
          <i className="fa-solid fa-map-location-dot" /> Địa chỉ mới (34 Tỉnh/TP • 2 cấp)
        </button>
        <button
          type="button"
          className={`vn-addr-tab ${addressType === 'old' ? 'active' : ''}`}
          onClick={() => switchMode('old')}
        >
          <i className="fa-solid fa-landmark" /> Địa chỉ cũ (63 Tỉnh/TP • 3 cấp)
        </button>
      </div>

      <div className="field-grid" style={{ marginTop: 10 }}>
        <div className="field" style={{ marginBottom: 8 }}>
          <label>Tỉnh / Thành phố *</label>
          <select
            className="select"
            required
            disabled={loading}
            value={provinceCode}
            onChange={(e) => {
              setProvinceCode(e.target.value);
              setDistrictCode('');
              setWardCode('');
            }}
          >
            <option value="">{loading ? 'Đang tải danh mục...' : '-- Chọn Tỉnh / Thành phố --'}</option>
            {(addressType === 'new' ? newList : oldList).map((p) => (
              <option key={p.code} value={p.code}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        {addressType === 'old' && (
          <div className="field" style={{ marginBottom: 8 }}>
            <label>Quận / Huyện *</label>
            <select
              className="select"
              required
              disabled={!provinceCode}
              value={districtCode}
              onChange={(e) => {
                setDistrictCode(e.target.value);
                setWardCode('');
              }}
            >
              <option value="">-- Chọn Quận / Huyện --</option>
              {districts.map((d) => (
                <option key={d.code} value={d.code}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="field" style={{ marginBottom: 8 }}>
          <label>Phường / Xã / Đặc khu *</label>
          <select
            className="select"
            required
            disabled={!provinceCode || (addressType === 'old' && !districtCode)}
            value={wardCode}
            onChange={(e) => setWardCode(e.target.value)}
          >
            <option value="">-- Chọn Phường / Xã --</option>
            {wards.map((w) => (
              <option key={w.code} value={w.code}>
                {w.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="field" style={{ marginBottom: 0 }}>
        <label>Số nhà, tên đường / hẻm *</label>
        <input
          className="input"
          required
          placeholder="VD: 38/2 Võ Thị Sáu..."
          value={streetDetail}
          onChange={(e) => setStreetDetail(e.target.value)}
        />
      </div>
    </div>
  );
}
