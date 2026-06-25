const STORAGE_KEY = "tgm-records";
const ADMIN_USERS_KEY = "tgm-admin-users";
const ADMIN_SESSION_KEY = "tgm-admin-session";
const SETTINGS_KEY = "tgm-settings";
const SUPABASE_PLACEHOLDER_URL = "https://YOUR_PROJECT_ID.supabase.co";
const DEFAULT_LOGO_SRC = "assets/the-good-million-logo.png";

const appPanel = document.querySelector(".app-panel");
const tabs = document.querySelectorAll(".tab-button");
const views = document.querySelectorAll(".form-view");
const pageShell = document.querySelector(".page-shell");
const clipList = document.querySelector("#clip-list");
const clipTemplate = document.querySelector("#clip-template");
const addClipButton = document.querySelector("#add-clip");
const brandLogo = document.querySelector("#brand-logo");
const brandLogoFallback = document.querySelector("#brand-logo-fallback");
const settingsLogoPreview = document.querySelector("#settings-logo-preview");
const logoUpload = document.querySelector("#logo-upload");
const logoDeleteButton = document.querySelector("#logo-delete");
const adminGear = document.querySelector("#admin-gear");
const adminPanel = document.querySelector("#admin-panel");
const adminLogin = document.querySelector("#admin-login");
const adminWorkspace = document.querySelector("#admin-workspace");
const loginError = document.querySelector("#login-error");
const adminCloseLogin = document.querySelector("#admin-close-login");
const backToFrontButton = document.querySelector("#back-to-front");
const adminLogoutButton = document.querySelector("#admin-logout");
const adminTitle = document.querySelector("#admin-title");
const adminUserline = document.querySelector("#admin-userline");
const adminMenu = document.querySelector("#admin-menu");
const adminScreens = document.querySelectorAll(".admin-screen");
const summaryGrid = document.querySelector("#summary-grid");
const adminFilters = document.querySelector("#admin-filters");
const resetFiltersButton = document.querySelector("#reset-filters");
const adminClipRows = document.querySelector("#admin-clip-rows");
const approvalClipRows = document.querySelector("#approval-clip-rows");
const supportList = document.querySelector("#support-list");
const supportSummaryGrid = document.querySelector("#support-summary-grid");
const clipCountLabel = document.querySelector("#clip-count-label");
const approvalCountLabel = document.querySelector("#approval-count-label");
const approvalSupportCountLabel = document.querySelector("#approval-support-count-label");
const approvalSupportList = document.querySelector("#approval-support-list");
const supportCountLabel = document.querySelector("#support-count-label");
const userForm = document.querySelector("#user-form");
const userRows = document.querySelector("#user-rows");
const exportApprovalButton = document.querySelector("#export-approval");
const exportDashboardButton = document.querySelector("#export-dashboard");
const exportSupportButton = document.querySelector("#export-support");
const exportSupportApprovalButton = document.querySelector("#export-support-approval");
const adminModal = document.querySelector("#admin-modal");
const modalCloseButton = document.querySelector("#modal-close");
const modalKicker = document.querySelector("#modal-kicker");
const modalTitle = document.querySelector("#modal-title");
const modalForm = document.querySelector("#modal-form");

let clipCount = 0;
let activeAdminMenu = "approval";
let supabaseClient = null;
let remoteSyncReady = false;

const approvalLabels = {
  pending: "รอดำเนินการ",
  approved: "อนุมัติ",
  rejected: "ไม่อนุมัติ",
};

const shippingLabels = {
  not_sent: "ยังไม่ส่ง",
  sent: "จัดส่งแล้ว",
};

const roleLabels = {
  admin: "Admin",
  approver: "Approver",
  viewer: "Viewer",
};

const roleMenus = {
  admin: ["approval", "dashboard", "settings"],
  approver: ["approval", "dashboard"],
  viewer: ["dashboard"],
};

const menuLabels = {
  approval: "รออนุมัติ",
  dashboard: "Dashboard",
  settings: "ตั้งค่า",
};

function getSupabaseClient() {
  const config = window.TGM_SUPABASE_CONFIG;

  if (!window.supabase || !config?.url || !config?.anonKey || config.url === SUPABASE_PLACEHOLDER_URL || config.anonKey === "YOUR_SUPABASE_ANON_KEY") {
    return null;
  }

  if (!supabaseClient) {
    supabaseClient = window.supabase.createClient(config.url, config.anonKey);
  }

  return supabaseClient;
}

async function syncFromSupabase() {
  const client = getSupabaseClient();

  if (!client) {
    return;
  }

  const [{ data: records, error: recordsError }, { data: users, error: usersError }, { data: settings, error: settingsError }] = await Promise.all([
    client.from("tgm_records").select("*").order("created_at", { ascending: false }),
    client.from("tgm_admin_users").select("*").order("created_at", { ascending: true }),
    client.from("tgm_settings").select("*"),
  ]);

  if (recordsError || usersError) {
    console.warn("Supabase sync failed", recordsError || usersError);
    return;
  }

  if (settingsError) {
    console.warn("Supabase settings sync failed", settingsError);
  }

  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(
      (records || []).map((record) => ({
        id: record.id,
        type: record.type,
        payload: record.payload,
        createdAt: record.created_at,
      })),
    ),
  );
  localStorage.setItem(
    ADMIN_USERS_KEY,
    JSON.stringify(
      (users || []).map((user) => ({
        id: user.id,
        username: user.username,
        password: user.password,
        role: user.role,
        createdAt: user.created_at,
      })),
    ),
  );
  if (!settingsError) {
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify(
        Object.fromEntries((settings || []).map((setting) => [setting.key, setting.value])),
      ),
    );
  }
  remoteSyncReady = true;
}

function toRecordRow(record) {
  return {
    id: record.id,
    type: record.type,
    payload: record.payload,
    created_at: record.createdAt || new Date().toISOString(),
  };
}

function toUserRow(user) {
  return {
    id: user.id,
    username: user.username,
    password: user.password,
    role: user.role,
    created_at: user.createdAt || new Date().toISOString(),
  };
}

