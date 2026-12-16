(() => {
  'use strict';

  // ==================== CONSTANTS & CONFIGURATION ====================
  const STORAGE_KEY = 'refine_sugar_attendance_v3';
  const SHEETS_CONFIG_KEY = 'refine_sugar_sheets_cfg_v1';
  // สามารถวาง Google Apps Script Web App URL ไว้ตรงนี้เพื่อให้ทุกเครื่องเชื่อมต่ออัตโนมัติทันที
  const DEFAULT_SHEETS_API_URL = 'https://script.google.com/macros/s/AKfycbwHqFvu4gK0A-ie6pwhYPvRH-m0PTpgaTaEWD1ajBC-pZ1_n97ZF_-uIvjFKnAt0dQV_g/exec';
  const DIVISION_NAME = 'ฝ่ายผลิตน้ำตาลรีไฟน์';

  const DEPARTMENTS = [
    { id: 'Refine-LE', label: 'Refine-LE', badgeClass: 'dept-le' },
    { id: 'Refine-SE', label: 'Refine-SE', badgeClass: 'dept-se' },
    { id: 'Refine-PK', label: 'Refine-PK', badgeClass: 'dept-pk' },
    { id: 'Refine Maint', label: 'Refine Maint', badgeClass: 'dept-maint' },
    { id: 'Re-Pack', label: 'Re-Pack', badgeClass: 'dept-repack' },
  ];

  const TEAMS = ['A', 'B', 'C'];

  // Shift definitions:
  // Tue(2), Wed(3), Thu(4), Fri(5) => 3 Regular Shifts
  // Sat(6), Sun(0), Mon(1) => 2 Long Shifts
  const REGULAR_SHIFTS = [
    { id: 'A', name: 'กะเช้า', time: '07:00 - 16:00 น.', start: '07:00', short: 'เช้า' },
    { id: 'B', name: 'กะบ่าย', time: '15:00 - 24:00 น.', start: '15:00', short: 'บ่าย' },
    { id: 'C', name: 'กะดึก', time: '23:00 - 08:00 น.', start: '23:00', short: 'ดึก' },
  ];

  const LONG_SHIFTS = [
    { id: 'A_LONG', name: 'กะเช้า-ยาว', time: '07:00 - 19:00 น.', start: '07:00', short: 'เช้า-ยาว', isLong: true },
    { id: 'B_LONG', name: 'กะดึก-ยาว', time: '19:00 - 07:00 น.', start: '19:00', short: 'ดึก-ยาว', isLong: true },
  ];

  const ALL_SHIFTS = [...REGULAR_SHIFTS, ...LONG_SHIFTS];

  const STATUS_LIST = [
    { id: '', label: '-- ยังไม่เช็ค --', short: '-', chipClass: '' },
    { id: 'present', label: 'มาปกติ', short: '✓', chipClass: 'st-present' },
    { id: 'late', label: 'สาย', short: 'ส', chipClass: 'st-late' },
    { id: 'absent', label: 'ขาดงาน', short: 'ข', chipClass: 'st-absent' },
    { id: 'sick', label: 'ลาป่วย', short: 'ป', chipClass: 'st-sick' },
    { id: 'personal', label: 'ลากิจ', short: 'ก', chipClass: 'st-personal' },
    { id: 'vacation', label: 'ลาพักร้อน', short: 'พ', chipClass: 'st-vacation' },
    { id: 'off', label: 'หยุดประจำสัปดาห์ (Off)', short: 'ห', chipClass: 'st-off' },
    { id: 'ot', label: 'ควงกะ / มาแทน (OT)', short: 'OT', chipClass: 'st-ot' },
  ];

  const STATUS_MAP = Object.fromEntries(STATUS_LIST.map((s) => [s.id, s]));

  const THAI_DAYS_FULL = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
  const THAI_DAYS_SHORT = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
  const THAI_MONTHS_FULL = [
    'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
    'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม',
  ];

  // Employee roster (Real Refine-LE 21 people across Team A/B/C + mock rosters for other 3 depts)
  function createDefaultEmployees() {
    return [
      // Refine-LE — ทีม A (7 คน)
      { id: 'le-a1', name: 'นายเอรวรรณ อุตโรกุล', position: 'หัวหน้ากะ', dept: 'Refine-LE', team: 'A', active: true },
      { id: 'le-a2', name: 'นายณัฐวุฒิ บุราณรักษ์', position: 'Operator', dept: 'Refine-LE', team: 'A', active: true },
      { id: 'le-a3', name: 'นายสมคิด โคชารี', position: 'พนักงานชั่วคราว', dept: 'Refine-LE', team: 'A', active: true },
      { id: 'le-a4', name: 'นายนพพล กระสิบุตร', position: 'พนักงานชั่วคราว', dept: 'Refine-LE', team: 'A', active: true },
      { id: 'le-a5', name: 'นายชวลิต บรมฤทธ์', position: 'พนักงานชั่วคราว', dept: 'Refine-LE', team: 'A', active: true },
      { id: 'le-a6', name: 'นายอภิสิทธิ์ ภูกองชัย', position: 'พนักงานชั่วคราว', dept: 'Refine-LE', team: 'A', active: true },
      { id: 'le-a7', name: 'นายเดชา เชียงสา', position: 'พนักงานชั่วคราว', dept: 'Refine-LE', team: 'A', active: true },

      // Refine-LE — ทีม B (8 คน)
      { id: 'le-b1', name: 'นายธีระศักดิ์ ธนะสีลังกูล', position: 'หัวหน้ากะ', dept: 'Refine-LE', team: 'B', active: true },
      { id: 'le-b2', name: 'นายต้นตระการ พรมลา', position: 'TeamLeader', dept: 'Refine-LE', team: 'B', active: true },
      { id: 'le-b3', name: 'นายพัฒนพงษ์ เพ็งโสภา', position: 'Operator', dept: 'Refine-LE', team: 'B', active: true },
      { id: 'le-b4', name: 'นายวีระพงษ์ พูลน้อย', position: 'พนักงานชั่วคราว', dept: 'Refine-LE', team: 'B', active: true },
      { id: 'le-b5', name: 'นายศุภมิตร โคชารี', position: 'พนักงานชั่วคราว', dept: 'Refine-LE', team: 'B', active: true },
      { id: 'le-b6', name: 'นายบุญหลาย สาโรจน์', position: 'พนักงานชั่วคราว', dept: 'Refine-LE', team: 'B', active: true },
      { id: 'le-b7', name: 'นายสมชาย แสงลุน', position: 'พนักงานชั่วคราว', dept: 'Refine-LE', team: 'B', active: true },
      { id: 'le-b8', name: 'นางเจษฎางค์ สนิทชัย', position: 'พนักงานชั่วคราว', dept: 'Refine-LE', team: 'B', active: true },

      // Refine-LE — ทีม C (6 คน)
      { id: 'le-c1', name: 'นายวรพจน์ กรมหมื่น', position: 'หัวหน้ากะ', dept: 'Refine-LE', team: 'C', active: true },
      { id: 'le-c2', name: 'นายนิคม อุดมสุวรรณ', position: 'Operator', dept: 'Refine-LE', team: 'C', active: true },
      { id: 'le-c3', name: 'นายณัฐวุฒิ โครตปะโค', position: 'พนักงานชั่วคราว', dept: 'Refine-LE', team: 'C', active: true },
      { id: 'le-c4', name: 'นายวีระวงษ์ อดุลรัมย์', position: 'พนักงานชั่วคราว', dept: 'Refine-LE', team: 'C', active: true },
      { id: 'le-c5', name: 'นายจินทศักดิ์ ผิวแดง', position: 'พนักงานชั่วคราว', dept: 'Refine-LE', team: 'C', active: true },
      { id: 'le-c6', name: 'นายเทอดเกียรติ์ ป้องบุญจันทร์', position: 'พนักงานชั่วคราว', dept: 'Refine-LE', team: 'C', active: true },

      // Refine-SE (สมมติ)
      { id: 'emp-7', name: 'นายอนุชา รักงาน', position: 'หัวหน้ากะ SE', dept: 'Refine-SE', team: 'A', active: true },
      { id: 'emp-8', name: 'นายพงศกร เจริญผล', position: 'พนักงานคุมหม้อเคี่ยว', dept: 'Refine-SE', team: 'A', active: true },
      { id: 'emp-9', name: 'นายกิตติพงษ์ แสงทอง', position: 'หัวหน้ากะ SE', dept: 'Refine-SE', team: 'B', active: true },
      { id: 'emp-10', name: 'นายวรวุฒิ ศรีสุวรรณ', position: 'พนักงานปั่นแยกผลึก', dept: 'Refine-SE', team: 'B', active: true },
      { id: 'emp-11', name: 'นายธนพล มีสุข', position: 'หัวหน้ากะ SE', dept: 'Refine-SE', team: 'C', active: true },
      { id: 'emp-12', name: 'นายอภิชาติ วงศ์สวัสดิ์', position: 'พนักงานคุมเครื่องอบแห้ง', dept: 'Refine-SE', team: 'C', active: true },

      // Refine-PK (สมมติ)
      { id: 'emp-13', name: 'นางสาวสุภาพร พิมพ์งาม', position: 'หัวหน้างานบรรจุ', dept: 'Refine-PK', team: 'A', active: true },
      { id: 'emp-14', name: 'นางสาวกัญญาณี สดใส', position: 'พนักงานบรรจุภัณฑ์', dept: 'Refine-PK', team: 'A', active: true },
      { id: 'emp-15', name: 'นางสาวนงนุช ชูใจ', position: 'หัวหน้างานบรรจุ', dept: 'Refine-PK', team: 'B', active: true },
      { id: 'emp-16', name: 'นายวสันต์ ดีพร้อม', position: 'พนักงานคุมเครื่องแพ็ค', dept: 'Refine-PK', team: 'B', active: true },
      { id: 'emp-17', name: 'นายศักดิ์ชาย เก่งกล้า', position: 'หัวหน้างานบรรจุ', dept: 'Refine-PK', team: 'C', active: true },
      { id: 'emp-18', name: 'นางสาวพรทิพย์ แสนดี', position: 'พนักงานตรวจสอบน้ำหนัก', dept: 'Refine-PK', team: 'C', active: true },

      // Refine Maint (สมมติ)
      { id: 'emp-19', name: 'นายณรงค์ ช่างซ่อม', position: 'หัวหน้าช่างซ่อมบำรุง', dept: 'Refine Maint', team: 'A', active: true },
      { id: 'emp-20', name: 'นายสมหมาย กลการ', position: 'ช่างเครื่องกล', dept: 'Refine Maint', team: 'A', active: true },
      { id: 'emp-21', name: 'นายเอกชัย ไฟฟ้าดี', position: 'ช่างไฟฟ้าควบคุม', dept: 'Refine Maint', team: 'B', active: true },
      { id: 'emp-22', name: 'นายบุญมี เพียรทำ', position: 'ช่างเครื่องมือวัด', dept: 'Refine Maint', team: 'B', active: true },
      { id: 'emp-23', name: 'นายธีระวัฒน์ เหล็กกล้า', position: 'ช่างซ่อมบำรุงกะดึก', dept: 'Refine Maint', team: 'C', active: true },
      { id: 'emp-24', name: 'นายชัชวาลย์ รอบรู้', position: 'ช่างไฟฟ้ากะดึก', dept: 'Refine Maint', team: 'C', active: true },
    ];
  }

  // ==================== STATE ====================
  let db = {
    employees: [],
    records: {},
    meta: {},
    // teamShifts[dateStr][`${dept}|${team}`] = shiftId ('A'|'B'|'C'|'A_LONG'|'B_LONG')
    teamShifts: {},
  };

  const ui = {
    activeTab: 'daily',
    dailyDate: formatDateISO(new Date()),
    dailyDept: 'Refine-LE',
    dailyTeam: 'A',
    dailyShift: '',
    dailyOverviewMode: false,
    dailySearch: '',

    summaryMode: 'daily', // 'daily' | 'weekly' | 'monthly'
    summaryDayDate: formatDateISO(new Date()),
    monthlyMonth: formatMonthISO(new Date()),
    weeklyAnchorDate: formatDateISO(new Date()),
    weekStartMode: 'tue', // 'tue' (อังคาร-จันทร์ รอบกะ) | 'mon' (จันทร์-อาทิตย์)
    monthlyDept: 'ALL',
    monthlyTeam: 'ALL',

    empSearch: '',
    empDept: 'ALL',
    empTeam: 'ALL',
    empShowInactive: false,
  };

  let sheetsCfg = {
    url: '',
    autoSync: true,
    spreadsheetName: '',
    lastSync: '',
  };

  let autoSyncTimer = null;
  let pendingSyncDates = new Set();

  // ==================== GOOGLE SHEETS SYNC ====================
  function loadSheetsConfig() {
    // Check ?sheetUrl=... in URL so shared links auto-configure immediately
    try {
      const params = new URLSearchParams(window.location.search);
      const paramUrl = (params.get('sheetUrl') || '').trim();
      if (paramUrl && paramUrl.startsWith('https://script.google.com/')) {
        sheetsCfg.url = paramUrl;
        sheetsCfg.autoSync = true;
        saveSheetsConfig();
        if (window.history && window.history.replaceState) {
          params.delete('sheetUrl');
          const clean = window.location.pathname + (params.toString() ? '?' + params.toString() : '');
          window.history.replaceState({}, '', clean);
        }
        return;
      }
    } catch (_) {}

    try {
      const raw = localStorage.getItem(SHEETS_CONFIG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        sheetsCfg = {
          url: (parsed.url || DEFAULT_SHEETS_API_URL || '').trim(),
          autoSync: parsed.autoSync !== false,
          spreadsheetName: parsed.spreadsheetName || '',
          lastSync: parsed.lastSync || '',
        };
        return;
      }
    } catch (_) {}

    sheetsCfg.url = DEFAULT_SHEETS_API_URL;
  }

  function saveSheetsConfig() {
    try {
      localStorage.setItem(SHEETS_CONFIG_KEY, JSON.stringify(sheetsCfg));
    } catch (_) {}
  }

  function updateSheetsUI(syncState = 'idle', statusMessage = '') {
    const pill = document.getElementById('sheetStatusPill');
    const pillText = document.getElementById('sheetStatusText');
    const headerPullBtn = document.getElementById('btnHeaderPullSheet');
    const badge = document.getElementById('sheetConfigBadge');
    const urlInput = document.getElementById('sheetUrlInput');
    const autoCheck = document.getElementById('sheetAutoSyncCheck');
    const statusBox = document.getElementById('sheetConfigStatus');

    const connected = Boolean(sheetsCfg.url);

    if (urlInput && document.activeElement !== urlInput) {
      urlInput.value = sheetsCfg.url || '';
    }
    if (autoCheck) {
      autoCheck.checked = sheetsCfg.autoSync !== false;
    }
    if (headerPullBtn) {
      headerPullBtn.classList.toggle('hidden', !connected);
    }

    if (pill && pillText) {
      pill.classList.remove('is-offline', 'is-connected', 'is-syncing');
      if (!connected) {
        pill.classList.add('is-offline');
        pillText.textContent = 'ยังไม่เชื่อม Google Sheet';
      } else if (syncState === 'syncing') {
        pill.classList.add('is-syncing');
        pillText.textContent = 'กำลังซิงค์ Google Sheet...';
      } else {
        pill.classList.add('is-connected');
        const label = sheetsCfg.spreadsheetName ? `Sheet: ${sheetsCfg.spreadsheetName}` : 'เชื่อม Google Sheet แล้ว';
        pillText.textContent = sheetsCfg.lastSync ? `${label} (${sheetsCfg.lastSync})` : label;
      }
    }

    if (badge) {
      badge.classList.toggle('is-connected', connected);
      badge.textContent = connected ? 'เชื่อมต่อแล้ว' : 'ยังไม่เชื่อมต่อ';
    }

    if (statusBox) {
      if (statusMessage) {
        statusBox.textContent = statusMessage;
      } else if (connected) {
        const namePart = sheetsCfg.spreadsheetName ? `ไฟล์ "${sheetsCfg.spreadsheetName}"` : 'Google Sheet';
        const timePart = sheetsCfg.lastSync ? ` • ซิงค์ล่าสุด ${sheetsCfg.lastSync}` : '';
        statusBox.textContent = `เชื่อมต่อกับ ${namePart} เรียบร้อยแล้ว${timePart}`;
      } else {
        statusBox.textContent = 'ยังไม่ได้ตั้งค่าลิงก์ Google Apps Script — กรุณาวาง Web App URL ด้านบนแล้วกด "เชื่อมต่อและทดสอบ"';
      }
    }
  }

  function formatNowHHMM() {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  async function sheetsGet(action) {
    const sep = sheetsCfg.url.includes('?') ? '&' : '?';
    const res = await fetch(`${sheetsCfg.url}${sep}action=${encodeURIComponent(action)}&_t=${Date.now()}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'Google Sheet error');
    return data;
  }

  async function sheetsPost(payload) {
    // Use text/plain to avoid CORS preflight OPTIONS with Google Apps Script Web Apps
    const res = await fetch(sheetsCfg.url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'Google Sheet error');
    return data;
  }

  function buildRowsForDate(dateStr) {
    const dayRecs = db.records[dateStr] || {};
    const rows = [];
    Object.keys(dayRecs).forEach((empId) => {
      const rec = dayRecs[empId];
      if (!rec) return;
      const emp = db.employees.find((e) => e.id === empId);
      if (!emp) return;
      const shiftMeta = getShiftMetaById(rec.shift || '');
      const stMeta = STATUS_MAP[rec.status || ''] || STATUS_MAP[''];
      rows.push({
        date: dateStr,
        empId: emp.id,
        name: emp.name,
        position: emp.position || '',
        dept: emp.dept,
        team: getEmpTeam(emp),
        shiftId: rec.shift || '',
        shiftLabel: rec.shift ? `${shiftMeta.name}${shiftMeta.time && shiftMeta.time !== '-' ? ' (' + shiftMeta.time + ')' : ''}` : '',
        statusId: rec.status || '',
        statusLabel: rec.status ? stMeta.label : 'ยังไม่เช็ค',
        checkIn: rec.checkIn || '',
        note: rec.note || '',
      });
    });
    return rows;
  }

  async function saveDayToGoogleSheets(dateStr, silent = false) {
    if (!sheetsCfg.url) {
      if (!silent) {
        showToast('กรุณาตั้งค่าลิงก์ Google Sheet ในแท็บ "Google Sheet / สำรองข้อมูล" ก่อนครับ', 'error');
        switchTab('backup');
      }
      return false;
    }

    updateSheetsUI('syncing');
    try {
      const rows = buildRowsForDate(dateStr);
      const data = await sheetsPost({
        action: 'save_day',
        date: dateStr,
        rows,
        meta: getDayMeta(dateStr),
        teamShifts: db.teamShifts[dateStr] || {},
      });
      sheetsCfg.lastSync = formatNowHHMM();
      saveSheetsConfig();
      updateSheetsUI('idle');
      if (!silent) {
        showToast(`บันทึกเช็คชื่อพนักงานสำเร็จ (${data.savedCount || rows.length} รายการ)`, 'success');
      }
      return true;
    } catch (err) {
      console.error('Google Sheets save_day error:', err);
      updateSheetsUI('idle', `บันทึกไม่สำเร็จ: ${err.message}`);
      if (!silent) {
        showToast(`บันทึกลง Google Sheet ไม่สำเร็จ: ${err.message}`, 'error');
      }
      return false;
    }
  }

  async function saveEmployeesToGoogleSheets(silent = true) {
    if (!sheetsCfg.url) return false;
    updateSheetsUI('syncing');
    try {
      await sheetsPost({
        action: 'save_employees',
        employees: db.employees,
      });
      sheetsCfg.lastSync = formatNowHHMM();
      saveSheetsConfig();
      updateSheetsUI('idle');
      if (!silent) showToast('อัปเดตรายชื่อพนักงานขึ้น Google Sheet แล้ว', 'success');
      return true;
    } catch (err) {
      console.error('Google Sheets save_employees error:', err);
      updateSheetsUI('idle', `ซิงค์รายชื่อไม่สำเร็จ: ${err.message}`);
      return false;
    }
  }

  async function pushAllToGoogleSheets() {
    if (!sheetsCfg.url) {
      showToast('กรุณาวางลิงก์ Google Apps Script URL ก่อนครับ', 'error');
      return;
    }
    updateSheetsUI('syncing', 'กำลังส่งรายชื่อพนักงานและข้อมูลเช็คชื่อทั้งหมดขึ้น Google Sheet...');
    try {
      const allRows = [];
      Object.keys(db.records).forEach((dateStr) => {
        allRows.push(...buildRowsForDate(dateStr));
      });
      const data = await sheetsPost({
        action: 'save_all',
        employees: db.employees,
        rows: allRows,
        meta: db.meta,
        teamShifts: db.teamShifts,
      });
      sheetsCfg.lastSync = formatNowHHMM();
      saveSheetsConfig();
      updateSheetsUI(
        'idle',
        `ส่งข้อมูลขึ้น Google Sheet สำเร็จ: พนักงาน ${data.employeeCount} คน, รายการเช็คชื่อ ${data.savedCount} รายการ (${sheetsCfg.lastSync})`
      );
      showToast(`ส่งข้อมูลทั้งหมดขึ้น Google Sheet เรียบร้อย (${data.employeeCount} คน, ${data.savedCount} รายการ)`, 'success');
    } catch (err) {
      console.error('Google Sheets save_all error:', err);
      updateSheetsUI('idle', `ส่งข้อมูลไม่สำเร็จ: ${err.message}`);
      showToast(`ส่งข้อมูลไม่สำเร็จ: ${err.message}`, 'error');
    }
  }

  async function pullFromGoogleSheets(silent = false) {
    if (!sheetsCfg.url) {
      if (!silent) showToast('ยังไม่ได้เชื่อมต่อ Google Sheet', 'error');
      return false;
    }
    updateSheetsUI('syncing', 'กำลังดึงข้อมูลล่าสุดจาก Google Sheet...');
    try {
      const data = await sheetsGet('load');
      if (data.spreadsheetName) sheetsCfg.spreadsheetName = data.spreadsheetName;

      // Only overwrite local employees if Google Sheet already has employees; otherwise auto-seed Employees sheet once
      if (Array.isArray(data.employees) && data.employees.length > 0) {
        db.employees = data.employees.map(normalizeEmployee);
      } else if (db.employees.length > 0) {
        saveEmployeesToGoogleSheets(true);
      }
      if (data.records && typeof data.records === 'object') {
        db.records = data.records;
      }
      if (data.meta && typeof data.meta === 'object') {
        db.meta = data.meta;
      }
      if (data.teamShifts && typeof data.teamShifts === 'object') {
        db.teamShifts = data.teamShifts;
      }
      saveDatabase(false);

      sheetsCfg.lastSync = formatNowHHMM();
      saveSheetsConfig();
      updateNavCount();
      renderDaily();
      if (ui.activeTab === 'monthly') renderMonthly();
      if (ui.activeTab === 'employees') renderEmployees();
      updateSheetsUI('idle');
      if (!silent) {
        showToast(`ดึงข้อมูลล่าสุดจาก "${sheetsCfg.spreadsheetName || 'Google Sheet'}" เรียบร้อยแล้ว`, 'success');
      }
      return true;
    } catch (err) {
      console.error('Google Sheets load error:', err);
      updateSheetsUI('idle', `ดึงข้อมูลไม่สำเร็จ: ${err.message}`);
      if (!silent) {
        showToast(`ดึงข้อมูลจาก Google Sheet ไม่สำเร็จ: ${err.message}`, 'error');
      }
      return false;
    }
  }

  function scheduleAutoSyncDay(dateStr) {
    if (!sheetsCfg.url || !sheetsCfg.autoSync) return;
    pendingSyncDates.add(dateStr);
    clearTimeout(autoSyncTimer);
    autoSyncTimer = setTimeout(async () => {
      const dates = Array.from(pendingSyncDates);
      pendingSyncDates.clear();
      for (const d of dates) {
        await saveDayToGoogleSheets(d, true);
      }
    }, 1500);
  }

  // ==================== UTILITIES ====================
  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDateISO(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function formatMonthISO(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  }

  function parseLocalDate(dateStr) {
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function shiftDateByDays(dateStr, delta) {
    const d = parseLocalDate(dateStr);
    d.setDate(d.getDate() + delta);
    return formatDateISO(d);
  }

  function shiftMonthBy(monthStr, delta) {
    const [y, m] = monthStr.split('-').map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    return formatMonthISO(d);
  }

  function formatThaiDate(dateStr) {
    const d = parseLocalDate(dateStr);
    const dow = THAI_DAYS_FULL[d.getDay()];
    const day = d.getDate();
    const month = THAI_MONTHS_FULL[d.getMonth()];
    const buddhistYear = d.getFullYear() + 543;
    return `วัน${dow}ที่ ${day} ${month} ${buddhistYear}`;
  }

  function formatThaiMonth(monthStr) {
    const [y, m] = monthStr.split('-').map(Number);
    return `${THAI_MONTHS_FULL[m - 1]} ${y + 543}`;
  }

  function getDayScheduleInfo(dateStr) {
    const d = parseLocalDate(dateStr);
    const dow = d.getDay();
    const isLong = dow === 0 || dow === 1 || dow === 6;
    return {
      dow,
      thaiDay: THAI_DAYS_FULL[dow],
      thaiDayShort: THAI_DAYS_SHORT[dow],
      mode: isLong ? 'long' : 'regular',
      isLong,
      modeLabel: isLong ? 'โหมดกะยาว (เสาร์-อาทิตย์-จันทร์)' : 'โหมด 3 กะปกติ (อังคาร-ศุกร์)',
      shifts: isLong ? LONG_SHIFTS : REGULAR_SHIFTS,
    };
  }

  function getEmpTeam(emp) {
    return emp.team || emp.defaultShift || 'A';
  }

  function getDefaultShiftForDay(emp, scheduleInfo) {
    const team = getEmpTeam(emp);
    if (!scheduleInfo.isLong) {
      return team; // 'A', 'B', or 'C'
    }
    if (team === 'A') return 'A_LONG';
    if (team === 'B') return 'B_LONG';
    return 'NONE';
  }

  function getShiftMetaById(shiftId) {
    if (shiftId === 'NONE') {
      return { id: 'NONE', name: 'หยุด / ไม่เข้ากะ', time: '-', start: '', short: 'พัก' };
    }
    const found = [...REGULAR_SHIFTS, ...LONG_SHIFTS].find((s) => s.id === shiftId);
    return found || { id: shiftId, name: shiftId, time: '', start: '', short: shiftId };
  }

  function getDeptBadgeClass(deptId) {
    const found = DEPARTMENTS.find((d) => d.id === deptId);
    return found ? found.badgeClass : 'dept-le';
  }

  function generateId() {
    return 'emp-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
  }

  // ==================== STORAGE ====================
  function normalizeEmployee(emp) {
    return {
      id: emp.id || generateId(),
      name: emp.name || '',
      position: emp.position || '',
      dept: emp.dept || 'Refine-LE',
      team: emp.team || emp.defaultShift || 'A',
      active: emp.active !== false,
    };
  }

  function loadDatabase() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.employees)) {
          db.employees = parsed.employees.map(normalizeEmployee);
          db.records = parsed.records || {};
          db.meta = parsed.meta || {};
          db.teamShifts = parsed.teamShifts || {};
          return;
        }
      }
    } catch (err) {
      console.error('Failed to load database:', err);
    }
    db.employees = createDefaultEmployees();
    db.records = {};
    db.meta = {};
    db.teamShifts = {};
    saveDatabase(false);
  }

  function saveDatabase(showTime = true) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
      if (showTime) {
        const now = new Date();
        const hh = String(now.getHours()).padStart(2, '0');
        const mm = String(now.getMinutes()).padStart(2, '0');
        const ss = String(now.getSeconds()).padStart(2, '0');
        const indicator = document.getElementById('saveIndicatorText');
        if (indicator) {
          indicator.textContent = `บันทึกอัตโนมัติ ${hh}:${mm}:${ss}`;
        }
      }
    } catch (err) {
      console.error('Failed to save database:', err);
      showToast('ไม่สามารถบันทึกข้อมูลลงเครื่องได้', 'error');
    }
  }

  function getRecord(dateStr, empId) {
    if (!db.records[dateStr]) return null;
    return db.records[dateStr][empId] || null;
  }

  function setRecord(dateStr, empId, patch) {
    if (!db.records[dateStr]) db.records[dateStr] = {};
    const emp = db.employees.find((e) => e.id === empId);
    const sched = getDayScheduleInfo(dateStr);
    const existing = db.records[dateStr][empId] || {
      shift: emp ? getDefaultShiftForDay(emp, sched) : sched.shifts[0].id,
      status: '',
      checkIn: '',
      note: '',
    };
    const next = { ...existing, ...patch };

    if (!next.status && !next.note && !next.checkIn && emp && next.shift === getDefaultShiftForDay(emp, sched)) {
      delete db.records[dateStr][empId];
      if (Object.keys(db.records[dateStr]).length === 0) {
        delete db.records[dateStr];
      }
    } else {
      db.records[dateStr][empId] = next;
    }
    saveDatabase();
    scheduleAutoSyncDay(dateStr);
  }

  function clearRecord(dateStr, empId) {
    if (db.records[dateStr] && db.records[dateStr][empId]) {
      delete db.records[dateStr][empId];
      if (Object.keys(db.records[dateStr]).length === 0) {
        delete db.records[dateStr];
      }
      saveDatabase();
      scheduleAutoSyncDay(dateStr);
    }
  }

  function getDayMeta(dateStr) {
    return db.meta[dateStr] || { recorder: '', approver: '', generalNote: '' };
  }

  function setDayMeta(dateStr, patch) {
    db.meta[dateStr] = { ...getDayMeta(dateStr), ...patch };
    saveDatabase();
    scheduleAutoSyncDay(dateStr);
  }

  // ==================== TOAST & MODALS ====================
  function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    const el = document.createElement('div');
    el.className = `toast ${type === 'success' ? 'toast-success' : type === 'error' ? 'toast-error' : ''}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s';
      setTimeout(() => el.remove(), 260);
    }, 2800);
  }

  function openModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('hidden');
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  }

  // ==================== TAB NAVIGATION ====================
  function switchTab(tabName) {
    ui.activeTab = tabName;
    document.querySelectorAll('.nav-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
    document.querySelectorAll('.tab-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.id === `tab-${tabName}`);
    });
    if (tabName === 'daily') renderDaily();
    if (tabName === 'monthly') renderMonthly();
    if (tabName === 'employees') renderEmployees();
  }

  function updateNavCount() {
    const activeCount = db.employees.filter((e) => e.active).length;
    const badge = document.getElementById('navEmpCount');
    if (badge) badge.textContent = String(activeCount);
  }

  function getTeamShiftKey(dept, team) {
    return `${dept}|${team}`;
  }

  function getSavedTeamShift(dateStr, dept, team) {
    const key = getTeamShiftKey(dept, team);
    if (db.teamShifts[dateStr] && db.teamShifts[dateStr][key]) {
      return db.teamShifts[dateStr][key];
    }
    // Infer from existing employee attendance records on that date if any
    const dayRecs = db.records[dateStr];
    if (dayRecs) {
      const matchEmp = db.employees.find(
        (e) => e.active && e.dept === dept && getEmpTeam(e) === team && dayRecs[e.id] && dayRecs[e.id].shift && dayRecs[e.id].shift !== 'NONE'
      );
      if (matchEmp) return dayRecs[matchEmp.id].shift;
    }
    return '';
  }

  function setSavedTeamShift(dateStr, dept, team, shiftId) {
    if (!db.teamShifts[dateStr]) db.teamShifts[dateStr] = {};
    db.teamShifts[dateStr][getTeamShiftKey(dept, team)] = shiftId;
    saveDatabase();
    scheduleAutoSyncDay(dateStr);
  }

  // ==================== TAB 1: DAILY RENDERING (3-STEP FLOW) ====================
  function getDailyFilteredEmployees() {
    const q = ui.dailySearch.trim().toLowerCase();

    if (ui.dailyOverviewMode) {
      return db.employees.filter((emp) => {
        if (!emp.active) return false;
        if (q) {
          const hay = `${emp.name} ${emp.position} ${emp.dept} ทีม ${getEmpTeam(emp)}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
    }

    // Require Step 1 (dept) + Step 2 (team) + Step 3 (shift) to load team roster
    if (!ui.dailyDept || !ui.dailyTeam || !ui.dailyShift) {
      return [];
    }

    return db.employees.filter((emp) => {
      if (!emp.active) return false;
      if (emp.dept !== ui.dailyDept) return false;
      if (getEmpTeam(emp) !== ui.dailyTeam) return false;
      if (q) {
        const hay = `${emp.name} ${emp.position} ${emp.dept} ทีม ${getEmpTeam(emp)}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderDaily() {
    const sched = getDayScheduleInfo(ui.dailyDate);

    // Sync saved shift for current (date, dept, team)
    if (!ui.dailyOverviewMode && ui.dailyDept && ui.dailyTeam) {
      ui.dailyShift = getSavedTeamShift(ui.dailyDate, ui.dailyDept, ui.dailyTeam);
    }

    const dateInput = document.getElementById('dailyDate');
    if (dateInput.value !== ui.dailyDate) dateInput.value = ui.dailyDate;

    // Day Mode Banner (Informational schedule hint)
    const banner = document.getElementById('dayModeBanner');
    banner.className = `day-mode-banner ${sched.isLong ? 'mode-long' : 'mode-regular'}`;
    const timesSummary = sched.shifts.map((s) => `${s.name} ${s.time}`).join(' | ');
    banner.innerHTML = `
      <span class="mode-pill">${escapeHtml(sched.modeLabel)}</span>
      <strong>${escapeHtml(formatThaiDate(ui.dailyDate))}</strong>
      <span class="mode-times">แนะนำวันนี้: ${escapeHtml(timesSummary)}</span>
    `;

    // Step 1: Department Pills
    document.getElementById('dailyDeptPills').innerHTML = DEPARTMENTS.map((d) => {
      const active = !ui.dailyOverviewMode && ui.dailyDept === d.id;
      const cnt = db.employees.filter((e) => e.active && e.dept === d.id).length;
      return `<button class="pill ${active ? 'active' : ''}" data-dept="${escapeHtml(d.id)}" type="button">${escapeHtml(d.label)} <span class="pill-sub">(${cnt})</span></button>`;
    }).join('');

    // Step 2: Team Pills (A, B, C)
    const deptScope = db.employees.filter((e) => e.active && e.dept === ui.dailyDept);
    document.getElementById('dailyTeamPills').innerHTML = TEAMS.map((t) => {
      const cnt = deptScope.filter((e) => getEmpTeam(e) === t).length;
      const savedSh = getSavedTeamShift(ui.dailyDate, ui.dailyDept, t);
      const savedBadge = savedSh ? ` • ${getShiftMetaById(savedSh).name}` : '';
      const active = !ui.dailyOverviewMode && ui.dailyTeam === t;
      return `<button class="pill ${active ? 'active' : ''}" data-team="${t}" type="button">ทีม ${t} <span class="pill-sub">(${cnt} คน${escapeHtml(savedBadge)})</span></button>`;
    }).join('');

    // Step 3: Shift Pills (All 5 shifts always selectable: กะ A, กะ B, กะ C, กะ A ยาว, กะ B ยาว)
    document.getElementById('dailyShiftPills').innerHTML = ALL_SHIFTS.map((s) => {
      const isRec = (sched.isLong && s.isLong) || (!sched.isLong && !s.isLong);
      const active = !ui.dailyOverviewMode && ui.dailyShift === s.id;
      return `<button class="pill ${s.isLong ? 'pill-long' : ''} ${isRec && !active ? 'pill-recommended' : ''} ${active ? 'active' : ''}" data-shift="${escapeHtml(s.id)}" type="button">
        <span>${escapeHtml(s.name)}</span>
        <span class="pill-sub">${escapeHtml(s.time)}</span>
      </button>`;
    }).join('');

    // Overview toggle button label
    const overviewBtn = document.getElementById('btnViewAllOverview');
    if (overviewBtn) {
      overviewBtn.textContent = ui.dailyOverviewMode ? '↩ กลับหน้าเช็คชื่อตามทีม (1→2→3)' : '📋 ดูภาพรวมวันนี้ทั้งหมด';
    }

    // Filtered list
    const list = getDailyFilteredEmployees();
    const teamTotalInDept = deptScope.filter((e) => getEmpTeam(e) === ui.dailyTeam).length;

    // Session Banner
    const sessionBanner = document.getElementById('dailySessionBanner');
    if (ui.dailyOverviewMode) {
      sessionBanner.className = 'session-banner is-overview no-print';
      sessionBanner.innerHTML = `
        <div><strong>โหมดดูภาพรวมทั้งฝ่าย</strong> — แสดงพนักงานทั้งหมดทุกแผนกและทุกทีม (${list.length} คน) ประจำ${escapeHtml(formatThaiDate(ui.dailyDate))}</div>
      `;
    } else if (!ui.dailyShift) {
      sessionBanner.className = 'session-banner is-waiting no-print';
      sessionBanner.innerHTML = `
        <div><strong>ขั้นตอนที่ 3:</strong> กรุณาคลิกเลือก <strong>กะที่จะเข้าทำงานวันนี้</strong> ด้านบน (กะเช้า / กะบ่าย / กะดึก / กะเช้า-ยาว / กะดึก-ยาว) เพื่อดึงรายชื่อ <strong>${escapeHtml(ui.dailyDept)} • ทีม ${escapeHtml(ui.dailyTeam)} (${teamTotalInDept} คน)</strong> เข้ามาเช็คสถานะเข้างาน</div>
      `;
    } else {
      const activeShiftMeta = getShiftMetaById(ui.dailyShift);
      sessionBanner.className = 'session-banner no-print';
      sessionBanner.innerHTML = `
        <div>
          <strong>กำลังเช็คชื่อ:</strong>
          แผนก <strong>${escapeHtml(ui.dailyDept)}</strong> &rarr;
          <strong>ทีม ${escapeHtml(ui.dailyTeam)} (${list.length} คน)</strong> &rarr;
          <strong>${escapeHtml(activeShiftMeta.name)} (${escapeHtml(activeShiftMeta.time)})</strong>
        </div>
        <span class="text-sm">เปลี่ยนกะได้ตลอดเวลาโดยคลิกปุ่มกะด้านบน หรือปรับรายบุคคลในตาราง</span>
      `;
    }

    // KPI Stats
    const stats = { total: list.length, present: 0, late: 0, leave: 0, absent: 0, off: 0, ot: 0, unchecked: 0 };
    list.forEach((emp) => {
      const rec = getRecord(ui.dailyDate, emp.id);
      const st = rec ? rec.status : '';
      if (st === 'present') stats.present++;
      else if (st === 'late') stats.late++;
      else if (st === 'ot') stats.ot++;
      else if (st === 'absent') stats.absent++;
      else if (st === 'sick' || st === 'personal' || st === 'vacation') stats.leave++;
      else if (st === 'off') stats.off++;
      else stats.unchecked++;
    });

    const workingCount = stats.present + stats.late + stats.ot;

    document.getElementById('dailyKpiGrid').innerHTML = `
      <div class="kpi-card kpi-total">
        <span class="kpi-label">ยอดพนักงานทั้งหมด</span>
        <span class="kpi-value">${stats.total}</span>
        <span class="kpi-sub">ยังไม่เช็ค ${stats.unchecked} คน</span>
      </div>
      <div class="kpi-card kpi-present">
        <span class="kpi-label">พนักงานเข้าปฏิบัติงาน</span>
        <span class="kpi-value">${workingCount}</span>
        <span class="kpi-sub">ปกติ ${stats.present} | OT ${stats.ot}</span>
      </div>
      <div class="kpi-card kpi-late">
        <span class="kpi-label">พนักงานมาสาย</span>
        <span class="kpi-value">${stats.late}</span>
        <span class="kpi-sub">ระบุเวลาเข้าจริง</span>
      </div>
      <div class="kpi-card kpi-leave">
        <span class="kpi-label">พนักงานลา</span>
        <span class="kpi-value">${stats.leave}</span>
        <span class="kpi-sub">ป่วย / กิจ / พักร้อน</span>
      </div>
      <div class="kpi-card kpi-absent">
        <span class="kpi-label">พนักงานขาดงาน</span>
        <span class="kpi-value">${stats.absent}</span>
        <span class="kpi-sub">ไม่แจ้งล่วงหน้า</span>
      </div>
      <div class="kpi-card kpi-off">
        <span class="kpi-label">พนักงานหยุด (Day off)</span>
        <span class="kpi-value">${stats.off}</span>
        <span class="kpi-sub">Day Off / พักกะ</span>
      </div>
    `;

    // Print Meta
    const deptText = ui.dailyOverviewMode ? 'ทุกแผนก' : ui.dailyDept;
    const teamText = ui.dailyOverviewMode ? 'ทุกทีม' : 'ทีม ' + ui.dailyTeam;
    const shiftText = ui.dailyOverviewMode
      ? 'ทุกกะ'
      : ui.dailyShift
      ? `${getShiftMetaById(ui.dailyShift).name} (${getShiftMetaById(ui.dailyShift).time})`
      : '-';
    document.getElementById('dailyPrintMeta').innerHTML = `
      <div><strong>วันที่:</strong> ${escapeHtml(formatThaiDate(ui.dailyDate))}</div>
      <div><strong>แผนก:</strong> ${escapeHtml(deptText)} | <strong>ทีม:</strong> ${escapeHtml(teamText)}</div>
      <div><strong>กะที่เข้าทำงาน:</strong> ${escapeHtml(shiftText)}</div>
    `;

    // Table Rows
    const tbody = document.getElementById('dailyTableBody');
    const emptyEl = document.getElementById('dailyEmptyState');

    if (list.length === 0) {
      tbody.innerHTML = '';
      emptyEl.classList.remove('hidden');
      emptyEl.innerHTML = !ui.dailyOverviewMode && !ui.dailyShift
        ? `<strong>กรุณาเลือกกะที่เข้าทำงานในขั้นตอนที่ 3 ด้านบน</strong><br/><span class="text-sm">เมื่อเลือกกะ (กะเช้า, กะบ่าย, กะดึก, กะเช้า-ยาว หรือ กะดึก-ยาว) รายชื่อพนักงาน <strong>${escapeHtml(ui.dailyDept)} ทีม ${escapeHtml(ui.dailyTeam)} (${teamTotalInDept} คน)</strong> จะแสดงขึ้นมาให้เช็คสถานะทันที</span>`
        : 'ไม่พบรายชื่อพนักงานตามเงื่อนไขที่เลือก';
    } else {
      emptyEl.classList.add('hidden');
      const shiftOptions = [
        ...ALL_SHIFTS.map((s) => ({ id: s.id, text: `${s.name} (${s.time})` })),
        { id: 'NONE', text: 'หยุด / ไม่เข้ากะ' },
      ];

      tbody.innerHTML = list
        .map((emp, idx) => {
          const rec = getRecord(ui.dailyDate, emp.id);
          const team = getEmpTeam(emp);
          const fallbackShift = ui.dailyOverviewMode
            ? getSavedTeamShift(ui.dailyDate, emp.dept, team) || getDefaultShiftForDay(emp, sched)
            : ui.dailyShift;
          const effectiveShift = rec && rec.shift ? rec.shift : fallbackShift;
          const status = rec ? rec.status : '';
          const checkIn = rec ? rec.checkIn : '';
          const note = rec ? rec.note : '';

          const shiftMeta = getShiftMetaById(effectiveShift);
          const stMeta = STATUS_MAP[status] || STATUS_MAP[''];

          const shiftSelectHtml = `
            <select class="row-select js-shift-select" data-emp-id="${escapeHtml(emp.id)}">
              ${shiftOptions
                .map(
                  (opt) =>
                    `<option value="${escapeHtml(opt.id)}" ${effectiveShift === opt.id ? 'selected' : ''}>${escapeHtml(opt.text)}</option>`
                )
                .join('')}
            </select>
            <span class="print-val">${escapeHtml(shiftMeta.name)}</span>
          `;

          const statusSelectHtml = `
            <div class="status-control-wrap">
              <div class="quick-st-btns">
                <button type="button" class="qst-btn js-quick-st ${status === 'present' ? 'active-present' : ''}" data-emp-id="${escapeHtml(emp.id)}" data-status="present" title="มาปกติ">มา</button>
                <button type="button" class="qst-btn js-quick-st ${status === 'late' ? 'active-late' : ''}" data-emp-id="${escapeHtml(emp.id)}" data-status="late" title="มาสาย">สาย</button>
                <button type="button" class="qst-btn js-quick-st ${status === 'absent' ? 'active-absent' : ''}" data-emp-id="${escapeHtml(emp.id)}" data-status="absent" title="ขาดงาน">ขาด</button>
                <button type="button" class="qst-btn js-quick-st ${status === 'off' ? 'active-off' : ''}" data-emp-id="${escapeHtml(emp.id)}" data-status="off" title="หยุดประจำสัปดาห์">หยุด</button>
              </div>
              <select class="row-select status-select ${stMeta.chipClass} js-status-select" data-emp-id="${escapeHtml(emp.id)}">
                ${STATUS_LIST.map(
                  (s) => `<option value="${escapeHtml(s.id)}" ${status === s.id ? 'selected' : ''}>${escapeHtml(s.label)}</option>`
                ).join('')}
              </select>
              <span class="print-status-text">${escapeHtml(status ? stMeta.label : '')}</span>
            </div>
          `;

          return `
            <tr data-emp-id="${escapeHtml(emp.id)}">
              <td class="col-idx">${idx + 1}</td>
              <td class="col-name">
                <div class="emp-name-main">${escapeHtml(emp.name)}</div>
                <div class="emp-pos-sub">${escapeHtml(emp.position || '-')}</div>
              </td>
              <td class="col-status">${statusSelectHtml}</td>
              <td class="col-time">
                <input type="time" class="row-time js-time-input" data-emp-id="${escapeHtml(emp.id)}" value="${escapeHtml(checkIn)}" />
                <span class="print-val">${escapeHtml(checkIn || '-')}</span>
              </td>
              <td class="col-dept"><span class="dept-badge ${getDeptBadgeClass(emp.dept)}">${escapeHtml(emp.dept)}</span></td>
              <td class="col-team"><span class="shift-tag">ทีม ${escapeHtml(team)}</span></td>
              <td class="col-shift">${shiftSelectHtml}</td>
              <td class="col-note">
                <input type="text" class="row-note js-note-input" data-emp-id="${escapeHtml(emp.id)}" value="${escapeHtml(note)}" placeholder="หมายเหตุ..." />
                <span class="print-val">${escapeHtml(note)}</span>
              </td>
            </tr>
          `;
        })
        .join('');
    }

    const meta = getDayMeta(ui.dailyDate);
    document.getElementById('dailyRecorder').value = meta.recorder || '';
    document.getElementById('dailyApprover').value = meta.approver || '';
    document.getElementById('dailyGeneralNote').value = meta.generalNote || '';
  }

  function applyEmployeeStatus(empId, newStatus) {
    const emp = db.employees.find((e) => e.id === empId);
    if (!emp) return;
    const sched = getDayScheduleInfo(ui.dailyDate);
    const existing = getRecord(ui.dailyDate, empId);
    const activeShift = !ui.dailyOverviewMode && ui.dailyShift ? ui.dailyShift : getDefaultShiftForDay(emp, sched);
    let shift = existing && existing.shift ? existing.shift : activeShift;
    let checkIn = existing ? existing.checkIn : '';

    if (newStatus === 'present' || newStatus === 'ot' || newStatus === 'late') {
      if (shift === 'NONE' || !shift) shift = ui.dailyShift || sched.shifts[0].id;
      if (!checkIn) checkIn = getShiftMetaById(shift).start;
    } else {
      checkIn = '';
    }

    setRecord(ui.dailyDate, empId, { shift, status: newStatus, checkIn });
    renderDaily();
  }

  // ==================== TAB 2: MONTHLY MATRIX RENDERING ====================
  function getDaysInMonth(monthStr) {
    const [y, m] = monthStr.split('-').map(Number);
    const count = new Date(y, m, 0).getDate();
    const days = [];
    for (let d = 1; d <= count; d++) {
      const dateStr = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const sched = getDayScheduleInfo(dateStr);
      days.push({ day: d, dateStr, ...sched });
    }
    return days;
  }

  function getDaysInWeek(anchorDateStr, startMode = 'tue') {
    const anchor = parseLocalDate(anchorDateStr);
    const startDow = startMode === 'mon' ? 1 : 2; // 1=Mon, 2=Tue
    const diff = (anchor.getDay() - startDow + 7) % 7;
    const start = new Date(anchor);
    start.setDate(anchor.getDate() - diff);

    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      const dateStr = formatDateISO(d);
      const sched = getDayScheduleInfo(dateStr);
      days.push({
        day: d.getDate(),
        month: d.getMonth() + 1,
        dateStr,
        ...sched,
      });
    }
    return days;
  }

  function formatShortThaiDate(dateStr) {
    const d = parseLocalDate(dateStr);
    const monthsShort = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
    return `${THAI_DAYS_SHORT[d.getDay()]} ${d.getDate()} ${monthsShort[d.getMonth()]} ${d.getFullYear() + 543}`;
  }

  function getSummaryPeriodInfo() {
    if (ui.summaryMode === 'daily') {
      const d = parseLocalDate(ui.summaryDayDate);
      const sched = getDayScheduleInfo(ui.summaryDayDate);
      const dayObj = { day: d.getDate(), month: d.getMonth() + 1, dateStr: ui.summaryDayDate, ...sched };
      const thaiFull = formatThaiDate(ui.summaryDayDate);
      return {
        isDaily: true,
        isWeekly: false,
        days: [dayObj],
        title: 'สรุปยอดการเข้างานรายวัน แยกตามแผนก',
        printTitle: 'สรุปยอดการเข้างานพนักงานรายวัน',
        periodLabel: `รายวัน (${thaiFull})`,
        shortRange: thaiFull,
        exportBtnText: '⬇ ส่งออก Excel รายวัน',
        fileTag: `รายวัน_${ui.summaryDayDate}`,
      };
    }
    if (ui.summaryMode === 'weekly') {
      const days = getDaysInWeek(ui.weeklyAnchorDate, ui.weekStartMode);
      const first = days[0];
      const last = days[days.length - 1];
      const rangeLabel = `${formatShortThaiDate(first.dateStr)} – ${formatShortThaiDate(last.dateStr)}`;
      return {
        isDaily: false,
        isWeekly: true,
        days,
        title: 'สรุปยอดการเข้างานรายสัปดาห์ แยกตามแผนก',
        printTitle: 'สรุปตารางเช็คชื่อพนักงานเข้างานรายสัปดาห์',
        periodLabel: `รายสัปดาห์ (${rangeLabel})`,
        shortRange: rangeLabel,
        exportBtnText: '⬇ ส่งออก Excel รายสัปดาห์',
        fileTag: `สัปดาห์_${first.dateStr}_ถึง_${last.dateStr}`,
      };
    }
    const days = getDaysInMonth(ui.monthlyMonth);
    const monthLabel = formatThaiMonth(ui.monthlyMonth);
    return {
      isDaily: false,
      isWeekly: false,
      days,
      title: 'สรุปยอดการเข้างานรายเดือน แยกตามแผนก',
      printTitle: 'สรุปตารางเช็คชื่อพนักงานเข้างานประจำเดือน',
      periodLabel: `ประจำเดือน ${monthLabel}`,
      shortRange: monthLabel,
      exportBtnText: '⬇ ส่งออก Excel รายเดือน',
      fileTag: `เดือน_${ui.monthlyMonth}`,
    };
  }

  function getMonthlyFilteredEmployees() {
    return db.employees.filter((emp) => {
      if (!emp.active) return false;
      if (ui.monthlyDept !== 'ALL' && emp.dept !== ui.monthlyDept) return false;
      if (ui.monthlyTeam !== 'ALL' && getEmpTeam(emp) !== ui.monthlyTeam) return false;
      return true;
    });
  }

  function renderMonthly() {
    const period = getSummaryPeriodInfo();
    const { days, isDaily, isWeekly } = period;

    // Sync mode toggle buttons & range controls
    document.querySelectorAll('#summaryModeToggle [data-smode]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.smode === ui.summaryMode);
    });
    document.getElementById('dailySummaryControls').classList.toggle('hidden', !isDaily);
    document.getElementById('weeklyRangeControls').classList.toggle('hidden', !isWeekly);
    document.getElementById('monthlyRangeControls').classList.toggle('hidden', isDaily || isWeekly);

    const daySumInput = document.getElementById('summaryDayDate');
    if (daySumInput.value !== ui.summaryDayDate) daySumInput.value = ui.summaryDayDate;
    document.getElementById('summaryDayBadge').textContent = isDaily ? period.shortRange : '';

    const monthInput = document.getElementById('monthlyMonth');
    if (monthInput.value !== ui.monthlyMonth) monthInput.value = ui.monthlyMonth;
    const weekInput = document.getElementById('weeklyAnchorDate');
    if (weekInput.value !== ui.weeklyAnchorDate) weekInput.value = ui.weeklyAnchorDate;
    const weekStartSel = document.getElementById('weekStartMode');
    if (weekStartSel.value !== ui.weekStartMode) weekStartSel.value = ui.weekStartMode;
    document.getElementById('weekRangeBadge').textContent = isWeekly ? period.shortRange : '';
    document.getElementById('btnExportMonthlyExcel').textContent = period.exportBtnText;
    document.getElementById('monthlyPrintTitle').textContent = period.printTitle;
    document.getElementById('monthlySummaryTitle').textContent = period.title;
    const mainHead = document.getElementById('summaryMainHeading');
    if (mainHead) {
      const modeName = isDaily ? 'รายวัน' : isWeekly ? 'รายสัปดาห์' : 'รายเดือน';
      mainHead.textContent = `สรุปภาพรวมการเข้างาน${modeName} | ${DIVISION_NAME}`;
    }

    document.getElementById('monthlyDeptPills').innerHTML = [
      `<button class="pill ${ui.monthlyDept === 'ALL' ? 'active' : ''}" data-mdept="ALL" type="button">ทุกแผนก</button>`,
      ...DEPARTMENTS.map(
        (d) => `<button class="pill ${ui.monthlyDept === d.id ? 'active' : ''}" data-mdept="${escapeHtml(d.id)}" type="button">${escapeHtml(d.label)}</button>`
      ),
    ].join('');

    document.getElementById('monthlyShiftPills').innerHTML = [
      { id: 'ALL', label: 'ทุกทีม' },
      { id: 'A', label: 'ทีม A' },
      { id: 'B', label: 'ทีม B' },
      { id: 'C', label: 'ทีม C' },
    ]
      .map(
        (s) => `<button class="pill ${ui.monthlyTeam === s.id ? 'active' : ''}" data-mshift="${s.id}" type="button">${s.label}</button>`
      )
      .join('');

    const list = getMonthlyFilteredEmployees();
    const deptFilterText = ui.monthlyDept === 'ALL' ? 'ทุกแผนก' : ui.monthlyDept;
    const teamFilterText = ui.monthlyTeam === 'ALL' ? 'ทุกทีม' : 'ทีม ' + ui.monthlyTeam;

    document.getElementById('monthlyPrintMeta').innerHTML = `
      <div><strong>ช่วงเวลา:</strong> ${escapeHtml(period.periodLabel)}</div>
      <div><strong>แผนก:</strong> ${escapeHtml(deptFilterText)} | <strong>ทีม:</strong> ${escapeHtml(teamFilterText)}</div>
    `;

    // ---- 1. DEPARTMENT SUMMARY (ABOVE MATRIX, FILTERED BY DEPT + TEAM + PERIOD) ----
    document.getElementById('monthlySummarySubtitle').textContent = `${period.periodLabel} • แผนก: ${deptFilterText} • ทีม: ${teamFilterText}`;
    const visibleDepts = ui.monthlyDept === 'ALL' ? DEPARTMENTS : DEPARTMENTS.filter((d) => d.id === ui.monthlyDept);
    const activeEmps = db.employees.filter(
      (e) => e.active && (ui.monthlyTeam === 'ALL' || getEmpTeam(e) === ui.monthlyTeam)
    );

    const deptTotals = visibleDepts.map((dept) => {
      const emps = activeEmps.filter((e) => e.dept === dept.id);
      const t = { dept, empCount: emps.length, present: 0, late: 0, absent: 0, leave: 0, off: 0, ot: 0 };
      emps.forEach((emp) => {
        days.forEach((d) => {
          const rec = getRecord(d.dateStr, emp.id);
          if (!rec || !rec.status) return;
          if (rec.status === 'present') t.present++;
          else if (rec.status === 'late') t.late++;
          else if (rec.status === 'absent') t.absent++;
          else if (rec.status === 'sick' || rec.status === 'personal' || rec.status === 'vacation') t.leave++;
          else if (rec.status === 'off') t.off++;
          else if (rec.status === 'ot') t.ot++;
        });
      });
      return t;
    });

    const grand = deptTotals.reduce(
      (acc, x) => ({
        empCount: acc.empCount + x.empCount,
        present: acc.present + x.present,
        late: acc.late + x.late,
        absent: acc.absent + x.absent,
        leave: acc.leave + x.leave,
        off: acc.off + x.off,
        ot: acc.ot + x.ot,
      }),
      { empCount: 0, present: 0, late: 0, absent: 0, leave: 0, off: 0, ot: 0 }
    );

    function calcRateNum(t) {
      const worked = t.present + t.late + t.ot;
      const denom = worked + t.absent + t.leave;
      if (denom === 0) return null;
      return (worked / denom) * 100;
    }

    function calcRate(t) {
      const r = calcRateNum(t);
      return r === null ? '-' : r.toFixed(1) + '%';
    }

    // ---- RENDER EXECUTIVE DASHBOARD (4 KPI CARDS + DONUT + DEPT BARS) ----
    const unit = isDaily ? 'คน' : 'ครั้ง';
    const grandWorked = grand.present + grand.late + grand.ot;
    const grandDenom = grandWorked + grand.absent + grand.leave;
    const grandRateNum = calcRateNum(grand);
    const grandRateText = grandRateNum === null ? '-' : grandRateNum.toFixed(1) + '%';

    // Semi-circle SVG Gauge (arc length = PI * 42 = 131.947)
    const arcLen = 131.947;
    const clampedRate = grandRateNum === null ? 0 : Math.max(0, Math.min(100, grandRateNum));
    const filledArc = (clampedRate / 100) * arcLen;
    const gaugeColor = grandRateNum === null ? '#cbd5e1' : grandRateNum >= 90 ? '#10b981' : grandRateNum >= 80 ? '#f59e0b' : '#ef4444';

    const lateDeptTags = deptTotals
      .filter((t) => t.late > 0)
      .map((t) => `<span class="dash-tag dash-tag-amber">${escapeHtml(t.dept.label)} (${t.late})</span>`)
      .join('') || '<span class="dash-tag dash-tag-green">ไม่มีพนักงานมาสาย</span>';

    const leaveDeptTags = deptTotals
      .filter((t) => t.leave > 0)
      .map((t) => `<span class="dash-tag dash-tag-purple">${escapeHtml(t.dept.label)} (${t.leave})</span>`)
      .join('') || '<span class="dash-tag dash-tag-slate">ไม่มีลางาน</span>';

    const absentDeptTags = deptTotals
      .filter((t) => t.absent > 0)
      .map((t) => `<span class="dash-tag dash-tag-red">${escapeHtml(t.dept.label)} (${t.absent})</span>`)
      .join('') || '<span class="dash-tag dash-tag-green">ไม่มีขาดงาน</span>';

    document.getElementById('summaryDashKpis').innerHTML = `
      <div class="dash-kpi-card dash-kpi-card-gauge">
        <div class="dash-kpi-main">
          <div class="dash-kpi-big">${escapeHtml(grandRateText)}</div>
          <div class="dash-kpi-sub">อัตราการมาทำงานรวม</div>
          <div class="dash-kpi-tags">
            <span class="dash-tag ${grandRateNum !== null && grandRateNum < 95 ? 'dash-tag-amber' : 'dash-tag-green'}">เป้าหมาย ≥ 95.0%</span>
          </div>
        </div>
        <div class="dash-gauge-wrap" aria-hidden="true">
          <svg viewBox="0 0 110 64" width="106" height="64">
            <path d="M 13 56 A 42 42 0 0 1 97 56" fill="none" stroke="#e2e8f0" stroke-width="11" stroke-linecap="round" />
            <path d="M 13 56 A 42 42 0 0 1 97 56" fill="none" stroke="${gaugeColor}" stroke-width="11" stroke-linecap="round" stroke-dasharray="${filledArc.toFixed(2)} ${arcLen.toFixed(2)}" />
          </svg>
        </div>
      </div>

      <div class="dash-kpi-card">
        <div class="dash-kpi-main">
          <div class="dash-kpi-big">${grandWorked} / ${grandDenom} ${unit}</div>
          <div class="dash-kpi-sub">มาปฏิบัติงานจริง</div>
        </div>
        <div class="dash-kpi-tags">
          <span class="dash-tag dash-tag-blue">มาปกติ ${grand.present} • OT ควงกะ ${grand.ot} • สาย ${grand.late}</span>
        </div>
      </div>

      <div class="dash-kpi-card">
        <div class="dash-kpi-main">
          <div class="dash-kpi-big is-amber">${grand.late} ${unit}</div>
          <div class="dash-kpi-sub">มาสาย</div>
        </div>
        <div class="dash-kpi-tags">${lateDeptTags}</div>
      </div>

      <div class="dash-kpi-card">
        <div class="dash-kpi-main">
          <div class="dash-kpi-big is-purple">${grand.leave} ${unit}</div>
          <div class="dash-kpi-sub">ลาหยุด</div>
        </div>
        <div class="dash-kpi-tags">${leaveDeptTags}</div>
      </div>

      <div class="dash-kpi-card">
        <div class="dash-kpi-main">
          <div class="dash-kpi-big is-red">${grand.absent} ${unit}</div>
          <div class="dash-kpi-sub">ขาดงาน</div>
        </div>
        <div class="dash-kpi-tags">${absentDeptTags}</div>
      </div>
    `;

    // Donut Chart (SVG)
    const donutData = [
      { key: 'present', label: 'มาปกติ', val: grand.present, color: '#10b981' },
      { key: 'ot', label: 'OT', val: grand.ot, color: '#3b82f6' },
      { key: 'late', label: 'มาสาย', val: grand.late, color: '#f97316' },
      { key: 'leave', label: 'ลา', val: grand.leave, color: '#8b5cf6' },
      { key: 'absent', label: 'ขาด', val: grand.absent, color: '#ef4444' },
    ];
    const donutR = 62;
    const donutC = 2 * Math.PI * donutR;
    const nonZeroSegs = donutData.filter((d) => d.val > 0);
    let donutOffset = 0;
    const donutArcs =
      grandDenom === 0
        ? `<circle cx="84" cy="84" r="${donutR}" fill="none" stroke="#e2e8f0" stroke-width="22" />`
        : nonZeroSegs
            .map((seg) => {
              const segLen = (seg.val / grandDenom) * donutC;
              const gap = nonZeroSegs.length > 1 ? 2.5 : 0;
              const drawLen = Math.max(0.5, segLen - gap);
              const el = `<circle cx="84" cy="84" r="${donutR}" fill="none" stroke="${seg.color}" stroke-width="22" stroke-dasharray="${drawLen.toFixed(2)} ${(donutC - drawLen).toFixed(2)}" stroke-dashoffset="${(-donutOffset).toFixed(2)}" transform="rotate(-90 84 84)" />`;
              donutOffset += segLen;
              return el;
            })
            .join('');

    const donutLegendHtml = donutData
      .map((item) => {
        const pct = grandDenom > 0 ? ((item.val / grandDenom) * 100).toFixed(1) : '0';
        const pctDisplay = pct === '0.0' ? '0%' : pct + '%';
        return `
          <div class="donut-legend-row">
            <span class="donut-legend-left">
              <span class="donut-dot" style="background:${item.color};"></span>
              <span>${item.label} ${item.val} ${unit}</span>
            </span>
            <span class="donut-pct" style="color:${item.color};">${pctDisplay}</span>
          </div>
        `;
      })
      .join('');

    document.getElementById('summaryDonutChart').innerHTML = `
      <div class="donut-svg-wrap">
        <svg viewBox="0 0 168 168" width="168" height="168">${donutArcs}</svg>
        <div class="donut-center-text">
          <div class="donut-center-pct">${escapeHtml(grandRateText)}</div>
          <div class="donut-center-lbl">มาทำงานรวม</div>
          <div class="donut-center-sub">${grandWorked}/${grandDenom} ${unit}</div>
        </div>
      </div>
      <div class="donut-legend">${donutLegendHtml}</div>
    `;

    // Horizontal Stacked Department Bars
    document.getElementById('summaryDeptBars').innerHTML = deptTotals
      .map((t) => {
        const denom = t.present + t.late + t.ot + t.leave + t.absent;
        let barHtml = '';
        if (t.empCount === 0) {
          barHtml = `<div class="dept-bar-empty">0 คน (ไม่มีกำลังพล)</div>`;
        } else if (denom === 0) {
          barHtml = `<div class="dept-bar-empty">ยังไม่มีข้อมูลเช็คชื่อ (${t.empCount} คน)</div>`;
        } else {
          const segs = [
            { val: t.present, color: '#10b981', title: `มาปกติ ${t.present}` },
            { val: t.late, color: '#f97316', title: `มาสาย ${t.late}` },
            { val: t.leave, color: '#8b5cf6', title: `ลา ${t.leave}` },
            { val: t.ot, color: '#3b82f6', title: `OT ${t.ot}` },
            { val: t.absent, color: '#ef4444', title: `ขาดงาน ${t.absent}` },
          ].filter((s) => s.val > 0);
          barHtml = `<div class="dept-bar-track">${segs
            .map(
              (s) =>
                `<div class="dept-bar-seg" style="width:${((s.val / denom) * 100).toFixed(2)}%;background:${s.color};" title="${escapeHtml(s.title)}">${s.val}</div>`
            )
            .join('')}</div>`;
        }
        return `
          <div class="dept-bar-row">
            <div class="dept-bar-label" title="${escapeHtml(t.dept.label)} (${t.empCount} คน)">${escapeHtml(t.dept.label)} (${t.empCount} คน)</div>
            ${barHtml}
            <div class="dept-bar-pct">${calcRate(t)}</div>
          </div>
        `;
      })
      .join('');

    const deptTextClassMap = {
      'Refine-LE': 'dept-text-le',
      'Refine-SE': 'dept-text-se',
      'Refine-PK': 'dept-text-pk',
      'Refine Maint': 'dept-text-maint',
      'Re-Pack': 'dept-text-repack',
    };

    const totalLabel =
      ui.monthlyDept === 'ALL'
        ? `รวมทั้งฝ่ายผลิตน้ำตาลรีไฟน์${ui.monthlyTeam !== 'ALL' ? ' (ทีม ' + ui.monthlyTeam + ')' : ''}`
        : `รวมแผนก ${ui.monthlyDept}${ui.monthlyTeam !== 'ALL' ? ' (ทีม ' + ui.monthlyTeam + ')' : ''}`;

    const summaryRows = deptTotals.map(
      (t) => `
        <tr>
          <td><span class="${deptTextClassMap[t.dept.id] || 'dept-text-le'}">${escapeHtml(t.dept.label)}</span></td>
          <td class="text-center"><strong>${t.empCount}</strong></td>
          <td class="text-center">${t.present}</td>
          <td class="text-center">${t.late}</td>
          <td class="text-center">${t.absent}</td>
          <td class="text-center">${t.leave}</td>
          <td class="text-center">${t.off}</td>
          <td class="text-center">${t.ot}</td>
          <td class="text-center"><strong>${calcRate(t)}</strong></td>
        </tr>`
    );

    if (visibleDepts.length > 1) {
      summaryRows.push(`
      <tr style="background:#f1f5f9;font-weight:700;">
        <td>${escapeHtml(totalLabel)}</td>
        <td class="text-center">${grand.empCount}</td>
        <td class="text-center">${grand.present}</td>
        <td class="text-center">${grand.late}</td>
        <td class="text-center">${grand.absent}</td>
        <td class="text-center">${grand.leave}</td>
        <td class="text-center">${grand.off}</td>
        <td class="text-center">${grand.ot}</td>
        <td class="text-center">${calcRate(grand)}</td>
      </tr>`);
    }

    document.getElementById('monthlyDeptSummaryBody').innerHTML = summaryRows.join('');

    // ---- 2. EMPLOYEE MATRIX / DAILY DETAIL TABLE (BELOW SUMMARY) ----
    const thead = document.getElementById('monthlyTableHead');
    const tbody = document.getElementById('monthlyTableBody');

    if (isDaily) {
      const targetDate = days[0].dateStr;
      thead.innerHTML = `
        <tr>
          <th class="sticky-col-1">ชื่อ-สกุล</th>
          <th class="sticky-col-2">แผนก / ทีม</th>
          <th>สถานะ (คลิกแก้ไข)</th>
          <th class="text-center">เวลาเข้าจริง</th>
          <th>กะที่เข้างาน</th>
          <th>หมายเหตุ</th>
        </tr>
      `;
      if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" class="empty-state">ไม่พบรายชื่อพนักงานตามเงื่อนไขที่เลือก</td></tr>`;
      } else {
        tbody.innerHTML = list
          .map((emp) => {
            const rec = getRecord(targetDate, emp.id);
            const st = rec ? rec.status : '';
            const stMeta = STATUS_MAP[st];
            const shiftMeta = rec && rec.shift ? getShiftMetaById(rec.shift) : null;
            const statusHtml =
              st && stMeta
                ? `<span class="m-chip ${stMeta.chipClass}" style="padding:2px 8px;height:auto;">${escapeHtml(stMeta.short)} ${escapeHtml(stMeta.label)}</span>`
                : `<span class="m-empty">ยังไม่เช็ค (คลิกบันทึก)</span>`;
            return `
              <tr>
                <td class="sticky-col-1"><strong>${escapeHtml(emp.name)}</strong><div class="emp-pos-sub">${escapeHtml(emp.position || '')}</div></td>
                <td class="sticky-col-2">
                  <span class="dept-badge ${getDeptBadgeClass(emp.dept)}">${escapeHtml(emp.dept)}</span>
                  <span class="shift-tag">${escapeHtml(getEmpTeam(emp))}</span>
                </td>
                <td class="matrix-cell js-matrix-cell" data-emp-id="${escapeHtml(emp.id)}" data-date="${escapeHtml(targetDate)}" style="text-align:left;padding-left:10px !important;">${statusHtml}</td>
                <td class="text-center">${escapeHtml(rec && rec.checkIn ? rec.checkIn : '-')}</td>
                <td>${shiftMeta ? `${escapeHtml(shiftMeta.name)}${shiftMeta.time && shiftMeta.time !== '-' ? ' (' + escapeHtml(shiftMeta.time) + ')' : ''}` : '-'}</td>
                <td>${escapeHtml(rec && rec.note ? rec.note : '-')}</td>
              </tr>
            `;
          })
          .join('');
      }
      return;
    }

    thead.innerHTML = `
      <tr>
        <th class="sticky-col-1">ชื่อ-สกุล</th>
        <th class="sticky-col-2">แผนก / ทีม</th>
        ${days
          .map(
            (d) => `
          <th class="matrix-day-th ${d.isLong ? 'is-long-day' : ''}" title="${escapeHtml(formatThaiDate(d.dateStr))} — ${escapeHtml(d.modeLabel)}">
            <div class="matrix-day-num">${isWeekly ? `${d.day}/${d.month}` : d.day}</div>
            <div class="matrix-day-dow">${d.thaiDayShort}</div>
          </th>`
          )
          .join('')}
        <th class="matrix-sum-th" title="มาปกติ">มา</th>
        <th class="matrix-sum-th" title="สาย">สาย</th>
        <th class="matrix-sum-th" title="ขาดงาน">ขาด</th>
        <th class="matrix-sum-th" title="ลาป่วย/ลากิจ/พักร้อน">ลา</th>
        <th class="matrix-sum-th" title="หยุดประจำสัปดาห์">หยุด</th>
        <th class="matrix-sum-th" title="ควงกะ / มาแทน">OT</th>
      </tr>
    `;

    if (list.length === 0) {
      tbody.innerHTML = `<tr><td colspan="${days.length + 8}" class="empty-state">ไม่พบรายชื่อพนักงานตามเงื่อนไขที่เลือก</td></tr>`;
    } else {
      tbody.innerHTML = list
        .map((emp) => {
          const sum = { present: 0, late: 0, absent: 0, leave: 0, off: 0, ot: 0 };
          const cells = days
            .map((d) => {
              const rec = getRecord(d.dateStr, emp.id);
              const st = rec ? rec.status : '';
              if (st === 'present') sum.present++;
              else if (st === 'late') sum.late++;
              else if (st === 'absent') sum.absent++;
              else if (st === 'sick' || st === 'personal' || st === 'vacation') sum.leave++;
              else if (st === 'off') sum.off++;
              else if (st === 'ot') sum.ot++;

              const stMeta = STATUS_MAP[st];
              const shiftName = rec ? getShiftMetaById(rec.shift).name : '';
              const tooltip = rec && st
                ? `${emp.name} | ${formatThaiDate(d.dateStr)} | ${shiftName} | ${stMeta.label}${rec.checkIn ? ' (' + rec.checkIn + ')' : ''}${rec.note ? ' - ' + rec.note : ''}`
                : `${emp.name} | ${formatThaiDate(d.dateStr)} (คลิกเพื่อบันทึก)`;

              const chipHtml =
                st && stMeta
                  ? `<span class="m-chip ${stMeta.chipClass}">${escapeHtml(stMeta.short)}</span>`
                  : `<span class="m-empty">·</span>`;

              return `<td class="matrix-cell js-matrix-cell ${d.isLong ? 'is-long-day' : ''}" data-emp-id="${escapeHtml(emp.id)}" data-date="${escapeHtml(d.dateStr)}" title="${escapeHtml(tooltip)}">${chipHtml}</td>`;
            })
            .join('');

          return `
            <tr>
              <td class="sticky-col-1"><strong>${escapeHtml(emp.name)}</strong></td>
              <td class="sticky-col-2">
                <span class="dept-badge ${getDeptBadgeClass(emp.dept)}">${escapeHtml(emp.dept)}</span>
                <span class="shift-tag">${escapeHtml(getEmpTeam(emp))}</span>
              </td>
              ${cells}
              <td class="matrix-sum-td">${sum.present}</td>
              <td class="matrix-sum-td">${sum.late}</td>
              <td class="matrix-sum-td">${sum.absent}</td>
              <td class="matrix-sum-td">${sum.leave}</td>
              <td class="matrix-sum-td">${sum.off}</td>
              <td class="matrix-sum-td">${sum.ot}</td>
            </tr>
          `;
        })
        .join('');
    }
  }

  function openCellEditModal(empId, dateStr) {
    const emp = db.employees.find((e) => e.id === empId);
    if (!emp) return;
    const sched = getDayScheduleInfo(dateStr);
    const rec = getRecord(dateStr, empId);
    const effectiveShift = rec ? rec.shift : getDefaultShiftForDay(emp, sched);

    document.getElementById('cellEmpId').value = empId;
    document.getElementById('cellDate').value = dateStr;
    document.getElementById('cellEditInfo').innerHTML = `
      <div><strong>${escapeHtml(emp.name)}</strong> (${escapeHtml(emp.dept)} • ทีม ${escapeHtml(getEmpTeam(emp))})</div>
      <div class="text-sm muted-text">${escapeHtml(formatThaiDate(dateStr))} • ${escapeHtml(sched.modeLabel)}</div>
    `;

    const shiftSel = document.getElementById('cellShift');
    shiftSel.innerHTML = [
      ...ALL_SHIFTS.map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)} (${escapeHtml(s.time)})</option>`),
      `<option value="NONE">หยุด / ไม่เข้ากะ</option>`,
    ].join('');
    shiftSel.value = effectiveShift;

    const statusSel = document.getElementById('cellStatus');
    statusSel.innerHTML = STATUS_LIST.map(
      (s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.label)}</option>`
    ).join('');
    const defaultCellStatus = effectiveShift === 'NONE' ? 'off' : 'present';
    statusSel.value = rec ? rec.status : defaultCellStatus;

    const checkInInput = document.getElementById('cellCheckIn');
    checkInInput.value = rec ? rec.checkIn : (defaultCellStatus === 'present' ? getShiftMetaById(effectiveShift).start || '' : '');
    document.getElementById('cellNote').value = rec ? rec.note : '';

    openModal('cellEditModal');
  }

  // ==================== TAB 3: EMPLOYEES RENDERING ====================
  function renderEmployees() {
    updateNavCount();
    const q = ui.empSearch.trim().toLowerCase();
    const list = db.employees.filter((emp) => {
      if (!ui.empShowInactive && !emp.active) return false;
      if (ui.empDept !== 'ALL' && emp.dept !== ui.empDept) return false;
      if (ui.empTeam !== 'ALL' && getEmpTeam(emp) !== ui.empTeam) return false;
      if (q) {
        const hay = `${emp.name} ${emp.position} ${emp.dept}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const tbody = document.getElementById('empTableBody');
    if (list.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="empty-state">ไม่พบรายชื่อพนักงาน</td></tr>`;
      return;
    }

    tbody.innerHTML = list
      .map(
        (emp, idx) => `
        <tr>
          <td class="col-idx">${idx + 1}</td>
          <td><strong>${escapeHtml(emp.name)}</strong></td>
          <td>${escapeHtml(emp.position || '-')}</td>
          <td><span class="dept-badge ${getDeptBadgeClass(emp.dept)}">${escapeHtml(emp.dept)}</span></td>
          <td class="text-center"><span class="shift-tag">ทีม ${escapeHtml(getEmpTeam(emp))}</span></td>
          <td class="text-center">
            ${
              emp.active
                ? '<span class="status-pill-active">ปฏิบัติงาน</span>'
                : '<span class="status-pill-inactive">พักใช้งาน</span>'
            }
          </td>
          <td class="text-right">
            <div class="action-btns">
              <button class="btn btn-outline btn-xs js-emp-edit" data-emp-id="${escapeHtml(emp.id)}" type="button">แก้ไข</button>
              <button class="btn btn-outline btn-xs js-emp-toggle" data-emp-id="${escapeHtml(emp.id)}" type="button">${emp.active ? 'พักใช้' : 'เปิดใช้'}</button>
              <button class="btn btn-outline btn-xs text-danger js-emp-delete" data-emp-id="${escapeHtml(emp.id)}" type="button">ลบ</button>
            </div>
          </td>
        </tr>
      `
      )
      .join('');
  }

  function openEmployeeModal(emp = null) {
    document.getElementById('empModalTitle').textContent = emp ? 'แก้ไขข้อมูลพนักงาน' : 'เพิ่มพนักงานใหม่';
    document.getElementById('empId').value = emp ? emp.id : '';
    document.getElementById('empName').value = emp ? emp.name : '';
    document.getElementById('empPosition').value = emp ? emp.position : '';
    document.getElementById('empDept').value = emp ? emp.dept : 'Refine-LE';
    document.getElementById('empDefaultShift').value = emp ? getEmpTeam(emp) : 'A';
    document.getElementById('empActive').checked = emp ? emp.active : true;
    openModal('employeeModal');
    setTimeout(() => document.getElementById('empName').focus(), 60);
  }

  // ==================== EXCEL EXPORT ====================
  function downloadBlob(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 100);
  }

  function exportDailyExcel() {
    const sched = getDayScheduleInfo(ui.dailyDate);
    const list = getDailyFilteredEmployees();
    if (list.length === 0) {
      showToast('กรุณาเลือกแผนก ทีม และกะที่เข้าทำงานก่อนส่งออก Excel', 'error');
      return;
    }
    const meta = getDayMeta(ui.dailyDate);
    const deptText = ui.dailyOverviewMode ? 'ทุกแผนก' : ui.dailyDept;
    const teamText = ui.dailyOverviewMode ? 'ทุกทีม' : 'ทีม ' + ui.dailyTeam;
    const shiftText = ui.dailyOverviewMode
      ? 'ทุกกะ'
      : ui.dailyShift
      ? getShiftMetaById(ui.dailyShift).name
      : '-';

    const rowsHtml = list
      .map((emp, idx) => {
        const rec = getRecord(ui.dailyDate, emp.id);
        const effShift = rec && rec.shift
          ? rec.shift
          : !ui.dailyOverviewMode && ui.dailyShift
          ? ui.dailyShift
          : getSavedTeamShift(ui.dailyDate, emp.dept, getEmpTeam(emp)) || getDefaultShiftForDay(emp, sched);
        const shiftMeta = getShiftMetaById(effShift);
        const stMeta = STATUS_MAP[rec ? rec.status : ''] || STATUS_MAP[''];
        return `
          <tr>
            <td style="text-align:center;">${idx + 1}</td>
            <td>${escapeHtml(emp.name)}</td>
            <td>${escapeHtml(emp.position || '')}</td>
            <td>${escapeHtml(rec && rec.status ? stMeta.label : 'ยังไม่เช็ค')}</td>
            <td style="text-align:center;">${escapeHtml(rec ? rec.checkIn : '')}</td>
            <td>${escapeHtml(emp.dept)}</td>
            <td style="text-align:center;">ทีม ${escapeHtml(getEmpTeam(emp))}</td>
            <td>${escapeHtml(shiftMeta.name)} ${shiftMeta.time !== '-' ? '(' + escapeHtml(shiftMeta.time) + ')' : ''}</td>
            <td>${escapeHtml(rec ? rec.note : '')}</td>
          </tr>
        `;
      })
      .join('');

    const html = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta charset="UTF-8" />
        <style>
          body { font-family: 'Sarabun', Tahoma, sans-serif; }
          table { border-collapse: collapse; width: 100%; }
          th, td { border: 1px solid #94a3b8; padding: 6px 8px; font-size: 11pt; }
          th { background-color: #1e3a8a; color: #ffffff; font-weight: bold; }
          .title { font-size: 14pt; font-weight: bold; border: none; }
          .sub { font-size: 11pt; border: none; }
        </style>
      </head>
      <body>
        <table>
          <tr><td colspan="9" class="title">แบบฟอร์มเช็คชื่อพนักงานเข้างาน — ${DIVISION_NAME}</td></tr>
          <tr><td colspan="9" class="sub">วันที่: ${escapeHtml(formatThaiDate(ui.dailyDate))} | ${escapeHtml(sched.modeLabel)} | แผนก: ${escapeHtml(deptText)} | ทีม: ${escapeHtml(teamText)} | กะ: ${escapeHtml(shiftText)}</td></tr>
          <tr><td colspan="9" style="border:none;"></td></tr>
          <thead>
            <tr>
              <th>ลำดับ</th>
              <th>ชื่อ-สกุล</th>
              <th>ตำแหน่ง</th>
              <th>สถานะการเข้างาน</th>
              <th>เวลาเข้าจริง</th>
              <th>แผนก</th>
              <th>ทีม</th>
              <th>กะที่เข้างาน</th>
              <th>หมายเหตุ</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
        <br />
        <table>
          <tr><td style="border:none;"><strong>ผู้บันทึก:</strong> ${escapeHtml(meta.recorder || '-')}</td><td style="border:none;"><strong>ผู้ตรวจสอบ:</strong> ${escapeHtml(meta.approver || '-')}</td></tr>
          <tr><td colspan="2" style="border:none;"><strong>บันทึกประจำวัน:</strong> ${escapeHtml(meta.generalNote || '-')}</td></tr>
        </table>
      </body>
      </html>
    `;

    downloadBlob('\uFEFF' + html, `เช็คชื่อรายวัน_${DIVISION_NAME}_${ui.dailyDate}.xls`, 'application/vnd.ms-excel;charset=utf-8');
    showToast('ส่งออกไฟล์ Excel รายวันเรียบร้อยแล้ว', 'success');
  }

  function exportMonthlyExcel() {
    const period = getSummaryPeriodInfo();
    const { days, isDaily, isWeekly } = period;
    const list = getMonthlyFilteredEmployees();
    const deptText = ui.monthlyDept === 'ALL' ? 'ทุกแผนก' : ui.monthlyDept;
    const teamText = ui.monthlyTeam === 'ALL' ? 'ทุกทีม' : 'ทีม ' + ui.monthlyTeam;

    if (isDaily) {
      const targetDate = days[0].dateStr;
      const rowsHtml = list
        .map((emp, idx) => {
          const rec = getRecord(targetDate, emp.id);
          const stMeta = STATUS_MAP[rec ? rec.status : ''] || STATUS_MAP[''];
          const shiftMeta = rec && rec.shift ? getShiftMetaById(rec.shift) : null;
          return `
            <tr>
              <td style="text-align:center;">${idx + 1}</td>
              <td>${escapeHtml(emp.name)}</td>
              <td>${escapeHtml(emp.position || '')}</td>
              <td>${escapeHtml(rec && rec.status ? stMeta.label : 'ยังไม่เช็ค')}</td>
              <td style="text-align:center;">${escapeHtml(rec ? rec.checkIn : '')}</td>
              <td>${escapeHtml(emp.dept)}</td>
              <td style="text-align:center;">ทีม ${escapeHtml(getEmpTeam(emp))}</td>
              <td>${shiftMeta ? `${escapeHtml(shiftMeta.name)}${shiftMeta.time && shiftMeta.time !== '-' ? ' (' + escapeHtml(shiftMeta.time) + ')' : ''}` : '-'}</td>
              <td>${escapeHtml(rec ? rec.note : '')}</td>
            </tr>
          `;
        })
        .join('');
      const dailyHtml = `
        <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
        <head><meta charset="UTF-8" /><style>body{font-family:'Sarabun',Tahoma,sans-serif;}table{border-collapse:collapse;}th,td{border:1px solid #94a3b8;padding:5px 7px;font-size:10.5pt;}th{background:#1e3a8a;color:#fff;}</style></head>
        <body>
          <table>
            <tr><td colspan="9" style="font-size:14pt;font-weight:bold;border:none;">${escapeHtml(period.printTitle)} ${escapeHtml(period.periodLabel)} — ${DIVISION_NAME}</td></tr>
            <tr><td colspan="9" style="border:none;">แผนก: ${escapeHtml(deptText)} | ทีม: ${escapeHtml(teamText)}</td></tr>
            <tr><td colspan="9" style="border:none;"></td></tr>
            <thead><tr><th>ลำดับ</th><th>ชื่อ-สกุล</th><th>ตำแหน่ง</th><th>สถานะการเข้างาน</th><th>เวลาเข้าจริง</th><th>แผนก</th><th>ทีม</th><th>กะที่เข้างาน</th><th>หมายเหตุ</th></tr></thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </body></html>
      `;
      downloadBlob('\uFEFF' + dailyHtml, `สรุป_${DIVISION_NAME}_${period.fileTag}.xls`, 'application/vnd.ms-excel;charset=utf-8');
      showToast('ส่งออกไฟล์ Excel (รายวัน) เรียบร้อยแล้ว', 'success');
      return;
    }

    const headerDays = days
      .map(
        (d) => `<th style="background:${d.isLong ? '#d97706' : '#1e3a8a'};color:#fff;">${isWeekly ? `${d.day}/${d.month}` : d.day}<br/>${d.thaiDayShort}</th>`
      )
      .join('');

    const bodyRows = list
      .map((emp) => {
        const sum = { present: 0, late: 0, absent: 0, leave: 0, off: 0, ot: 0 };
        const tds = days
          .map((d) => {
            const rec = getRecord(d.dateStr, emp.id);
            const st = rec ? rec.status : '';
            if (st === 'present') sum.present++;
            else if (st === 'late') sum.late++;
            else if (st === 'absent') sum.absent++;
            else if (st === 'sick' || st === 'personal' || st === 'vacation') sum.leave++;
            else if (st === 'off') sum.off++;
            else if (st === 'ot') sum.ot++;
            const short = st && STATUS_MAP[st] ? STATUS_MAP[st].short : '';
            return `<td style="text-align:center;${d.isLong ? 'background:#fffbeb;' : ''}">${escapeHtml(short)}</td>`;
          })
          .join('');
        return `
          <tr>
            <td>${escapeHtml(emp.name)}</td>
            <td>${escapeHtml(emp.dept)}</td>
            <td style="text-align:center;">ทีม ${escapeHtml(getEmpTeam(emp))}</td>
            ${tds}
            <td style="text-align:center;font-weight:bold;">${sum.present}</td>
            <td style="text-align:center;font-weight:bold;">${sum.late}</td>
            <td style="text-align:center;font-weight:bold;">${sum.absent}</td>
            <td style="text-align:center;font-weight:bold;">${sum.leave}</td>
            <td style="text-align:center;font-weight:bold;">${sum.off}</td>
            <td style="text-align:center;font-weight:bold;">${sum.ot}</td>
          </tr>
        `;
      })
      .join('');

    const html = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta charset="UTF-8" />
        <style>
          body { font-family: 'Sarabun', Tahoma, sans-serif; }
          table { border-collapse: collapse; }
          th, td { border: 1px solid #94a3b8; padding: 4px 6px; font-size: 10pt; }
          th { background-color: #1e3a8a; color: #ffffff; }
        </style>
      </head>
      <body>
        <table>
          <tr><td colspan="${days.length + 9}" style="font-size:14pt;font-weight:bold;border:none;">${escapeHtml(period.printTitle)} ${escapeHtml(period.periodLabel)} — ${DIVISION_NAME}</td></tr>
          <tr><td colspan="${days.length + 9}" style="border:none;">แผนก: ${escapeHtml(deptText)} | ทีม: ${escapeHtml(teamText)} | สัญลักษณ์: ✓=มาปกติ, ส=สาย, ข=ขาดงาน, ป=ลาป่วย, ก=ลากิจ, พ=พักร้อน, ห=หยุด(Off), OT=ควงกะ</td></tr>
          <tr><td colspan="${days.length + 9}" style="border:none;"></td></tr>
          <thead>
            <tr>
              <th>ชื่อ-สกุล</th>
              <th>แผนก</th>
              <th>ทีม</th>
              ${headerDays}
              <th>มา</th>
              <th>สาย</th>
              <th>ขาด</th>
              <th>ลา</th>
              <th>หยุด</th>
              <th>OT</th>
            </tr>
          </thead>
          <tbody>${bodyRows}</tbody>
        </table>
      </body>
      </html>
    `;

    downloadBlob('\uFEFF' + html, `สรุป_${DIVISION_NAME}_${period.fileTag}.xls`, 'application/vnd.ms-excel;charset=utf-8');
    showToast(`ส่งออกไฟล์ Excel (${isWeekly ? 'รายสัปดาห์' : 'รายเดือน'}) เรียบร้อยแล้ว`, 'success');
  }

  // ==================== PRINT HELPER ====================
  function triggerPrint(orientation) {
    let styleEl = document.getElementById('dynamicPrintOrientation');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'dynamicPrintOrientation';
      document.head.appendChild(styleEl);
    }
    styleEl.textContent =
      orientation === 'landscape'
        ? '@page { size: A4 landscape; margin: 8mm; }'
        : '@page { size: A4 portrait; margin: 10mm; }';
    window.print();
  }

  // ==================== SEED DEMO DATA ====================
  function seedDemoData() {
    const today = parseLocalDate(ui.dailyDate);
    const activeEmps = db.employees.filter((e) => e.active);
    for (let offset = -6; offset <= 0; offset++) {
      const d = new Date(today);
      d.setDate(today.getDate() + offset);
      const dateStr = formatDateISO(d);
      const sched = getDayScheduleInfo(dateStr);
      if (!db.records[dateStr]) db.records[dateStr] = {};

      activeEmps.forEach((emp, i) => {
        const defShift = getDefaultShiftForDay(emp, sched);
        if (sched.isLong && defShift === 'NONE') {
          db.records[dateStr][emp.id] = { shift: 'NONE', status: 'off', checkIn: '', note: 'หยุดประจำสัปดาห์ (กะยาว)' };
        } else {
          const hash = (i * 7 + Math.abs(offset) * 13) % 23;
          let status = 'present';
          let note = '';
          let checkIn = getShiftMetaById(defShift).start;

          if (hash === 1) {
            status = 'late';
            const [hh] = checkIn.split(':');
            checkIn = `${hh}:18`;
            note = 'จราจรติดขัด';
          } else if (hash === 2) {
            status = 'sick';
            checkIn = '';
            note = 'มีใบรับรองแพทย์';
          } else if (hash === 3) {
            status = 'ot';
            note = 'อยู่ช่วยส่งมอบงาน';
          } else if (hash === 4) {
            status = 'personal';
            checkIn = '';
            note = 'ลากิจธุระครอบครัว';
          }
          db.records[dateStr][emp.id] = { shift: defShift, status, checkIn, note };
        }
      });
    }
    saveDatabase();
    renderDaily();
    renderMonthly();
    showToast('เติมข้อมูลเช็คชื่อตัวอย่างย้อนหลัง 7 วันเรียบร้อยแล้ว', 'success');
  }

  // ==================== EVENT BINDINGS ====================
  function bindEvents() {
    document.querySelectorAll('.nav-tab').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    document.getElementById('btnShowScheduleModal').addEventListener('click', () => openModal('scheduleModal'));

    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
    });
    document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) backdrop.classList.add('hidden');
      });
    });

    // ---- DAILY EVENTS ----
    document.getElementById('dailyDate').addEventListener('change', (e) => {
      if (e.target.value) {
        ui.dailyDate = e.target.value;
        renderDaily();
      }
    });
    document.getElementById('btnPrevDay').addEventListener('click', () => {
      ui.dailyDate = shiftDateByDays(ui.dailyDate, -1);
      renderDaily();
    });
    document.getElementById('btnNextDay').addEventListener('click', () => {
      ui.dailyDate = shiftDateByDays(ui.dailyDate, 1);
      renderDaily();
    });
    document.getElementById('btnToday').addEventListener('click', () => {
      ui.dailyDate = formatDateISO(new Date());
      renderDaily();
    });

    document.getElementById('dailyDeptPills').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-dept]');
      if (!btn) return;
      ui.dailyOverviewMode = false;
      ui.dailyDept = btn.dataset.dept;
      ui.dailyShift = getSavedTeamShift(ui.dailyDate, ui.dailyDept, ui.dailyTeam);
      renderDaily();
    });

    document.getElementById('dailyTeamPills').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-team]');
      if (!btn) return;
      ui.dailyOverviewMode = false;
      ui.dailyTeam = btn.dataset.team;
      ui.dailyShift = getSavedTeamShift(ui.dailyDate, ui.dailyDept, ui.dailyTeam);
      renderDaily();
    });

    document.getElementById('dailyShiftPills').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-shift]');
      if (!btn) return;
      const chosenShift = btn.dataset.shift;
      ui.dailyOverviewMode = false;
      ui.dailyShift = chosenShift;
      setSavedTeamShift(ui.dailyDate, ui.dailyDept, ui.dailyTeam, chosenShift);

      // Update any existing records for this team on this date to match the newly chosen shift
      const shiftMeta = getShiftMetaById(chosenShift);
      const teamEmps = db.employees.filter(
        (emp) => emp.active && emp.dept === ui.dailyDept && getEmpTeam(emp) === ui.dailyTeam
      );
      teamEmps.forEach((emp) => {
        const rec = getRecord(ui.dailyDate, emp.id);
        if (rec) {
          const patch = { shift: chosenShift };
          if (rec.status === 'present' || rec.status === 'ot') {
            patch.checkIn = shiftMeta.start;
          }
          setRecord(ui.dailyDate, emp.id, patch);
        }
      });

      renderDaily();
      showToast(`ดึงรายชื่อ ${ui.dailyDept} ทีม ${ui.dailyTeam} (${teamEmps.length} คน) เข้า${shiftMeta.name}แล้ว`, 'success');
    });

    document.getElementById('btnViewAllOverview').addEventListener('click', () => {
      ui.dailyOverviewMode = !ui.dailyOverviewMode;
      renderDaily();
    });

    document.getElementById('dailySearch').addEventListener('input', (e) => {
      ui.dailySearch = e.target.value;
      renderDaily();
    });

    const dailyTbody = document.getElementById('dailyTableBody');
    dailyTbody.addEventListener('click', (e) => {
      const qBtn = e.target.closest('.js-quick-st');
      if (qBtn) {
        applyEmployeeStatus(qBtn.dataset.empId, qBtn.dataset.status);
      }
    });

    dailyTbody.addEventListener('change', (e) => {
      const empId = e.target.dataset.empId;
      if (!empId) return;

      if (e.target.classList.contains('js-shift-select')) {
        const newShift = e.target.value;
        const rec = getRecord(ui.dailyDate, empId);
        const patch = { shift: newShift };
        if (newShift === 'NONE') {
          patch.status = 'off';
          patch.checkIn = '';
        } else if (rec && (rec.status === 'present' || rec.status === 'ot')) {
          patch.checkIn = getShiftMetaById(newShift).start;
        }
        setRecord(ui.dailyDate, empId, patch);
        renderDaily();
      } else if (e.target.classList.contains('js-status-select')) {
        applyEmployeeStatus(empId, e.target.value);
      } else if (e.target.classList.contains('js-time-input')) {
        setRecord(ui.dailyDate, empId, { checkIn: e.target.value });
      } else if (e.target.classList.contains('js-note-input')) {
        setRecord(ui.dailyDate, empId, { note: e.target.value });
      }
    });

    document.getElementById('btnMarkAllPresent').addEventListener('click', () => {
      const list = getDailyFilteredEmployees();
      if (list.length === 0) {
        showToast('กรุณาเลือกแผนก ทีม และกะที่เข้าทำงานก่อนเช็คชื่อ', 'error');
        return;
      }
      const sched = getDayScheduleInfo(ui.dailyDate);
      let count = 0;
      let offCount = 0;
      list.forEach((emp) => {
        const existing = getRecord(ui.dailyDate, emp.id);
        const effShift = !ui.dailyOverviewMode && ui.dailyShift
          ? (existing && existing.shift ? existing.shift : ui.dailyShift)
          : (existing && existing.shift ? existing.shift : getDefaultShiftForDay(emp, sched));
        if (effShift === 'NONE') {
          setRecord(ui.dailyDate, emp.id, { shift: 'NONE', status: 'off', checkIn: '' });
          offCount++;
        } else {
          setRecord(ui.dailyDate, emp.id, {
            shift: effShift,
            status: 'present',
            checkIn: getShiftMetaById(effShift).start,
          });
          count++;
        }
      });
      renderDaily();
      const msg = offCount > 0
        ? `เช็ค "มาปกติ" ${count} คน และตั้ง "หยุด (Off)" ให้ทีมพัก ${offCount} คน`
        : `เช็ค "มาปกติ" ให้พนักงานทั้งหมดแล้ว ${count} คน`;
      showToast(msg, 'success');
    });

    document.getElementById('btnClearDayFiltered').addEventListener('click', () => {
      const list = getDailyFilteredEmployees();
      if (list.length === 0) return;
      if (!confirm(`ต้องการล้างสถานะเช็คชื่อของพนักงาน ${list.length} คนที่แสดงอยู่ในวันนี้ใช่หรือไม่?`)) return;
      list.forEach((emp) => clearRecord(ui.dailyDate, emp.id));
      renderDaily();
      showToast('ล้างสถานะที่แสดงเรียบร้อยแล้ว');
    });

    document.getElementById('btnSyncDayToSheet').addEventListener('click', () => {
      saveDayToGoogleSheets(ui.dailyDate, false);
    });
    document.getElementById('btnExportDailyExcel').addEventListener('click', exportDailyExcel);
    document.getElementById('btnPrintDaily').addEventListener('click', () => triggerPrint('portrait'));

    ['dailyRecorder', 'dailyApprover', 'dailyGeneralNote'].forEach((id) => {
      document.getElementById(id).addEventListener('input', () => {
        setDayMeta(ui.dailyDate, {
          recorder: document.getElementById('dailyRecorder').value,
          approver: document.getElementById('dailyApprover').value,
          generalNote: document.getElementById('dailyGeneralNote').value,
        });
      });
    });

    // ---- DAILY / WEEKLY / MONTHLY SUMMARY EVENTS ----
    document.getElementById('summaryModeToggle').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-smode]');
      if (!btn) return;
      ui.summaryMode = btn.dataset.smode;
      renderMonthly();
    });

    document.getElementById('summaryDayDate').addEventListener('change', (e) => {
      if (e.target.value) {
        ui.summaryDayDate = e.target.value;
        renderMonthly();
      }
    });
    document.getElementById('btnPrevSummaryDay').addEventListener('click', () => {
      ui.summaryDayDate = shiftDateByDays(ui.summaryDayDate, -1);
      renderMonthly();
    });
    document.getElementById('btnNextSummaryDay').addEventListener('click', () => {
      ui.summaryDayDate = shiftDateByDays(ui.summaryDayDate, 1);
      renderMonthly();
    });
    document.getElementById('btnSummaryToday').addEventListener('click', () => {
      ui.summaryDayDate = formatDateISO(new Date());
      renderMonthly();
    });

    document.getElementById('monthlyMonth').addEventListener('change', (e) => {
      if (e.target.value) {
        ui.monthlyMonth = e.target.value;
        renderMonthly();
      }
    });
    document.getElementById('btnPrevMonth').addEventListener('click', () => {
      ui.monthlyMonth = shiftMonthBy(ui.monthlyMonth, -1);
      renderMonthly();
    });
    document.getElementById('btnNextMonth').addEventListener('click', () => {
      ui.monthlyMonth = shiftMonthBy(ui.monthlyMonth, 1);
      renderMonthly();
    });
    document.getElementById('btnThisMonth').addEventListener('click', () => {
      ui.monthlyMonth = formatMonthISO(new Date());
      renderMonthly();
    });

    document.getElementById('weeklyAnchorDate').addEventListener('change', (e) => {
      if (e.target.value) {
        ui.weeklyAnchorDate = e.target.value;
        renderMonthly();
      }
    });
    document.getElementById('btnPrevWeek').addEventListener('click', () => {
      ui.weeklyAnchorDate = shiftDateByDays(ui.weeklyAnchorDate, -7);
      renderMonthly();
    });
    document.getElementById('btnNextWeek').addEventListener('click', () => {
      ui.weeklyAnchorDate = shiftDateByDays(ui.weeklyAnchorDate, 7);
      renderMonthly();
    });
    document.getElementById('btnThisWeek').addEventListener('click', () => {
      ui.weeklyAnchorDate = formatDateISO(new Date());
      renderMonthly();
    });
    document.getElementById('weekStartMode').addEventListener('change', (e) => {
      ui.weekStartMode = e.target.value;
      renderMonthly();
    });

    document.getElementById('monthlyDeptPills').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mdept]');
      if (!btn) return;
      ui.monthlyDept = btn.dataset.mdept;
      renderMonthly();
    });
    document.getElementById('monthlyShiftPills').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mshift]');
      if (!btn) return;
      ui.monthlyTeam = btn.dataset.mshift;
      renderMonthly();
    });

    document.getElementById('monthlyTableBody').addEventListener('click', (e) => {
      const cell = e.target.closest('.js-matrix-cell');
      if (!cell) return;
      openCellEditModal(cell.dataset.empId, cell.dataset.date);
    });

    document.getElementById('btnExportMonthlyExcel').addEventListener('click', exportMonthlyExcel);
    document.getElementById('btnPrintMonthly').addEventListener('click', () => triggerPrint('landscape'));

    document.getElementById('cellShift').addEventListener('change', (e) => {
      const shiftMeta = getShiftMetaById(e.target.value);
      const st = document.getElementById('cellStatus').value;
      if (e.target.value === 'NONE') {
        document.getElementById('cellStatus').value = 'off';
        document.getElementById('cellCheckIn').value = '';
      } else if (st === 'present' || st === 'ot') {
        document.getElementById('cellCheckIn').value = shiftMeta.start;
      }
    });

    document.getElementById('cellStatus').addEventListener('change', (e) => {
      const st = e.target.value;
      const shiftSel = document.getElementById('cellShift');
      const dateStr = document.getElementById('cellDate').value;
      const sched = getDayScheduleInfo(dateStr);
      if (st === 'present' || st === 'ot' || st === 'late') {
        if (shiftSel.value === 'NONE') {
          shiftSel.value = sched.shifts[0].id;
        }
        if (!document.getElementById('cellCheckIn').value) {
          document.getElementById('cellCheckIn').value = getShiftMetaById(shiftSel.value).start;
        }
      } else {
        document.getElementById('cellCheckIn').value = '';
      }
    });

    document.getElementById('cellEditForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const empId = document.getElementById('cellEmpId').value;
      const dateStr = document.getElementById('cellDate').value;
      setRecord(dateStr, empId, {
        shift: document.getElementById('cellShift').value,
        status: document.getElementById('cellStatus').value,
        checkIn: document.getElementById('cellCheckIn').value,
        note: document.getElementById('cellNote').value.trim(),
      });
      closeModal('cellEditModal');
      renderMonthly();
      showToast('อัปเดตข้อมูลเช็คชื่อเรียบร้อยแล้ว', 'success');
    });

    document.getElementById('btnCellClear').addEventListener('click', () => {
      const empId = document.getElementById('cellEmpId').value;
      const dateStr = document.getElementById('cellDate').value;
      clearRecord(dateStr, empId);
      closeModal('cellEditModal');
      renderMonthly();
      showToast('ล้างข้อมูลช่องนี้แล้ว');
    });

    // ---- EMPLOYEES EVENTS ----
    document.getElementById('empSearch').addEventListener('input', (e) => {
      ui.empSearch = e.target.value;
      renderEmployees();
    });
    document.getElementById('empFilterDept').addEventListener('change', (e) => {
      ui.empDept = e.target.value;
      renderEmployees();
    });
    document.getElementById('empFilterShift').addEventListener('change', (e) => {
      ui.empTeam = e.target.value;
      renderEmployees();
    });
    document.getElementById('empShowInactive').addEventListener('change', (e) => {
      ui.empShowInactive = e.target.checked;
      renderEmployees();
    });

    document.getElementById('btnAddEmployee').addEventListener('click', () => openEmployeeModal(null));

    document.getElementById('employeeForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const id = document.getElementById('empId').value;
      const name = document.getElementById('empName').value.trim();
      const position = document.getElementById('empPosition').value.trim();
      const dept = document.getElementById('empDept').value;
      const team = document.getElementById('empDefaultShift').value;
      const active = document.getElementById('empActive').checked;

      if (!name) {
        showToast('กรุณากรอกชื่อ-นามสกุล', 'error');
        return;
      }

      if (id) {
        const emp = db.employees.find((x) => x.id === id);
        if (emp) {
          Object.assign(emp, { name, position, dept, team, active });
        }
        showToast(`แก้ไขข้อมูล "${name}" เรียบร้อยแล้ว`, 'success');
      } else {
        db.employees.push({ id: generateId(), name, position, dept, team, active });
        showToast(`เพิ่มพนักงาน "${name}" เรียบร้อยแล้ว`, 'success');
      }
      saveDatabase();
      closeModal('employeeModal');
      renderEmployees();
      updateNavCount();
      if (sheetsCfg.url && sheetsCfg.autoSync) saveEmployeesToGoogleSheets(true);
    });

    document.getElementById('empTableBody').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-emp-id]');
      if (!btn) return;
      const empId = btn.dataset.empId;
      const emp = db.employees.find((x) => x.id === empId);
      if (!emp) return;

      if (btn.classList.contains('js-emp-edit')) {
        openEmployeeModal(emp);
      } else if (btn.classList.contains('js-emp-toggle')) {
        emp.active = !emp.active;
        saveDatabase();
        renderEmployees();
        updateNavCount();
        if (sheetsCfg.url && sheetsCfg.autoSync) saveEmployeesToGoogleSheets(true);
        showToast(emp.active ? `เปิดใช้งาน "${emp.name}" แล้ว` : `พักใช้งาน "${emp.name}" แล้ว (ประวัติเดิมยังอยู่ครบ)`);
      } else if (btn.classList.contains('js-emp-delete')) {
        if (!confirm(`ต้องการลบ "${emp.name}" ออกจากรายชื่อพนักงานใช่หรือไม่?\n(แนะนำให้ใช้ปุ่ม "พักใช้" หากต้องการเก็บประวัติเช็คชื่อเดิมไว้)`)) {
          return;
        }
        db.employees = db.employees.filter((x) => x.id !== empId);
        saveDatabase();
        renderEmployees();
        updateNavCount();
        if (sheetsCfg.url && sheetsCfg.autoSync) saveEmployeesToGoogleSheets(true);
        showToast(`ลบ "${emp.name}" ออกจากระบบแล้ว`);
      }
    });

    // Bulk Import Employees (no code column: name, position, dept, team)
    document.getElementById('btnOpenBulkImport').addEventListener('click', () => {
      document.getElementById('bulkImportText').value = '';
      openModal('bulkImportModal');
    });

    document.getElementById('btnConfirmBulkImport').addEventListener('click', () => {
      const raw = document.getElementById('bulkImportText').value.trim();
      if (!raw) {
        showToast('กรุณาวางรายชื่อพนักงานก่อนกดนำเข้า', 'error');
        return;
      }
      const validDepts = DEPARTMENTS.map((d) => d.id);
      const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      let added = 0;
      let updated = 0;

      lines.forEach((line) => {
        const parts = line.includes('\t') ? line.split('\t') : line.split(',');
        const [nameRaw, posRaw, deptRaw, teamRaw] = parts.map((p) => (p || '').trim());
        if (!nameRaw) return;

        const dept = validDepts.find((d) => d.toLowerCase() === (deptRaw || '').toLowerCase()) || 'Refine-LE';
        const teamClean = (teamRaw || 'A').replace(/ทีม|กะ/g, '').trim().toUpperCase();
        const team = TEAMS.includes(teamClean) ? teamClean : 'A';

        const existing = db.employees.find(
          (e) => e.name.toLowerCase() === nameRaw.toLowerCase() && e.dept === dept
        );
        if (existing) {
          existing.position = posRaw || existing.position;
          existing.team = team;
          existing.active = true;
          updated++;
        } else {
          db.employees.push({
            id: generateId(),
            name: nameRaw,
            position: posRaw || 'พนักงาน',
            dept,
            team,
            active: true,
          });
          added++;
        }
      });

      if (added === 0 && updated === 0) {
        showToast('ไม่พบข้อมูลที่ถูกต้อง กรุณาตรวจสอบรูปแบบข้อมูล', 'error');
        return;
      }
      saveDatabase();
      closeModal('bulkImportModal');
      renderEmployees();
      updateNavCount();
      if (sheetsCfg.url && sheetsCfg.autoSync) saveEmployeesToGoogleSheets(true);
      showToast(`นำเข้าสำเร็จ: เพิ่มใหม่ ${added} คน, อัปเดต ${updated} คน`, 'success');
    });

    // ---- GOOGLE SHEETS CONFIG EVENTS ----
    document.getElementById('sheetStatusPill').addEventListener('click', () => {
      switchTab('backup');
      setTimeout(() => document.getElementById('sheetUrlInput').focus(), 80);
    });

    document.getElementById('btnHeaderPullSheet').addEventListener('click', () => {
      pullFromGoogleSheets(false);
    });

    document.getElementById('btnSaveAndTestSheet').addEventListener('click', async () => {
      const url = document.getElementById('sheetUrlInput').value.trim();
      if (!url || !url.startsWith('https://script.google.com/')) {
        showToast('กรุณาวางลิงก์ที่ขึ้นต้นด้วย https://script.google.com/macros/s/.../exec', 'error');
        return;
      }
      sheetsCfg.url = url;
      sheetsCfg.autoSync = document.getElementById('sheetAutoSyncCheck').checked;
      saveSheetsConfig();
      updateSheetsUI('syncing', 'กำลังทดสอบการเชื่อมต่อกับ Google Sheet...');
      try {
        const res = await sheetsGet('ping');
        sheetsCfg.spreadsheetName = res.spreadsheetName || '';
        sheetsCfg.lastSync = formatNowHHMM();
        saveSheetsConfig();
        updateSheetsUI('idle', `เชื่อมต่อสำเร็จกับไฟล์ "${sheetsCfg.spreadsheetName}" — กด "ส่งรายชื่อ + ข้อมูลทั้งหมดขึ้น Sheet" หากเป็นการเริ่มใช้ครั้งแรก`);
        showToast(`เชื่อมต่อไฟล์ "${sheetsCfg.spreadsheetName}" สำเร็จ!`, 'success');
      } catch (err) {
        updateSheetsUI('idle', `เชื่อมต่อไม่สำเร็จ: ${err.message} (ตรวจสอบว่าตั้งค่า Who has access = Anyone แล้ว)`);
        showToast(`เชื่อมต่อไม่สำเร็จ: ${err.message}`, 'error');
      }
    });

    document.getElementById('sheetAutoSyncCheck').addEventListener('change', (e) => {
      sheetsCfg.autoSync = e.target.checked;
      saveSheetsConfig();
    });

    document.getElementById('btnDisconnectSheet').addEventListener('click', () => {
      if (!sheetsCfg.url) return;
      if (!confirm('ต้องการยกเลิกการเชื่อมต่อ Google Sheet บนเครื่องนี้ใช่หรือไม่?')) return;
      sheetsCfg = { url: '', autoSync: true, spreadsheetName: '', lastSync: '' };
      saveSheetsConfig();
      updateSheetsUI('idle');
      showToast('ยกเลิกการเชื่อมต่อ Google Sheet แล้ว');
    });

    document.getElementById('btnPushAllToSheet').addEventListener('click', () => {
      pushAllToGoogleSheets();
    });

    document.getElementById('btnPullAllFromSheet').addEventListener('click', () => {
      pullFromGoogleSheets(false);
    });

    document.getElementById('btnCopyShareLink').addEventListener('click', async () => {
      if (!sheetsCfg.url) {
        showToast('กรุณาเชื่อมต่อ Google Sheet ก่อนคัดลอกลิงก์แชร์ครับ', 'error');
        return;
      }
      const shareUrl = `${window.location.origin}${window.location.pathname}?sheetUrl=${encodeURIComponent(sheetsCfg.url)}`;
      try {
        await navigator.clipboard.writeText(shareUrl);
        showToast('คัดลอกลิงก์แชร์ให้ทีมงานแล้ว! เปิดปุ๊บเชื่อม Google Sheet อัตโนมัติทันที', 'success');
      } catch (_) {
        prompt('คัดลอกลิงก์นี้ส่งให้ทีมงาน:', shareUrl);
      }
    });

    // ---- BACKUP & RESTORE EVENTS ----
    document.getElementById('btnBackupJson').addEventListener('click', () => {
      const payload = {
        app: 'RefinedSugarAttendance',
        version: 2,
        exportedAt: new Date().toISOString(),
        data: db,
      };
      downloadBlob(JSON.stringify(payload, null, 2), `backup_attendance_${formatDateISO(new Date())}.json`, 'application/json');
      showToast('ดาวน์โหลดไฟล์สำรองข้อมูล (.json) แล้ว', 'success');
    });

    document.getElementById('btnRestoreJson').addEventListener('click', () => {
      document.getElementById('inputRestoreJson').click();
    });

    document.getElementById('inputRestoreJson').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          const data = parsed.data || parsed;
          if (!data || !Array.isArray(data.employees)) {
            throw new Error('Invalid format');
          }
          if (!confirm(`ยืนยันการกู้คืนข้อมูลจากไฟล์ "${file.name}"?\n(พนักงาน ${data.employees.length} คน ข้อมูลปัจจุบันจะถูกแทนที่)`)) {
            return;
          }
          db.employees = data.employees.map(normalizeEmployee);
          db.records = data.records || {};
          db.meta = data.meta || {};
          db.teamShifts = data.teamShifts || {};
          saveDatabase();
          updateNavCount();
          renderDaily();
          renderMonthly();
          renderEmployees();
          showToast('กู้คืนข้อมูลเรียบร้อยแล้ว', 'success');
        } catch (err) {
          showToast('ไฟล์สำรองไม่ถูกต้องหรือไม่สามารถอ่านได้', 'error');
        } finally {
          e.target.value = '';
        }
      };
      reader.readAsText(file);
    });

    document.getElementById('btnSeedDemoData').addEventListener('click', () => {
      if (!confirm('ต้องการเติมข้อมูลเช็คชื่อตัวอย่างย้อนหลัง 7 วัน (จากวันที่เลือกปัจจุบัน) ใช่หรือไม่?')) return;
      seedDemoData();
    });

    document.getElementById('btnResetAll').addEventListener('click', () => {
      if (!confirm('คำเตือน: การรีเซ็ตจะลบประวัติเช็คชื่อทั้งหมดและคืนรายชื่อพนักงานกลับเป็นค่าเริ่มต้น\nยืนยันหรือไม่?')) return;
      db.employees = createDefaultEmployees();
      db.records = {};
      db.meta = {};
      db.teamShifts = {};
      saveDatabase();
      updateNavCount();
      renderDaily();
      renderMonthly();
      renderEmployees();
      showToast('รีเซ็ตระบบกลับเป็นค่าเริ่มต้นแล้ว');
    });
  }

  // ==================== INIT ====================
  function init() {
    loadSheetsConfig();
    loadDatabase();
    bindEvents();
    updateNavCount();
    updateSheetsUI('idle');
    renderDaily();
    if (sheetsCfg.url) {
      pullFromGoogleSheets(true);
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
