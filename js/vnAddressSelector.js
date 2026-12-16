/**
 * MINI GT STORE — SHARED SEARCHABLE CASCADING VIETNAM ADDRESS SELECTOR
 * Supports:
 * - 'new': 2-level post-merger (34 Provinces/Cities -> 3,321 Wards/Communes/Special Zones)
 * - 'old': 3-level pre-merger (63 Provinces/Cities -> Districts -> Wards/Communes)
 * - Accent-insensitive Vietnamese NFD search in every combobox
 * - Switching 'new' <-> 'old' resets province/district/ward while preserving street_detail verbatim
 */
(function (global) {
  'use strict';

  const DATA_CACHE = {
    new: null,
    old: null
  };

  function resolveDataUrl(path) {
    if (global.api && typeof global.api.resolveUrl === 'function') {
      return global.api.resolveUrl(path);
    }
    if (global.MINIGT_API_BASE) {
      return String(global.MINIGT_API_BASE).replace(/\/+$/, '') + path;
    }
    return path;
  }

  function normalizeVN(str) {
    return String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[đĐ]/g, 'd')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
  }

  function stripAdminPrefix(normStr) {
    return normStr
      .replace(/^(thanh pho|tp\.?|tinh|quan|q\.?|huyen|thi xa|tx\.?|phuong|p\.?|xa|thi tran|tt\.?|dac khu)\s+/i, '')
      .trim();
  }

  function normalizeAddressType(val) {
    return String(val || '').trim().toLowerCase() === 'old' ? 'old' : 'new';
  }

  function loadDataset(type) {
    const key = normalizeAddressType(type);
    if (DATA_CACHE[key]) return DATA_CACHE[key];
    const url = resolveDataUrl(key === 'old' ? '/data/vn-address-old.json' : '/data/vn-address-new.json');
    DATA_CACHE[key] = fetch(url, { credentials: 'same-origin' })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((arr) => (Array.isArray(arr) ? arr : []))
      .catch((err) => {
        DATA_CACHE[key] = null;
        console.warn(`[VNAddressSelector] Failed loading ${url}:`, err.message);
        return [];
      });
    return DATA_CACHE[key];
  }

  function escapeAttr(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function findBestMatch(list, code, name) {
    if (!Array.isArray(list) || !list.length) return null;
    if (code !== undefined && code !== null && String(code).trim() !== '') {
      const codeStr = String(code).trim();
      const byCode = list.find((item) => String(item.code) === codeStr);
      if (byCode) return byCode;
    }
    if (name && String(name).trim() !== '') {
      const q = normalizeVN(name);
      const qNoPrefix = stripAdminPrefix(q);
      const exact = list.find((item) => normalizeVN(item.name) === q);
      if (exact) return exact;
      const exactNoPrefix = list.find((item) => stripAdminPrefix(normalizeVN(item.name)) === qNoPrefix);
      if (exactNoPrefix) return exactNoPrefix;
      const partial = list.find((item) => {
        const n = normalizeVN(item.name);
        return n.includes(qNoPrefix) || (qNoPrefix && q.includes(stripAdminPrefix(n)));
      });
      if (partial) return partial;
    }
    return null;
  }

  const SVG_CHEVRON = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"></polyline></svg>';
  const SVG_MAP_PIN = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>';

  class VNAddressSelector {
    constructor(options = {}) {
      this.containerEl = typeof options.containerEl === 'string'
        ? document.querySelector(options.containerEl)
        : options.containerEl;
      this.prefix = String(options.prefix || 'vnAddr');
      this.onChange = typeof options.onChange === 'function' ? options.onChange : null;
      this.showTypeToggle = options.showTypeToggle !== false;
      this.streetPlaceholder = options.streetPlaceholder || 'Nhập số nhà, tên đường, khu phố / ấp...';
      this.destroyed = false;

      this.state = {
        address_type: 'new',
        province_code: null,
        province_name: null,
        district_code: null,
        district_name: null,
        ward_code: null,
        ward_name: null,
        street_detail: ''
      };

      this._datasets = { new: [], old: [] };
      this._openLevel = null;
      this._highlightedIdx = -1;
      this._currentFilteredOptions = [];
      this._setValueSeq = 0;

      this._onDocClick = (ev) => {
        if (!this.containerEl || !this._openLevel) return;
        if (!this.containerEl.contains(ev.target)) {
          this._closeDropdown(true);
        }
      };

      if (this.containerEl) {
        this._renderShell();
        document.addEventListener('click', this._onDocClick);
        if (options.initialValue) {
          this.setValue(options.initialValue);
        } else {
          this._ensureDataset('new');
        }
      }
    }

    async _ensureDataset(type) {
      const key = normalizeAddressType(type);
      if (this._datasets[key] && this._datasets[key].length > 0) {
        return this._datasets[key];
      }
      const data = await loadDataset(key);
      if (!this.destroyed) {
        this._datasets[key] = data;
      }
      return data;
    }

    _getProvinces() {
      return this._datasets[this.state.address_type] || [];
    }

    _getSelectedProvince() {
      if (!this.state.province_code) return null;
      return this._getProvinces().find((p) => String(p.code) === String(this.state.province_code)) || null;
    }

    _getDistricts() {
      if (this.state.address_type !== 'old') return [];
      const prov = this._getSelectedProvince();
      return (prov && Array.isArray(prov.districts)) ? prov.districts : [];
    }

    _getSelectedDistrict() {
      if (this.state.address_type !== 'old' || !this.state.district_code) return null;
      return this._getDistricts().find((d) => String(d.code) === String(this.state.district_code)) || null;
    }

    _getWards() {
      if (this.state.address_type === 'old') {
        const dist = this._getSelectedDistrict();
        return (dist && Array.isArray(dist.wards)) ? dist.wards : [];
      }
      const prov = this._getSelectedProvince();
      return (prov && Array.isArray(prov.wards)) ? prov.wards : [];
    }

    _renderShell() {
      const p = escapeAttr(this.prefix);
      const isOld = this.state.address_type === 'old';

      this.containerEl.innerHTML = `
        <div class="vn-addr-selector" id="${p}VnAddrRoot" data-address-type="${this.state.address_type}">
          ${this.showTypeToggle ? `
            <div class="vn-addr-type-header">
              <span class="vn-addr-section-label">Chuẩn địa chỉ hành chính</span>
              <span class="vn-addr-type-pill-tag ${isOld ? 'is-old' : 'is-new'}" id="${p}TypeBadge">
                ${isOld ? 'Địa chỉ CŨ (3 cấp)' : 'Địa chỉ MỚI (2 cấp)'}
              </span>
            </div>
            <div class="vn-addr-type-switch" role="radiogroup" aria-label="Loại địa chỉ hành chính">
              <label class="vn-addr-type-option ${!isOld ? 'active' : ''}" data-addr-type-card="new">
                <input type="radio" name="${p}AddressType" value="new" ${!isOld ? 'checked' : ''}>
                <div class="vn-addr-type-copy">
                  <span class="vn-addr-type-title">Địa chỉ MỚI</span>
                  <span class="vn-addr-type-sub">2 cấp — 34 Tỉnh/TP sau sáp nhập</span>
                </div>
              </label>
              <label class="vn-addr-type-option ${isOld ? 'active' : ''}" data-addr-type-card="old">
                <input type="radio" name="${p}AddressType" value="old" ${isOld ? 'checked' : ''}>
                <div class="vn-addr-type-copy">
                  <span class="vn-addr-type-title">Địa chỉ CŨ</span>
                  <span class="vn-addr-type-sub">3 cấp — 63 Tỉnh/TP trước sáp nhập</span>
                </div>
              </label>
            </div>
          ` : ''}

          <div class="vn-addr-grid ${isOld ? 'cols-3' : 'cols-2'}" id="${p}FieldsGrid">
            <div class="vn-addr-field" data-level="province">
              <label class="vn-addr-label" for="${p}ProvinceInput">Tỉnh / Thành phố <span class="required-star">*</span></label>
              <div class="vn-addr-combobox" data-combobox="province">
                <input type="text" id="${p}ProvinceInput" class="vn-addr-search-input" data-level="province" placeholder="Chọn hoặc gõ tìm Tỉnh/TP..." autocomplete="off" role="combobox" aria-expanded="false" aria-autocomplete="list">
                <button type="button" class="vn-addr-clear-btn" data-clear="province" tabindex="-1" aria-label="Xóa Tỉnh/TP" style="display:none;">&times;</button>
                <span class="vn-addr-caret">${SVG_CHEVRON}</span>
                <div class="vn-addr-dropdown" id="${p}ProvinceDropdown" role="listbox"></div>
              </div>
            </div>

            <div class="vn-addr-field" data-level="district" id="${p}DistrictWrap" style="display:${isOld ? 'flex' : 'none'};">
              <label class="vn-addr-label" for="${p}DistrictInput">Quận / Huyện / Thị xã <span class="required-star">*</span></label>
              <div class="vn-addr-combobox" data-combobox="district">
                <input type="text" id="${p}DistrictInput" class="vn-addr-search-input" data-level="district" placeholder="Chọn hoặc gõ tìm Quận/Huyện..." autocomplete="off" role="combobox" aria-expanded="false" aria-autocomplete="list" ${!this.state.province_code ? 'disabled' : ''}>
                <button type="button" class="vn-addr-clear-btn" data-clear="district" tabindex="-1" aria-label="Xóa Quận/Huyện" style="display:none;">&times;</button>
                <span class="vn-addr-caret">${SVG_CHEVRON}</span>
                <div class="vn-addr-dropdown" id="${p}DistrictDropdown" role="listbox"></div>
              </div>
            </div>

            <div class="vn-addr-field" data-level="ward">
              <label class="vn-addr-label" for="${p}WardInput">Phường / Xã / Đặc khu <span class="required-star">*</span></label>
              <div class="vn-addr-combobox" data-combobox="ward">
                <input type="text" id="${p}WardInput" class="vn-addr-search-input" data-level="ward" placeholder="Chọn hoặc gõ tìm Phường/Xã..." autocomplete="off" role="combobox" aria-expanded="false" aria-autocomplete="list" ${this._isWardDisabled() ? 'disabled' : ''}>
                <button type="button" class="vn-addr-clear-btn" data-clear="ward" tabindex="-1" aria-label="Xóa Phường/Xã" style="display:none;">&times;</button>
                <span class="vn-addr-caret">${SVG_CHEVRON}</span>
                <div class="vn-addr-dropdown" id="${p}WardDropdown" role="listbox"></div>
              </div>
            </div>
          </div>

          <div class="vn-addr-street-field">
            <label class="vn-addr-label" for="${p}StreetDetail">Số nhà, tên đường, tòa nhà, hẻm <span class="required-star">*</span></label>
            <input type="text" id="${p}StreetDetail" class="vn-addr-street-input" placeholder="${escapeAttr(this.streetPlaceholder)}" autocomplete="street-address" value="${escapeAttr(this.state.street_detail)}">
          </div>

          <div class="vn-addr-preview" id="${p}AddressPreview" style="display:none;">
            <div class="vn-addr-preview-head">
              <span class="vn-addr-preview-tag">${SVG_MAP_PIN} Địa chỉ giao hàng SPX Express</span>
              <span class="vn-addr-preview-state" id="${p}AddressPreviewState">Chưa đủ cấp</span>
            </div>
            <span class="vn-addr-preview-text" id="${p}AddressPreviewText"></span>
          </div>
          <div class="vn-addr-error-msg" id="${p}ErrorMsg" style="display:none;"></div>
        </div>
      `;

      this._bindEvents();
    }

    _isWardDisabled() {
      if (!this.state.province_code) return true;
      if (this.state.address_type === 'old' && !this.state.district_code) return true;
      return false;
    }

    _bindEvents() {
      const root = this.containerEl;
      if (!root) return;

      // Address type radio switch
      root.querySelectorAll(`input[name="${this.prefix}AddressType"]`).forEach((radio) => {
        radio.addEventListener('change', (ev) => {
          this.switchAddressType(ev.target.value);
        });
      });

      // Combobox inputs
      ['province', 'district', 'ward'].forEach((level) => {
        const input = this._getInputEl(level);
        const clearBtn = root.querySelector(`[data-clear="${level}"]`);
        if (!input) return;

        input.addEventListener('focus', () => {
          this._openDropdown(level, '');
        });

        input.addEventListener('click', () => {
          if (this._openLevel !== level) {
            this._openDropdown(level, '');
          }
        });

        input.addEventListener('input', () => {
          this._clearError();
          if (this._openLevel !== level) {
            this._openLevel = level;
          }
          this._renderDropdownOptions(level, input.value);
        });

        input.addEventListener('keydown', (ev) => {
          if (ev.key === 'ArrowDown') {
            ev.preventDefault();
            if (this._openLevel !== level) {
              this._openDropdown(level, '');
            } else {
              this._moveHighlight(1);
            }
          } else if (ev.key === 'ArrowUp') {
            ev.preventDefault();
            if (this._openLevel === level) {
              this._moveHighlight(-1);
            }
          } else if (ev.key === 'Enter') {
            if (this._openLevel === level && this._currentFilteredOptions.length > 0) {
              ev.preventDefault();
              const idx = this._highlightedIdx >= 0 ? this._highlightedIdx : 0;
              const picked = this._currentFilteredOptions[idx];
              if (picked) this._selectOption(level, picked);
            }
          } else if (ev.key === 'Escape') {
            if (this._openLevel === level) {
              ev.preventDefault();
              this._closeDropdown(true);
            }
          }
        });

        input.addEventListener('blur', () => {
          setTimeout(() => {
            if (this.destroyed) return;
            const active = document.activeElement;
            const combobox = input.closest('.vn-addr-combobox');
            if (!combobox || !combobox.contains(active)) {
              if (this._openLevel === level) {
                this._closeDropdown(true);
              } else {
                this._syncInputDisplays();
              }
            }
          }, 140);
        });

        if (clearBtn) {
          clearBtn.addEventListener('mousedown', (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            this._clearLevel(level);
            input.focus();
          });
        }
      });

      // Street detail input (100% verbatim preservation)
      const streetEl = this._getStreetEl();
      if (streetEl) {
        streetEl.addEventListener('input', (ev) => {
          this._clearError();
          this.state.street_detail = ev.target.value;
          this._syncPreview();
          this._emitChange();
        });
      }
    }

    _getInputEl(level) {
      if (!this.containerEl) return null;
      return this.containerEl.querySelector(`.vn-addr-search-input[data-level="${level}"]`);
    }

    _getDropdownEl(level) {
      if (!this.containerEl) return null;
      return this.containerEl.querySelector(`.vn-addr-combobox[data-combobox="${level}"] .vn-addr-dropdown`);
    }

    _getStreetEl() {
      if (!this.containerEl) return null;
      return this.containerEl.querySelector('.vn-addr-street-input');
    }

    async switchAddressType(nextType) {
      const normalized = normalizeAddressType(nextType);
      if (normalized === this.state.address_type) return;

      // Preserve street_detail 100% verbatim; explicitly reset all administrative levels
      const preservedStreet = this.state.street_detail;
      this.state.address_type = normalized;
      this.state.province_code = null;
      this.state.province_name = null;
      this.state.district_code = null;
      this.state.district_name = null;
      this.state.ward_code = null;
      this.state.ward_name = null;
      this.state.street_detail = preservedStreet;

      this._closeDropdown(false);
      this._clearError();
      this._syncLayoutForType();
      this._syncInputDisplays();
      this._syncPreview();
      this._emitChange();

      await this._ensureDataset(normalized);
      if (!this.destroyed && this._openLevel === 'province') {
        const provInput = this._getInputEl('province');
        this._renderDropdownOptions('province', provInput ? provInput.value : '');
      }
    }

    _syncLayoutForType() {
      if (!this.containerEl) return;
      const isOld = this.state.address_type === 'old';
      const root = this.containerEl.querySelector('.vn-addr-selector');
      if (root) root.setAttribute('data-address-type', this.state.address_type);

      const grid = this.containerEl.querySelector('.vn-addr-grid');
      if (grid) {
        grid.classList.toggle('cols-3', isOld);
        grid.classList.toggle('cols-2', !isOld);
      }

      const distWrap = this.containerEl.querySelector('.vn-addr-field[data-level="district"]');
      if (distWrap) {
        distWrap.style.display = isOld ? 'flex' : 'none';
      }

      const badge = this.containerEl.querySelector('.vn-addr-type-pill-tag');
      if (badge) {
        badge.className = `vn-addr-type-pill-tag ${isOld ? 'is-old' : 'is-new'}`;
        badge.textContent = isOld ? 'Địa chỉ CŨ (3 cấp)' : 'Địa chỉ MỚI (2 cấp)';
      }

      this.containerEl.querySelectorAll('.vn-addr-type-option').forEach((card) => {
        const val = card.getAttribute('data-addr-type-card');
        card.classList.toggle('active', val === this.state.address_type);
        const r = card.querySelector('input[type="radio"]');
        if (r) r.checked = val === this.state.address_type;
      });
    }

    _syncInputDisplays() {
      if (!this.containerEl) return;
      const provInput = this._getInputEl('province');
      const distInput = this._getInputEl('district');
      const wardInput = this._getInputEl('ward');
      const streetEl = this._getStreetEl();

      if (provInput) {
        provInput.value = this.state.province_name || '';
        const clr = this.containerEl.querySelector('[data-clear="province"]');
        if (clr) clr.style.display = this.state.province_code ? 'flex' : 'none';
      }

      if (distInput) {
        distInput.disabled = !this.state.province_code;
        distInput.value = this.state.district_name || '';
        const clr = this.containerEl.querySelector('[data-clear="district"]');
        if (clr) clr.style.display = this.state.district_code ? 'flex' : 'none';
      }

      if (wardInput) {
        wardInput.disabled = this._isWardDisabled();
        wardInput.value = this.state.ward_name || '';
        const clr = this.containerEl.querySelector('[data-clear="ward"]');
        if (clr) clr.style.display = this.state.ward_code ? 'flex' : 'none';
      }

      if (streetEl && streetEl.value !== this.state.street_detail) {
        streetEl.value = this.state.street_detail;
      }
    }

    async _openDropdown(level, queryText = '') {
      const input = this._getInputEl(level);
      if (!input || input.disabled) return;

      this._closeDropdown(false);
      this._openLevel = level;
      this._highlightedIdx = -1;

      const combobox = input.closest('.vn-addr-combobox');
      if (combobox) combobox.classList.add('is-open');
      input.setAttribute('aria-expanded', 'true');

      // Select input text on focus so user can type to search immediately
      if (queryText === '') {
        input.select();
      }

      await this._ensureDataset(this.state.address_type);
      if (this.destroyed || this._openLevel !== level) return;
      this._renderDropdownOptions(level, queryText);
    }

    _closeDropdown(restoreDisplay = true) {
      if (!this.containerEl) return;
      this.containerEl.querySelectorAll('.vn-addr-combobox.is-open').forEach((cb) => {
        cb.classList.remove('is-open');
        const inp = cb.querySelector('.vn-addr-search-input');
        if (inp) inp.setAttribute('aria-expanded', 'false');
        const dd = cb.querySelector('.vn-addr-dropdown');
        if (dd) dd.style.display = 'none';
      });
      this._openLevel = null;
      this._highlightedIdx = -1;
      this._currentFilteredOptions = [];
      if (restoreDisplay) {
        this._syncInputDisplays();
      }
    }

    _getOptionsForLevel(level) {
      if (level === 'province') return this._getProvinces();
      if (level === 'district') return this._getDistricts();
      if (level === 'ward') return this._getWards();
      return [];
    }

    _getSelectedCodeForLevel(level) {
      if (level === 'province') return this.state.province_code;
      if (level === 'district') return this.state.district_code;
      if (level === 'ward') return this.state.ward_code;
      return null;
    }

    _renderDropdownOptions(level, query) {
      const dd = this._getDropdownEl(level);
      if (!dd) return;

      const allOptions = this._getOptionsForLevel(level);
      const qNorm = normalizeVN(query);
      const filtered = qNorm
        ? allOptions.filter((item) => {
            const nameNorm = normalizeVN(item.name);
            if (nameNorm.includes(qNorm)) return true;
            const tokens = qNorm.split(' ').filter(Boolean);
            return tokens.length > 1 && tokens.every((t) => nameNorm.includes(t));
          })
        : allOptions;

      this._currentFilteredOptions = filtered;
      this._highlightedIdx = filtered.length > 0 ? 0 : -1;

      const selectedCode = this._getSelectedCodeForLevel(level);
      dd.style.display = 'block';

      if (allOptions.length === 0) {
        dd.innerHTML = '<div class="vn-addr-empty">Đang tải danh mục hành chính...</div>';
        return;
      }

      if (filtered.length === 0) {
        dd.innerHTML = '<div class="vn-addr-empty">Không tìm thấy địa danh phù hợp</div>';
        return;
      }

      dd.innerHTML = filtered
        .map((opt, idx) => {
          const isSel = selectedCode !== null && String(opt.code) === String(selectedCode);
          const isHi = idx === this._highlightedIdx;
          return `<div class="vn-addr-option${isSel ? ' selected' : ''}${isHi ? ' highlighted' : ''}" role="option" aria-selected="${isSel ? 'true' : 'false'}" data-opt-idx="${idx}" data-code="${escapeAttr(opt.code)}">${escapeAttr(opt.name)}</div>`;
        })
        .join('');

      dd.querySelectorAll('.vn-addr-option').forEach((optEl) => {
        optEl.addEventListener('mousedown', (ev) => {
          ev.preventDefault();
          const idx = Number(optEl.getAttribute('data-opt-idx'));
          const item = this._currentFilteredOptions[idx];
          if (item) {
            this._selectOption(level, item);
          }
        });
      });
    }

    _moveHighlight(delta) {
      const dd = this._getDropdownEl(this._openLevel);
      const len = this._currentFilteredOptions.length;
      if (!dd || len === 0) return;

      const next = (this._highlightedIdx + delta + len) % len;
      this._highlightedIdx = next;

      const items = dd.querySelectorAll('.vn-addr-option');
      items.forEach((el, idx) => el.classList.toggle('highlighted', idx === next));
      const target = items[next];
      if (target && typeof target.scrollIntoView === 'function') {
        target.scrollIntoView({ block: 'nearest' });
      }
    }

    _selectOption(level, item) {
      if (!item) return;
      if (level === 'province') {
        const changed = String(this.state.province_code || '') !== String(item.code);
        this.state.province_code = String(item.code);
        this.state.province_name = item.name;
        if (changed) {
          this.state.district_code = null;
          this.state.district_name = null;
          this.state.ward_code = null;
          this.state.ward_name = null;
        }
      } else if (level === 'district') {
        const changed = String(this.state.district_code || '') !== String(item.code);
        this.state.district_code = String(item.code);
        this.state.district_name = item.name;
        if (changed) {
          this.state.ward_code = null;
          this.state.ward_name = null;
        }
      } else if (level === 'ward') {
        this.state.ward_code = String(item.code);
        this.state.ward_name = item.name;
      }

      this._clearError();
      this._closeDropdown(true);
      this._syncPreview();
      this._emitChange();
    }

    _clearLevel(level) {
      if (level === 'province') {
        this.state.province_code = null;
        this.state.province_name = null;
        this.state.district_code = null;
        this.state.district_name = null;
        this.state.ward_code = null;
        this.state.ward_name = null;
      } else if (level === 'district') {
        this.state.district_code = null;
        this.state.district_name = null;
        this.state.ward_code = null;
        this.state.ward_name = null;
      } else if (level === 'ward') {
        this.state.ward_code = null;
        this.state.ward_name = null;
      }
      this._syncInputDisplays();
      this._syncPreview();
      this._emitChange();
    }

    _syncPreview() {
      if (!this.containerEl) return;
      const wrap = this.containerEl.querySelector('.vn-addr-preview');
      const txt = this.containerEl.querySelector('.vn-addr-preview-text');
      const stateEl = this.containerEl.querySelector('.vn-addr-preview-state');
      if (!wrap || !txt) return;
      const full = this.buildFullAddress();
      if (full && (this.state.province_name || this.state.ward_name)) {
        const hasStreet = String(this.state.street_detail || '').trim().length > 0;
        const isOld = this.state.address_type === 'old';
        const isComplete = Boolean(
          this.state.province_code &&
          this.state.ward_code &&
          hasStreet &&
          (!isOld || this.state.district_code)
        );
        txt.textContent = full;
        wrap.classList.toggle('is-complete', isComplete);
        wrap.classList.toggle('is-incomplete', !isComplete);
        if (stateEl) {
          stateEl.textContent = isComplete ? 'Hợp lệ • Sẵn sàng SPX' : 'Cần bổ sung chi tiết';
        }
        wrap.style.display = 'flex';
      } else {
        txt.textContent = '';
        wrap.classList.remove('is-complete', 'is-incomplete');
        wrap.style.display = 'none';
      }
    }

    _clearError() {
      if (!this.containerEl) return;
      const errEl = this.containerEl.querySelector('.vn-addr-error-msg');
      if (errEl) {
        errEl.style.display = 'none';
        errEl.textContent = '';
      }
      this.containerEl.querySelectorAll('.is-invalid').forEach((el) => el.classList.remove('is-invalid'));
    }

    _emitChange() {
      if (this.onChange) {
        this.onChange(this.getValue());
      }
    }

    buildFullAddress() {
      const street = String(this.state.street_detail || '').trim();
      const parts = [street, this.state.ward_name];
      if (this.state.address_type === 'old') {
        parts.push(this.state.district_name);
      }
      parts.push(this.state.province_name);
      return parts.filter(Boolean).join(', ');
    }

    getValue() {
      const isOld = this.state.address_type === 'old';
      const street = String(this.state.street_detail || '').trim();
      return {
        address_type: isOld ? 'old' : 'new',
        addressType: isOld ? 'OLD' : 'NEW',
        isOldAddress: isOld,
        province_code: this.state.province_code || null,
        province_name: this.state.province_name || null,
        district_code: isOld ? (this.state.district_code || null) : null,
        district_name: isOld ? (this.state.district_name || null) : null,
        ward_code: this.state.ward_code || null,
        ward_name: this.state.ward_name || null,
        street_detail: street,
        address: this.buildFullAddress()
      };
    }

    async setValue(data = {}) {
      const seq = ++this._setValueSeq;
      if (!data || typeof data !== 'object') return;

      const rawType = data.address_type ?? data.addressType ?? (data.isOldAddress ? 'old' : 'new');
      const addrType = normalizeAddressType(rawType);
      this.state.address_type = addrType;

      // Preserve street_detail verbatim when provided
      const rawStreet = data.street_detail ?? data.streetDetail;
      let streetDetail = rawStreet !== undefined && rawStreet !== null ? String(rawStreet) : '';

      let provCode = data.province_code ?? data.provinceCode ?? null;
      let provName = data.province_name ?? data.provinceName ?? data.city ?? null;
      let distCode = addrType === 'old' ? (data.district_code ?? data.districtCode ?? null) : null;
      let distName = addrType === 'old' ? (data.district_name ?? data.districtName ?? data.district ?? null) : null;
      let wardCode = data.ward_code ?? data.wardCode ?? null;
      let wardName = data.ward_name ?? data.wardName ?? null;

      // Legacy fallback: parse comma-separated address only if structured codes/names are missing
      const legacyAddress = String(data.address || data.Address || '').trim();
      if (!provCode && !provName && !wardCode && !wardName && legacyAddress) {
        const parts = legacyAddress.split(',').map((s) => s.trim()).filter(Boolean);
        if (addrType === 'old' && parts.length >= 4) {
          provName = parts[parts.length - 1];
          distName = parts[parts.length - 2];
          wardName = parts[parts.length - 3];
          if (!streetDetail) streetDetail = parts.slice(0, parts.length - 3).join(', ');
        } else if (addrType === 'new' && parts.length >= 3) {
          provName = parts[parts.length - 1];
          wardName = parts[parts.length - 2];
          if (!streetDetail) streetDetail = parts.slice(0, parts.length - 2).join(', ');
        } else if (!streetDetail) {
          streetDetail = legacyAddress;
        }
      }

      this.state.street_detail = streetDetail;
      this.state.province_code = provCode ? String(provCode) : null;
      this.state.province_name = provName || null;
      this.state.district_code = distCode ? String(distCode) : null;
      this.state.district_name = distName || null;
      this.state.ward_code = wardCode ? String(wardCode) : null;
      this.state.ward_name = wardName || null;

      this._syncLayoutForType();
      this._syncInputDisplays();
      this._syncPreview();

      const provinces = await this._ensureDataset(addrType);
      if (this.destroyed || seq !== this._setValueSeq) return;

      const matchedProv = findBestMatch(provinces, provCode, provName);
      if (matchedProv) {
        this.state.province_code = String(matchedProv.code);
        this.state.province_name = matchedProv.name;

        if (addrType === 'old') {
          const matchedDist = findBestMatch(matchedProv.districts || [], distCode, distName);
          if (matchedDist) {
            this.state.district_code = String(matchedDist.code);
            this.state.district_name = matchedDist.name;
            const matchedWard = findBestMatch(matchedDist.wards || [], wardCode, wardName);
            if (matchedWard) {
              this.state.ward_code = String(matchedWard.code);
              this.state.ward_name = matchedWard.name;
            }
          }
        } else {
          const matchedWard = findBestMatch(matchedProv.wards || [], wardCode, wardName);
          if (matchedWard) {
            this.state.ward_code = String(matchedWard.code);
            this.state.ward_name = matchedWard.name;
          }
        }
      }

      this._syncLayoutForType();
      this._syncInputDisplays();
      this._syncPreview();
    }

    validate() {
      this._clearError();
      const errEl = this.containerEl ? this.containerEl.querySelector('.vn-addr-error-msg') : null;
      const fail = (message, targetEl) => {
        if (targetEl) targetEl.classList.add('is-invalid');
        if (errEl) {
          errEl.textContent = message;
          errEl.style.display = 'block';
        }
        return { valid: false, message, firstInvalidEl: targetEl || null };
      };

      if (!this.state.province_code) {
        return fail('Vui lòng chọn Tỉnh / Thành phố nhận hàng.', this._getInputEl('province'));
      }
      if (this.state.address_type === 'old' && !this.state.district_code) {
        return fail('Vui lòng chọn Quận / Huyện / Thị xã.', this._getInputEl('district'));
      }
      if (!this.state.ward_code) {
        return fail('Vui lòng chọn Phường / Xã / Đặc khu.', this._getInputEl('ward'));
      }
      if (String(this.state.street_detail || '').trim().length < 3) {
        return fail('Vui lòng nhập số nhà, tên đường cụ thể (tối thiểu 3 ký tự).', this._getStreetEl());
      }
      return { valid: true, message: '', firstInvalidEl: null };
    }

    destroy() {
      this.destroyed = true;
      document.removeEventListener('click', this._onDocClick);
    }
  }

  VNAddressSelector.preload = function () {
    return Promise.all([loadDataset('new'), loadDataset('old')]);
  };
  VNAddressSelector.normalizeText = normalizeVN;
  VNAddressSelector.normalizeAddressType = normalizeAddressType;

  global.VNAddressSelector = VNAddressSelector;
})(window);