async function persistRecordToSupabase(record) {
  const client = getSupabaseClient();
  if (!client) return;
  const { error } = await client.from("tgm_records").upsert(toRecordRow(record));
  if (error) console.warn("Supabase record save failed", error);
}

async function persistRecordsToSupabase(records) {
  const client = getSupabaseClient();
  if (!client) return;
  const { error } = await client.from("tgm_records").upsert(records.map(toRecordRow));
  if (error) console.warn("Supabase records save failed", error);
}

async function persistUsersToSupabase(users) {
  const client = getSupabaseClient();
  if (!client) return;
  const { error } = await client.from("tgm_admin_users").upsert(users.map(toUserRow));
  if (error) console.warn("Supabase users save failed", error);
}

async function deleteUserFromSupabase(userId) {
  const client = getSupabaseClient();
  if (!client) return;
  const { error } = await client.from("tgm_admin_users").delete().eq("id", userId);
  if (error) console.warn("Supabase user delete failed", error);
}

function loadSettings() {
  return JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
}

function saveSettings(settings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  persistSettingsToSupabase(settings);
}

async function persistSettingsToSupabase(settings) {
  const client = getSupabaseClient();
  if (!client) return;
  const rows = Object.entries(settings).map(([key, value]) => ({ key, value }));
  if (!rows.length) return;
  const { error } = await client.from("tgm_settings").upsert(rows);
  if (error) console.warn("Supabase settings save failed", error);
}

async function deleteSettingFromSupabase(key) {
  const client = getSupabaseClient();
  if (!client) return;
  const { error } = await client.from("tgm_settings").delete().eq("key", key);
  if (error) console.warn("Supabase settings delete failed", error);
}

function createId(prefix) {
  if (globalThis.crypto?.randomUUID) {
    return `${prefix}-${globalThis.crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function getActiveLogoSrc() {
  return loadSettings().logoDataUrl || DEFAULT_LOGO_SRC;
}

function showLogoFallback() {
  brandLogo.hidden = true;
  brandLogoFallback.hidden = false;
}

function renderLogo() {
  const logoSrc = getActiveLogoSrc();
  brandLogo.hidden = false;
  brandLogoFallback.hidden = true;
  brandLogo.src = logoSrc;

  if (settingsLogoPreview) {
    settingsLogoPreview.src = logoSrc;
  }

  if (logoDeleteButton) {
    logoDeleteButton.disabled = !loadSettings().logoDataUrl;
  }
}

function saveCustomLogo(dataUrl) {
  const settings = loadSettings();
  settings.logoDataUrl = dataUrl;
  saveSettings(settings);
  renderLogo();
}

function deleteCustomLogo() {
  const settings = loadSettings();
  delete settings.logoDataUrl;
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  deleteSettingFromSupabase("logoDataUrl");
  renderLogo();
}

function defaultAdminFields() {
  return {
    approvalStatus: "pending",
    shippingStatus: "not_sent",
    budgetAmount: "",
    campaignStartDate: "",
    campaignEndDate: "",
    adminNote: "",
  };
}

function defaultSupportAdminFields() {
  return {
    approvalStatus: "pending",
    couponValue: "",
    requestStartDate: "",
    requestEndDate: "",
    adminNote: "",
  };
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function safeUrl(value) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "#";
  } catch {
    return "#";
  }
}

function loadAdminUsers() {
  const users = JSON.parse(localStorage.getItem(ADMIN_USERS_KEY) || "[]");

  if (!users.length) {
    const seedUsers = [
      {
        id: createId("user"),
        username: "admin",
        password: "admin123",
        role: "admin",
        createdAt: new Date().toISOString(),
      },
    ];
    localStorage.setItem(ADMIN_USERS_KEY, JSON.stringify(seedUsers));
    persistUsersToSupabase(seedUsers);
    return seedUsers;
  }

  return users;
}

function saveAdminUsers(users) {
  localStorage.setItem(ADMIN_USERS_KEY, JSON.stringify(users));
  persistUsersToSupabase(users);
}

function getSession() {
  return JSON.parse(localStorage.getItem(ADMIN_SESSION_KEY) || "null");
}

function setSession(user) {
  localStorage.setItem(
    ADMIN_SESSION_KEY,
    JSON.stringify({
      username: user.username,
      loggedInAt: new Date().toISOString(),
    }),
  );
}

function clearSession() {
  localStorage.removeItem(ADMIN_SESSION_KEY);
}

function getCurrentUser() {
  const session = getSession();
  if (!session?.username) {
    return null;
  }
  return loadAdminUsers().find((user) => user.username === session.username) || null;
}

function canEditAdminData(user) {
  return ["admin", "approver"].includes(user?.role);
}

function canOpenMenu(user, menu) {
  return roleMenus[user?.role]?.includes(menu);
}

function loadRecords() {
  const storedRecords = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  const rawRecords = storedRecords.filter((record) => !record.isDemo);
  let changed = rawRecords.length !== storedRecords.length;

  const records = rawRecords.map((record) => {
    const nextRecord = {
      id: record.id || createId("record"),
      type: record.type || "gen-code",
      createdAt: record.createdAt || new Date().toISOString(),
      payload: record.payload || {},
    };

    if (!record.id || !record.createdAt || !record.payload) {
      changed = true;
    }

    if (nextRecord.type === "gen-code") {
      nextRecord.payload.clips = (nextRecord.payload.clips || []).map((clip) => {
        const nextClip = {
          id: clip.id || createId("clip"),
          ...defaultAdminFields(),
          ...clip,
        };

        if (!clip.id || !clip.approvalStatus || !clip.shippingStatus) {
          changed = true;
        }

        return nextClip;
      });
    }

    if (nextRecord.type === "support") {
      nextRecord.payload = {
        ...defaultSupportAdminFields(),
        ...nextRecord.payload,
      };

      if (!record.payload?.approvalStatus) {
        changed = true;
      }
    }

    return nextRecord;
  });

  if (changed) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  }

  return records;
}

function saveRecords(records) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  persistRecordsToSupabase(records);
}

function switchTab(tabName) {
  tabs.forEach((tab) => {
    const isActive = tab.dataset.tab === tabName;
    tab.classList.toggle("active", isActive);
    tab.setAttribute("aria-selected", String(isActive));
  });

  views.forEach((view) => {
    view.classList.toggle("active", view.dataset.view === tabName);
  });
}

function showFront() {
  appPanel.hidden = false;
  adminPanel.hidden = true;
  resultPanel.hidden = resultOutput.textContent.trim() === "";
  pageShell.classList.remove("admin-shell");
}

function showAdmin() {
  loadAdminUsers();
  const user = getCurrentUser();
  appPanel.hidden = true;
  resultPanel.hidden = true;
  adminPanel.hidden = false;
  pageShell.classList.add("admin-shell");
  loginError.hidden = true;

  if (!user) {
    clearSession();
    adminLogin.hidden = false;
    adminWorkspace.hidden = true;
    pageShell.classList.remove("admin-shell");
    return;
  }

  adminLogin.hidden = true;
  adminWorkspace.hidden = false;
  renderAdminWorkspace(user);
}

function refreshClipLabels() {
  const clips = [...clipList.querySelectorAll(".clip-card")];

  clips.forEach((clip, index) => {
    clip.querySelector(".clip-title").textContent = `คลิปที่ ${index + 1}`;
    clip.querySelector(".remove-clip").hidden = clips.length === 1;
  });
}

function addClip() {
  clipCount += 1;
  const fragment = clipTemplate.content.cloneNode(true);
  const clip = fragment.querySelector(".clip-card");
  const statusInputs = clip.querySelectorAll('input[name="status"]');

  statusInputs.forEach((input) => {
    input.name = `status-${clipCount}`;
  });

  clip.querySelector(".remove-clip").addEventListener("click", () => {
    clip.remove();
    refreshClipLabels();
  });

  clipList.appendChild(fragment);
  refreshClipLabels();
}

function showResult() {
  modalKicker.textContent = "SUCCESS";
  modalTitle.textContent = "บันทึกสำเร็จ";
  modalForm.dataset.type = "success";
  modalForm.dataset.recordId = "";
  modalForm.dataset.clipId = "";
  modalForm.innerHTML = `
    <div class="success-modal">
      <p>ระบบบันทึกข้อมูลเรียบร้อยแล้ว</p>
      <button class="primary-button" type="button" data-close-modal>ตกลง</button>
    </div>
  `;
  adminModal.hidden = false;

  window.setTimeout(() => {
    if (modalForm.dataset.type === "success") {
      closeModal();
    }
  }, 1800);
}

function saveRecord(type, payload) {
  const records = loadRecords();
  const record = {
    id: createId("record"),
    type,
    payload,
    createdAt: new Date().toISOString(),
  };
  records.unshift(record);
  saveRecords(records.slice(0, 100));
  persistRecordToSupabase(record);
}

function collectGenCode(form) {
  const formData = new FormData(form);
  const clips = [...clipList.querySelectorAll(".clip-card")].map((clip) => {
    const checkedStatus = clip.querySelector('input[type="radio"]:checked');

    return {
      id: createId("clip"),
      videoLink: clip.querySelector('[name="videoLink"]').value.trim(),
      genCode: clip.querySelector('[name="genCode"]').value.trim(),
      status: checkedStatus ? checkedStatus.value : "",
      ...defaultAdminFields(),
    };
  });

  return {
    company: "THE GOOD MILLION CO., LTD.",
    username: formData.get("username").trim(),
    campaign: formData.get("campaign"),
    clips,
  };
}

function collectSupport(form) {
  const formData = new FormData(form);

  return {
    company: "THE GOOD MILLION CO., LTD.",
    username: formData.get("username").trim(),
    requestType: formData.get("requestType"),
    detail: formData.get("detail").trim(),
    ...defaultSupportAdminFields(),
  };
}

function getClipItems(records) {
  return records
    .filter((record) => record.type === "gen-code")
    .flatMap((record) =>
      (record.payload.clips || []).map((clip) => ({
        recordId: record.id,
        createdAt: record.createdAt,
        username: record.payload.username,
        campaign: record.payload.campaign,
        clip,
      })),
    );
}

function isCampaignEnded(clip) {
  if (!clip.campaignEndDate) {
    return false;
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return new Date(`${clip.campaignEndDate}T00:00:00`) < today;
}

function formatDate(value) {
  if (!value) {
    return "-";
  }
  return new Intl.DateTimeFormat("th-TH", {
    dateStyle: "medium",
  }).format(new Date(value));
}

function formatMoney(value) {
  const amount = Number(value || 0);
  return new Intl.NumberFormat("th-TH", {
    style: "currency",
    currency: "THB",
    maximumFractionDigits: 0,
  }).format(amount);
}

function excelCell(value) {
  return escapeHtml(value ?? "").replace(/\n/g, "<br>");
}

function downloadExcel(filename, sheetTitle, headers, rows) {
  const tableRows = rows
    .map((row) => `<tr>${row.map((cell) => `<td>${excelCell(cell)}</td>`).join("")}</tr>`)
    .join("");
  const html = `
    <html>
      <head><meta charset="UTF-8" /></head>
      <body>
        <table border="1">
          <caption>${excelCell(sheetTitle)}</caption>
          <thead><tr>${headers.map((header) => `<th>${excelCell(header)}</th>`).join("")}</tr></thead>
          <tbody>${tableRows || `<tr><td colspan="${headers.length}">ไม่มีข้อมูล</td></tr>`}</tbody>
        </table>
      </body>
    </html>
  `;
  const blob = new Blob(["\ufeff", html], { type: "application/vnd.ms-excel;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${filename}.xls`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function clipItemsToRows(items) {
  return items.map((item) => [
    formatDate(item.createdAt),
    item.username || "-",
    item.campaign || "-",
    item.clip.videoLink || "-",
    item.clip.genCode || "-",
    approvalLabels[item.clip.approvalStatus || "pending"],
    shippingLabels[item.clip.shippingStatus || "not_sent"],
    item.clip.budgetAmount || "0",
    item.clip.campaignStartDate || "-",
    item.clip.campaignEndDate || "-",
    isCampaignEnded(item.clip) ? "สิ้นสุดแล้ว" : "ยังไม่สิ้นสุด",
    item.clip.adminNote || "",
  ]);
}

function exportClipItems(filename, title, items) {
  downloadExcel(
    filename,
    title,
    ["วันที่ส่ง", "Creator", "Campaign", "Video Link", "Gen Code", "อนุมัติ", "จัดส่ง", "ยอดเงิน", "เริ่มต้น", "สิ้นสุด", "สถานะแคมเปญ", "รายละเอียด"],
    clipItemsToRows(items),
  );
}

function exportSupportRecords() {
  const records = getSupportRecords(loadRecords(), "all", true);
  downloadExcel(
    "tgm-support-requests",
    "คำขอ Flash Sale / คูปอง",
    ["วันที่ส่ง", "Creator", "ประเภทคำขอ", "สถานะอนุมัติ", "มูลค่า", "เริ่มต้น", "สิ้นสุด", "รายละเอียด", "รายละเอียดแอดมิน"],
    records.map((record) => [
      formatDate(record.createdAt),
      record.payload.username || "-",
      record.payload.requestType || "-",
      approvalLabels[record.payload.approvalStatus || "pending"],
      record.payload.couponValue || "0",
      record.payload.requestStartDate || "-",
      record.payload.requestEndDate || "-",
      record.payload.detail || "",
      record.payload.adminNote || "",
    ]),
  );
}

function exportSupportApprovalRecords() {
  const records = getSupportRecords(loadRecords(), "approval");
  downloadExcel(
    "tgm-support-approval-items",
    "คำขอ Flash Sale / คูปอง รออนุมัติ",
    ["วันที่ส่ง", "Creator", "ประเภทคำขอ", "สถานะอนุมัติ", "มูลค่า", "เริ่มต้น", "สิ้นสุด", "รายละเอียด", "รายละเอียดแอดมิน"],
    records.map((record) => [
      formatDate(record.createdAt),
      record.payload.username || "-",
      record.payload.requestType || "-",
      approvalLabels[record.payload.approvalStatus || "pending"],
      record.payload.couponValue || "0",
      record.payload.requestStartDate || "-",
      record.payload.requestEndDate || "-",
      record.payload.detail || "",
      record.payload.adminNote || "",
    ]),
  );
}

function getFilters() {
  const data = new FormData(adminFilters);
  return {
    dateFrom: data.get("dateFrom"),
    dateTo: data.get("dateTo"),
    approvalStatus: data.get("approvalStatus"),
    shippingStatus: data.get("shippingStatus"),
    campaignState: data.get("campaignState"),
  };
}

function filterClipItems(items) {
  const filters = getFilters();

  return items.filter((item) => {
    const createdDate = item.createdAt.slice(0, 10);
    const ended = isCampaignEnded(item.clip);

    if (filters.dateFrom && createdDate < filters.dateFrom) return false;
    if (filters.dateTo && createdDate > filters.dateTo) return false;
    if (filters.approvalStatus !== "all" && item.clip.approvalStatus !== filters.approvalStatus) return false;
    if (filters.shippingStatus !== "all" && item.clip.shippingStatus !== filters.shippingStatus) return false;
    if (filters.campaignState === "ended" && !ended) return false;
    if (filters.campaignState === "active" && ended) return false;

    return true;
  });
}

function isSupportEnded(record) {
  if (!record.payload.requestEndDate) {
    return false;
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return new Date(`${record.payload.requestEndDate}T00:00:00`) < today;
}

function filterSupportRecords(records) {
  const filters = getFilters();

  return records.filter((record) => {
    const createdDate = record.createdAt.slice(0, 10);
    const ended = isSupportEnded(record);
    const approvalStatus = record.payload.approvalStatus || "pending";

    if (filters.dateFrom && createdDate < filters.dateFrom) return false;
    if (filters.dateTo && createdDate > filters.dateTo) return false;
    if (filters.approvalStatus !== "all" && approvalStatus !== filters.approvalStatus) return false;
    if (filters.campaignState === "ended" && !ended) return false;
    if (filters.campaignState === "active" && ended) return false;

    return true;
  });
}

function getApprovalItems(items) {
  return items.filter((item) => (item.clip.approvalStatus || "pending") === "pending");
}

function renderSummary(items) {
  const approved = items.filter((item) => item.clip.approvalStatus === "approved").length;
  const pending = items.filter((item) => (item.clip.approvalStatus || "pending") === "pending").length;
  const rejected = items.filter((item) => item.clip.approvalStatus === "rejected").length;
  const sent = items.filter((item) => item.clip.shippingStatus === "sent").length;
  const ended = items.filter((item) => isCampaignEnded(item.clip)).length;
  const totalBudget = items.reduce((sum, item) => sum + Number(item.clip.budgetAmount || 0), 0);
  const cards = [
    ["ทั้งหมด", items.length],
    ["รออนุมัติ", pending],
    ["อนุมัติแล้ว", approved],
    ["ไม่อนุมัติ", rejected],
    ["ส่งแล้ว", sent],
    ["ยอดเงินรวม", formatMoney(totalBudget)],
  ];

  summaryGrid.innerHTML = cards
    .map(([label, value]) => `<article class="summary-card"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></article>`)
    .join("");
}

function updateClip(recordId, clipId, key, value) {
  const user = getCurrentUser();

  if (!canEditAdminData(user)) {
    return;
  }

  const records = loadRecords();
  const record = records.find((item) => item.id === recordId);
  const clip = record?.payload?.clips?.find((item) => item.id === clipId);

  if (!clip) {
    return;
  }

  clip[key] = value;
  saveRecords(records);
  renderAdminWorkspace(user);
}

function updateSupport(recordId, updates) {
  const user = getCurrentUser();

  if (!canEditAdminData(user)) {
    return;
  }

  const records = loadRecords();
  const record = records.find((item) => item.id === recordId && item.type === "support");

  if (!record) {
    return;
  }

  record.payload = {
    ...record.payload,
    ...updates,
  };
  saveRecords(records);
  renderAdminWorkspace(user);
}

function renderClipRows(container, items, options = {}) {
  const { editable = false, emptyText = "ยังไม่มีรายการที่ตรงกับตัวกรอง" } = options;

  if (!items.length) {
    container.innerHTML = `<tr><td colspan="8"><div class="empty-state">${escapeHtml(emptyText)}</div></td></tr>`;
    return;
  }

  container.innerHTML = items
    .map(({ recordId, createdAt, username, campaign, clip }) => {
      const ended = isCampaignEnded(clip);
      const videoUrl = safeUrl(clip.videoLink);
      const approvalStatus = clip.approvalStatus || "pending";
      const shippingStatus = clip.shippingStatus || "not_sent";

      return `
        <tr class="clickable-row" data-open-clip="true" data-record-id="${escapeHtml(recordId)}" data-clip-id="${escapeHtml(clip.id)}">
          <td data-label="วันที่ส่ง">
            <div class="table-primary">${formatDate(createdAt)}</div>
            <div class="table-muted">${new Date(createdAt).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" })}</div>
          </td>
          <td data-label="Creator / Campaign">
            <div class="table-primary">${escapeHtml(username || "-")}</div>
            <div class="table-muted">${escapeHtml(campaign || "-")}</div>
          </td>
          <td data-label="คลิป / Gen Code">
            <a class="table-link" href="${escapeHtml(videoUrl)}" target="_blank" rel="noreferrer">${escapeHtml(clip.videoLink || "-")}</a>
            <div class="table-muted">${escapeHtml(clip.genCode || "-")}</div>
          </td>
          <td data-label="อนุมัติ">
            <span class="badge ${escapeHtml(approvalStatus)}">${approvalLabels[approvalStatus]}</span>
          </td>
          <td data-label="จัดส่ง">
            <span class="badge ${escapeHtml(shippingStatus)}">${shippingLabels[shippingStatus]}</span>
          </td>
          <td data-label="ยอดเงิน">
            <div class="table-primary">${formatMoney(clip.budgetAmount || 0)}</div>
            <div class="table-muted">${escapeHtml(clip.campaignStartDate || "-")} - ${escapeHtml(clip.campaignEndDate || "-")}</div>
          </td>
          <td data-label="สถานะ">
            <span class="badge ${ended ? "ended" : "active"}">${ended ? "สิ้นสุดแล้ว" : "ยังไม่สิ้นสุด"}</span>
          </td>
          <td data-label="จัดการ">
            <button class="table-button" type="button" data-open-clip="true" ${editable ? "" : ""}>เปิด</button>
          </td>
        </tr>
      `;
    })
    .join("");
}

function getSupportRecords(records, mode = "all", applyFilters = false) {
  const allSupportRecords = records.filter((record) => record.type === "support");
  const supportRecords = applyFilters ? filterSupportRecords(allSupportRecords) : allSupportRecords;

  if (mode === "approval") {
    return supportRecords.filter((record) => (record.payload.approvalStatus || "pending") === "pending");
  }

  return supportRecords;
}

function renderSupportSummary(records) {
  const supportRecords = getSupportRecords(records, "all", true);
  const approved = supportRecords.filter((record) => record.payload.approvalStatus === "approved").length;
  const pending = supportRecords.filter((record) => (record.payload.approvalStatus || "pending") === "pending").length;
  const rejected = supportRecords.filter((record) => record.payload.approvalStatus === "rejected").length;
  const ended = supportRecords.filter((record) => isSupportEnded(record)).length;
  const totalValue = supportRecords.reduce((sum, record) => sum + Number(record.payload.couponValue || 0), 0);
  const cards = [
    ["คำขอทั้งหมด", supportRecords.length],
    ["รออนุมัติ", pending],
    ["อนุมัติแล้ว", approved],
    ["ไม่อนุมัติ", rejected],
    ["สิ้นสุดแล้ว", ended],
    ["มูลค่าคูปองรวม", formatMoney(totalValue)],
  ];

  supportSummaryGrid.innerHTML = cards
    .map(([label, value]) => `<article class="summary-card"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></article>`)
    .join("");
}

function renderSupport(container, records, options = {}) {
  const { mode = "all", countLabel = supportCountLabel, applyFilters = false } = options;
  const supportRecords = getSupportRecords(records, mode, applyFilters);
  countLabel.textContent = `${supportRecords.length} รายการ`;

  if (!supportRecords.length) {
    container.innerHTML = `<tr><td colspan="7"><div class="empty-state">ยังไม่มีคำขอ Flash Sale / คูปอง</div></td></tr>`;
    return;
  }

  container.innerHTML = supportRecords
    .map(
      (record) => `
        <tr class="clickable-row" data-open-support="true" data-record-id="${escapeHtml(record.id)}">
          <td data-label="วันที่ส่ง">
            <div class="table-primary">${formatDate(record.createdAt)}</div>
            <div class="table-muted">${new Date(record.createdAt).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" })}</div>
          </td>
          <td data-label="Creator / ประเภท">
            <div class="table-primary">${escapeHtml(record.payload.username || "-")}</div>
            <div class="table-muted">${escapeHtml(record.payload.requestType || "-")}</div>
          </td>
          <td data-label="รายละเอียดคำขอ">
            <div class="table-primary">${escapeHtml(record.payload.detail || "ไม่มีรายละเอียดเพิ่มเติม")}</div>
            <div class="table-muted">${escapeHtml(record.payload.adminNote || "")}</div>
          </td>
          <td data-label="อนุมัติ">
            <span class="badge ${escapeHtml(record.payload.approvalStatus || "pending")}">${approvalLabels[record.payload.approvalStatus || "pending"]}</span>
          </td>
          <td data-label="มูลค่า">
            <div class="table-primary">${formatMoney(record.payload.couponValue || 0)}</div>
          </td>
          <td data-label="ช่วงเวลา">
            <div class="table-muted">${escapeHtml(record.payload.requestStartDate || "-")} - ${escapeHtml(record.payload.requestEndDate || "-")}</div>
          </td>
          <td data-label="จัดการ">
            <button class="table-button" type="button" data-open-support="true">เปิด</button>
          </td>
        </tr>
      `,
    )
    .join("");
}

function closeModal() {
  adminModal.hidden = true;
  modalForm.innerHTML = "";
  modalForm.dataset.type = "";
  modalForm.dataset.recordId = "";
  modalForm.dataset.clipId = "";
}

function openClipModal(recordId, clipId) {
  const item = getClipItems(loadRecords()).find((clipItem) => clipItem.recordId === recordId && clipItem.clip.id === clipId);

  if (!item) {
    return;
  }

  const editable = canEditAdminData(getCurrentUser());
  const disabled = editable ? "" : "disabled";
  const videoUrl = safeUrl(item.clip.videoLink);
  modalKicker.textContent = "GEN CODE";
  modalTitle.textContent = `${item.username || "-"} · ${item.clip.genCode || "-"}`;
  modalForm.dataset.type = "clip";
  modalForm.dataset.recordId = recordId;
  modalForm.dataset.clipId = clipId;
  modalForm.innerHTML = `
    <div class="modal-info">
      <strong>${escapeHtml(item.campaign || "-")}</strong>
      <a href="${escapeHtml(videoUrl)}" target="_blank" rel="noreferrer">${escapeHtml(item.clip.videoLink || "-")}</a>
      <span class="table-muted">${escapeHtml(item.clip.status || "-")}</span>
    </div>
    <div class="modal-grid">
      <label class="field">
        <span>สถานะอนุมัติ</span>
        <select name="approvalStatus" ${disabled}>
          <option value="pending" ${item.clip.approvalStatus === "pending" ? "selected" : ""}>รอดำเนินการ</option>
          <option value="approved" ${item.clip.approvalStatus === "approved" ? "selected" : ""}>อนุมัติ</option>
          <option value="rejected" ${item.clip.approvalStatus === "rejected" ? "selected" : ""}>ไม่อนุมัติ</option>
        </select>
      </label>
      <label class="field">
        <span>สถานะจัดส่ง</span>
        <select name="shippingStatus" ${disabled}>
          <option value="not_sent" ${item.clip.shippingStatus === "not_sent" ? "selected" : ""}>ยังไม่ส่ง</option>
          <option value="sent" ${item.clip.shippingStatus === "sent" ? "selected" : ""}>จัดส่งแล้ว</option>
        </select>
      </label>
      <label class="field">
        <span>ยอดเงิน Gen Code</span>
        <input name="budgetAmount" type="number" min="0" step="1" value="${escapeHtml(item.clip.budgetAmount || "")}" ${disabled} />
      </label>
      <label class="field">
        <span>วันเริ่มต้น</span>
        <input name="campaignStartDate" type="date" value="${escapeHtml(item.clip.campaignStartDate || "")}" ${disabled} />
      </label>
      <label class="field">
        <span>วันสิ้นสุด</span>
        <input name="campaignEndDate" type="date" value="${escapeHtml(item.clip.campaignEndDate || "")}" ${disabled} />
      </label>
      <label class="field modal-full">
        <span>รายละเอียด</span>
        <textarea name="adminNote" ${disabled}>${escapeHtml(item.clip.adminNote || "")}</textarea>
      </label>
    </div>
    <div class="modal-actions">
      <button class="ghost-button" type="button" data-close-modal>ปิด</button>
      ${editable ? '<button class="primary-button" type="submit">บันทึก</button>' : ""}
    </div>
  `;
  adminModal.hidden = false;
}

function openSupportModal(recordId) {
  const record = loadRecords().find((item) => item.id === recordId && item.type === "support");

  if (!record) {
    return;
  }

  const payload = record.payload;
  const editable = canEditAdminData(getCurrentUser());
  const disabled = editable ? "" : "disabled";
  modalKicker.textContent = "FLASH SALE / COUPON";
  modalTitle.textContent = `${payload.username || "-"} · ${payload.requestType || "-"}`;
  modalForm.dataset.type = "support";
  modalForm.dataset.recordId = recordId;
  modalForm.dataset.clipId = "";
  modalForm.innerHTML = `
    <div class="modal-info">
      <strong>${escapeHtml(payload.detail || "ไม่มีรายละเอียดเพิ่มเติม")}</strong>
      <span class="table-muted">ส่งเมื่อ ${formatDate(record.createdAt)}</span>
    </div>
    <div class="modal-grid">
      <label class="field">
        <span>สถานะอนุมัติ</span>
        <select name="approvalStatus" ${disabled}>
          <option value="pending" ${(payload.approvalStatus || "pending") === "pending" ? "selected" : ""}>รอดำเนินการ</option>
          <option value="approved" ${payload.approvalStatus === "approved" ? "selected" : ""}>อนุมัติ</option>
          <option value="rejected" ${payload.approvalStatus === "rejected" ? "selected" : ""}>ไม่อนุมัติ</option>
        </select>
      </label>
      <label class="field">
        <span>มูลค่าคูปอง / Flash Sale</span>
        <input name="couponValue" type="number" min="0" step="1" value="${escapeHtml(payload.couponValue || "")}" ${disabled} />
      </label>
      <label class="field">
        <span>วันเริ่มต้น</span>
        <input name="requestStartDate" type="date" value="${escapeHtml(payload.requestStartDate || "")}" ${disabled} />
      </label>
      <label class="field">
        <span>วันสิ้นสุด</span>
        <input name="requestEndDate" type="date" value="${escapeHtml(payload.requestEndDate || "")}" ${disabled} />
      </label>
      <label class="field modal-full">
        <span>รายละเอียดแอดมิน</span>
        <textarea name="adminNote" ${disabled}>${escapeHtml(payload.adminNote || "")}</textarea>
      </label>
    </div>
    <div class="modal-actions">
      <button class="ghost-button" type="button" data-close-modal>ปิด</button>
      ${editable ? '<button class="primary-button" type="submit">บันทึก</button>' : ""}
    </div>
  `;
  adminModal.hidden = false;
}

function renderAdminMenu(user) {
  const allowedMenus = roleMenus[user.role] || ["dashboard"];

  if (!allowedMenus.includes(activeAdminMenu)) {
    activeAdminMenu = allowedMenus[0];
  }

  adminMenu.innerHTML = allowedMenus
    .map((menu) => `<button type="button" class="${menu === activeAdminMenu ? "active" : ""}" data-admin-menu="${menu}">${menuLabels[menu]}</button>`)
    .join("");
}

function switchAdminMenu(menu) {
  const user = getCurrentUser();

  if (!user || !canOpenMenu(user, menu)) {
    return;
  }

  activeAdminMenu = menu;
  renderAdminWorkspace(user);
}

function renderAdminWorkspace(user) {
  if (!user) {
    showAdmin();
    return;
  }

  renderAdminMenu(user);
  adminTitle.textContent = menuLabels[activeAdminMenu];
  adminUserline.textContent = `${user.username} · ${roleLabels[user.role]}`;

  adminScreens.forEach((screen) => {
    screen.classList.toggle("active", screen.dataset.adminScreen === activeAdminMenu);
  });

  const records = loadRecords();
  const allClips = getClipItems(records);
  const filteredClips = filterClipItems(allClips);
  const editable = canEditAdminData(user);

  if (activeAdminMenu === "approval" || canOpenMenu(user, "approval")) {
    const approvalItems = getApprovalItems(allClips);
    approvalCountLabel.textContent = `${approvalItems.length} รายการ`;
    renderClipRows(approvalClipRows, approvalItems, {
      editable,
      emptyText: "ไม่มีรายการ Gen Code ที่รออนุมัติ",
    });
    renderSupport(approvalSupportList, records, {
      mode: "approval",
      countLabel: approvalSupportCountLabel,
    });
  }

  renderSummary(filteredClips);
  renderSupportSummary(records);
  clipCountLabel.textContent = `${filteredClips.length} รายการ`;
  renderClipRows(adminClipRows, filteredClips, {
    editable,
    emptyText: "ยังไม่มีรายการที่ตรงกับตัวกรอง",
  });
  renderSupport(supportList, records, {
    mode: "all",
    countLabel: supportCountLabel,
    applyFilters: true,
  });

  if (user.role === "admin") {
    renderUsers(user);
  }
}

function renderUsers(currentUser) {
  const users = loadAdminUsers();

  userRows.innerHTML = users
    .map((user) => {
      const isCurrent = user.username === currentUser.username;
      const adminCount = users.filter((item) => item.role === "admin").length;
      const lockLastAdmin = user.role === "admin" && adminCount === 1;
      const deleteDisabled = isCurrent || lockLastAdmin ? "disabled" : "";
      const roleDisabled = lockLastAdmin ? "disabled" : "";

      return `
        <tr data-user-id="${escapeHtml(user.id)}">
          <td><div class="table-primary">${escapeHtml(user.username)}</div>${isCurrent ? '<div class="table-muted">กำลังใช้งาน</div>' : ""}</td>
          <td><input data-user-field="password" type="text" value="${escapeHtml(user.password)}" /></td>
          <td>
            <select data-user-field="role" ${roleDisabled}>
              <option value="admin" ${user.role === "admin" ? "selected" : ""}>admin</option>
              <option value="approver" ${user.role === "approver" ? "selected" : ""}>approver</option>
              <option value="viewer" ${user.role === "viewer" ? "selected" : ""}>viewer</option>
            </select>
          </td>
          <td><button class="table-button danger" type="button" data-delete-user="${escapeHtml(user.id)}" ${deleteDisabled}>ลบ</button></td>
        </tr>
      `;
    })
    .join("");
}

function updateUser(userId, key, value) {
  const users = loadAdminUsers();
  const user = users.find((item) => item.id === userId);

  if (!user) {
    return;
  }

  if (key === "role" && user.role === "admin" && users.filter((item) => item.role === "admin").length === 1 && value !== "admin") {
    return;
  }

  user[key] = value;
  saveAdminUsers(users);
  renderAdminWorkspace(getCurrentUser());
}

function deleteUser(userId) {
  const users = loadAdminUsers();
  const currentUser = getCurrentUser();
  const target = users.find((user) => user.id === userId);

  if (!target || target.username === currentUser?.username) {
    return;
  }

  if (target.role === "admin" && users.filter((user) => user.role === "admin").length === 1) {
    return;
  }

  saveAdminUsers(users.filter((user) => user.id !== userId));
  deleteUserFromSupabase(userId);
  renderAdminWorkspace(currentUser);
}

function handleClipFieldEvent(event) {
  const target = event.target;
  const row = target.closest("tr[data-record-id]");
  const field = target.dataset.field;

  if (!row || !field || target.disabled) {
    return;
  }

  updateClip(row.dataset.recordId, row.dataset.clipId, field, target.value);
}

tabs.forEach((tab) => {
  tab.addEventListener("click", () => switchTab(tab.dataset.tab));
});

addClipButton.addEventListener("click", addClip);
adminGear.addEventListener("click", showAdmin);
adminCloseLogin.addEventListener("click", showFront);
backToFrontButton.addEventListener("click", showFront);

adminLogoutButton.addEventListener("click", () => {
  clearSession();
  activeAdminMenu = "approval";
  showAdmin();
});

adminLogin.addEventListener("submit", (event) => {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  const username = data.get("username").trim();
  const password = data.get("password").trim();
  const user = loadAdminUsers().find((item) => item.username === username && item.password === password);

  if (!user) {
    loginError.hidden = false;
    return;
  }

  setSession(user);
  loginError.hidden = true;
  event.currentTarget.reset();
  activeAdminMenu = roleMenus[user.role][0];
  showAdmin();
});

adminMenu.addEventListener("click", (event) => {
  const button = event.target.closest("[data-admin-menu]");
  if (button) {
    switchAdminMenu(button.dataset.adminMenu);
  }
});

adminFilters.addEventListener("input", () => renderAdminWorkspace(getCurrentUser()));
adminFilters.addEventListener("change", () => renderAdminWorkspace(getCurrentUser()));

resetFiltersButton.addEventListener("click", () => {
  adminFilters.reset();
  renderAdminWorkspace(getCurrentUser());
});

[adminClipRows, approvalClipRows].forEach((container) => {
  container.addEventListener("click", (event) => {
    if (event.target.closest("a")) {
      return;
    }
    const row = event.target.closest("tr[data-record-id][data-clip-id]");
    if (row) {
      openClipModal(row.dataset.recordId, row.dataset.clipId);
    }
  });
  container.addEventListener("change", handleClipFieldEvent);
  container.addEventListener(
    "blur",
    (event) => {
      if (!event.target.matches("select")) {
        handleClipFieldEvent(event);
      }
    },
    true,
  );
});

[supportList, approvalSupportList].forEach((container) => {
  container.addEventListener("click", (event) => {
    const row = event.target.closest("tr[data-open-support][data-record-id]");
    if (row) {
      openSupportModal(row.dataset.recordId);
    }
  });
});

modalCloseButton.addEventListener("click", closeModal);

adminModal.addEventListener("click", (event) => {
  if (event.target === adminModal || event.target.closest("[data-close-modal]")) {
    closeModal();
  }
});

modalForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const user = getCurrentUser();

  if (!canEditAdminData(user)) {
    closeModal();
    return;
  }

  const data = new FormData(event.currentTarget);

  if (event.currentTarget.dataset.type === "clip") {
    const updates = {
      approvalStatus: data.get("approvalStatus"),
      shippingStatus: data.get("shippingStatus"),
      budgetAmount: data.get("budgetAmount").trim(),
      campaignStartDate: data.get("campaignStartDate"),
      campaignEndDate: data.get("campaignEndDate"),
      adminNote: data.get("adminNote").trim(),
    };
    Object.entries(updates).forEach(([key, value]) => {
      updateClip(event.currentTarget.dataset.recordId, event.currentTarget.dataset.clipId, key, value);
    });
  }

  if (event.currentTarget.dataset.type === "support") {
    updateSupport(event.currentTarget.dataset.recordId, {
      approvalStatus: data.get("approvalStatus"),
      couponValue: data.get("couponValue").trim(),
      requestStartDate: data.get("requestStartDate"),
      requestEndDate: data.get("requestEndDate"),
      adminNote: data.get("adminNote").trim(),
    });
  }

  closeModal();
});

brandLogo.addEventListener("error", showLogoFallback);

if (settingsLogoPreview) {
  settingsLogoPreview.addEventListener("error", () => {
    settingsLogoPreview.src = "";
    settingsLogoPreview.alt = "THE GOOD MILLION CO., LTD.";
  });
}

logoUpload.addEventListener("change", (event) => {
  const file = event.target.files?.[0];
  if (!file) return;

  if (!file.type.startsWith("image/")) {
    alert("กรุณาเลือกไฟล์รูปภาพเท่านั้น");
    event.target.value = "";
    return;
  }

  if (file.size > 1024 * 1024) {
    alert("กรุณาใช้ไฟล์โลโก้ขนาดไม่เกิน 1 MB");
    event.target.value = "";
    return;
  }

  const reader = new FileReader();
  reader.addEventListener("load", () => {
    saveCustomLogo(reader.result);
    event.target.value = "";
  });
  reader.readAsDataURL(file);
});

logoDeleteButton.addEventListener("click", deleteCustomLogo);

userForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const currentUser = getCurrentUser();
  if (currentUser?.role !== "admin") {
    return;
  }

  const data = new FormData(event.currentTarget);
  const username = data.get("username").trim();
  const password = data.get("password").trim();
  const role = data.get("role");
  const users = loadAdminUsers();

  if (!username || !password || users.some((user) => user.username === username)) {
    return;
  }

  users.push({
    id: createId("user"),
    username,
    password,
    role,
    createdAt: new Date().toISOString(),
  });
  saveAdminUsers(users);
  event.currentTarget.reset();
  renderAdminWorkspace(currentUser);
});

userRows.addEventListener("change", (event) => {
  const target = event.target;
  const row = target.closest("tr[data-user-id]");
  const field = target.dataset.userField;

  if (!row || !field || target.disabled) {
    return;
  }

  updateUser(row.dataset.userId, field, target.value.trim());
});

userRows.addEventListener(
  "blur",
  (event) => {
    const target = event.target;
    if (target.matches("select")) {
      return;
    }

    const row = target.closest("tr[data-user-id]");
    const field = target.dataset.userField;

    if (!row || !field || target.disabled) {
      return;
    }

    updateUser(row.dataset.userId, field, target.value.trim());
  },
  true,
);

userRows.addEventListener("click", (event) => {
  const button = event.target.closest("[data-delete-user]");
  if (button && !button.disabled) {
    deleteUser(button.dataset.deleteUser);
  }
});

exportApprovalButton.addEventListener("click", () => {
  const items = getApprovalItems(getClipItems(loadRecords()));
  exportClipItems("tgm-approval-items", "รายการรออนุมัติ", items);
});

exportDashboardButton.addEventListener("click", () => {
  const items = filterClipItems(getClipItems(loadRecords()));
  exportClipItems("tgm-dashboard-gen-code", "รายการ Gen Code รายคลิป", items);
});

exportSupportButton.addEventListener("click", exportSupportRecords);
exportSupportApprovalButton.addEventListener("click", exportSupportApprovalRecords);


document.querySelector("#gen-code-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const payload = collectGenCode(event.currentTarget);
  saveRecord("gen-code", payload);
  showResult();
  event.currentTarget.reset();
  clipList.innerHTML = "";
  addClip();
});

document.querySelector("#support-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const payload = collectSupport(event.currentTarget);
  saveRecord("support", payload);
  showResult();
  event.currentTarget.reset();
});

async function initializeApp() {
  await syncFromSupabase();
  renderLogo();
  loadAdminUsers();
  loadRecords();
  addClip();

  if (getCurrentUser() && !adminPanel.hidden) {
    renderAdminWorkspace(getCurrentUser());
  }
}

initializeApp();
