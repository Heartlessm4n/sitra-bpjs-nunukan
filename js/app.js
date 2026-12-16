const STORAGE_KEYS = {
  agenda: "sitra_bpjs_agenda_v1",
  presensi: "sitra_bpjs_presensi_v1",
  sidebarCollapsed: "sitra_bpjs_sidebar_collapsed_v1",
};

function loadList(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveList(key, list) {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch {
    // Abaikan jika storage tidak tersedia
  }
}

function getStatusBadgeClass(status) {
  const s = String(status || "").toLowerCase();
  if (s.includes("disetujui")) return "status-tag mendatang";
  if (s.includes("ditolak") || s.includes("konfirmasi ulang")) return "status-tag ditolak";
  return "status-tag";
}

const AppState = {
  agenda: loadList(STORAGE_KEYS.agenda),
  presensi: loadList(STORAGE_KEYS.presensi),
  activeTab: "tab-dashboard",
  search: "",
  kecamatan: "Semua",
  limit: 10,
};

function isMobileViewport() {
  return window.innerWidth <= 900;
}

function openAuthGateFromApp() {
  const gate = document.querySelector("[data-auth-gate]");
  const appLayout = document.querySelector(".app-layout");
  document.querySelectorAll("[data-account-popover]").forEach((p) => p.classList.remove("is-open"));
  if (gate) gate.style.display = "flex";
  if (appLayout) appLayout.style.display = "none";
}

function syncRoleVisibility(user) {
  const isAdmin = user?.role === "admin";

  document.querySelectorAll("[data-user-only]").forEach((el) => {
    if (el.classList.contains("tab-content")) {
      el.style.display = isAdmin ? "none" : "";
    } else {
      el.style.display = isAdmin ? "none" : "inline-flex";
    }
  });

  if (
    isAdmin &&
    (AppState.activeTab === "tab-pengajuan" ||
      AppState.activeTab === "tab-presensi" ||
      AppState.activeTab === "tab-notifikasi" ||
      AppState.activeTab === "tab-profil")
  ) {
    switchTab("tab-dashboard");
  }
}

function syncAccountMenuUI(user) {
  const isAdmin = user?.role === "admin";
  const displayName = user?.nama || user?.name || user?.email || "Tamu";
  const roleLabel = isAdmin ? "Administrator" : user ? "Pengguna Terdaftar" : "Mode Tamu";

  document.querySelectorAll("[data-account-avatar]").forEach((el) => {
    el.classList.toggle("is-admin", isAdmin);
    el.innerHTML = isAdmin
      ? '<i class="fa-solid fa-user-shield"></i>'
      : '<i class="fa-solid fa-user"></i>';
  });

  document.querySelectorAll("[data-account-role-label]").forEach((el) => {
    el.textContent = roleLabel;
  });

  document.querySelectorAll("[data-account-name-label]").forEach((el) => {
    el.textContent = displayName;
  });

  document.querySelectorAll("[data-mobile-login-btn]").forEach((btn) => {
    btn.style.display = user ? "none" : "inline-flex";
  });

  document.querySelectorAll("[data-logout-btn]").forEach((btn) => {
    const isPopoverBtn = btn.classList.contains("account-popover-action");
    btn.style.display = user ? (isPopoverBtn ? "flex" : "inline-flex") : "none";
  });

  syncRoleVisibility(user);
}

function initAccountMenu() {
  const toggles = document.querySelectorAll("[data-account-menu-toggle]");

  toggles.forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const container = btn.closest(".account-menu-anchor, .mobile-only-bar");
      const popover = container?.querySelector("[data-account-popover]");
      if (!popover) return;

      const willOpen = !popover.classList.contains("is-open");
      document.querySelectorAll("[data-account-popover]").forEach((p) => p.classList.remove("is-open"));
      popover.classList.toggle("is-open", willOpen);
      btn.setAttribute("aria-expanded", String(willOpen));
    });
  });

  document.querySelectorAll("[data-mobile-login-btn]").forEach((btn) => {
    btn.addEventListener("click", () => {
      openAuthGateFromApp();
    });
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest("[data-account-popover]") && !e.target.closest("[data-account-menu-toggle]")) {
      document.querySelectorAll("[data-account-popover]").forEach((p) => p.classList.remove("is-open"));
      document.querySelectorAll("[data-account-menu-toggle]").forEach((b) => b.setAttribute("aria-expanded", "false"));
    }
  });

  syncAccountMenuUI(window.AuthState?.user || null);
}

function setSidebarCollapsed(collapsed) {
  const layout = document.querySelector(".app-layout");
  if (!layout || isMobileViewport()) return;

  layout.classList.toggle("sidebar-collapsed", collapsed);
  layout.classList.toggle("sidebar-expanded", !collapsed);

  try {
    localStorage.setItem(STORAGE_KEYS.sidebarCollapsed, collapsed ? "1" : "0");
  } catch {
    // Abaikan jika storage diblokir
  }
}

function initSidebarToggle() {
  const layout = document.querySelector(".app-layout");
  const brandLogo = document.getElementById("brand-logo");

  let savedCollapsed = false;
  try {
    savedCollapsed = localStorage.getItem(STORAGE_KEYS.sidebarCollapsed) === "1";
  } catch {
    savedCollapsed = false;
  }

  if (!isMobileViewport()) {
    setSidebarCollapsed(savedCollapsed);
  }

  const toggleSidebar = () => {
    if (isMobileViewport()) return;
    const isCurrentlyCompact =
      layout?.classList.contains("sidebar-collapsed") ||
      !layout?.classList.contains("sidebar-expanded");
    setSidebarCollapsed(!isCurrentlyCompact);
  };

  brandLogo?.addEventListener("click", toggleSidebar);
  brandLogo?.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggleSidebar();
    }
  });

  window.addEventListener("resize", () => {
    if (isMobileViewport()) {
      layout?.classList.remove("sidebar-collapsed");
      layout?.classList.remove("sidebar-expanded");
      return;
    }
    let desktopCollapsed = false;
    try {
      desktopCollapsed = localStorage.getItem(STORAGE_KEYS.sidebarCollapsed) === "1";
    } catch {
      desktopCollapsed = false;
    }
    setSidebarCollapsed(desktopCollapsed);
  });
}

function initThemeToggle() {
  const themeButtons = document.querySelectorAll("[data-theme-toggle]");
  if (!themeButtons.length) return;

  const updateLabels = () => {
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    themeButtons.forEach((btn) => {
      const textEl = btn.querySelector(".theme-text");
      const iconEl = btn.querySelector(".theme-icon");
      if (textEl) textEl.textContent = isDark ? "Mode Terang" : "Mode Gelap";
      if (iconEl) {
        iconEl.classList.toggle("fa-sun", isDark);
        iconEl.classList.toggle("fa-moon", !isDark);
      }
    });
  };

  themeButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextTheme =
        document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", nextTheme);
      updateLabels();
    });
  });

  updateLabels();
}

function requiresProfileCompletion(user) {
  if (!user) return false;
  const role = String(user.role || "").toLowerCase();
  if (role === "admin" || role === "petugas") return false;
  return !user.profile_completed;
}

function setProfileEditMode(isEditing, isComplete) {
  const namaEl = document.getElementById("profil-nama");
  const jknEl = document.getElementById("profil-no-jkn");
  const hpEl = document.getElementById("profil-no-hp");
  const instansiEl = document.getElementById("profil-instansi");
  const kecEl = document.getElementById("profil-kecamatan");
  const saveBtn = document.getElementById("btn-save-profil");
  const editBtn = document.getElementById("btn-edit-profil");
  const cancelBtn = document.getElementById("btn-cancel-edit-profil");

  const locked = isComplete && !isEditing;
  [namaEl, jknEl, hpEl, instansiEl].forEach((el) => {
    if (el) el.readOnly = locked;
  });
  if (kecEl) kecEl.disabled = locked;

  if (saveBtn) saveBtn.style.display = locked ? "none" : "inline-flex";
  if (editBtn) editBtn.style.display = locked ? "inline-flex" : "none";
  if (cancelBtn) cancelBtn.style.display = isComplete && isEditing ? "inline-flex" : "none";
}

function populateProfileForm(user) {
  const namaEl = document.getElementById("profil-nama");
  const emailEl = document.getElementById("profil-email");
  const jknEl = document.getElementById("profil-no-jkn");
  const hpEl = document.getElementById("profil-no-hp");
  const instansiEl = document.getElementById("profil-instansi");
  const kecEl = document.getElementById("profil-kecamatan");
  const badgeEl = document.getElementById("profile-status-badge");
  const bannerEl = document.getElementById("profile-status-banner");

  if (namaEl) namaEl.value = user?.nama || "";
  if (emailEl) emailEl.value = user?.email || "";
  if (jknEl) jknEl.value = user?.no_jkn || "";
  if (hpEl) hpEl.value = user?.no_hp || "";
  if (instansiEl) instansiEl.value = user?.instansi || "";
  if (kecEl) kecEl.value = user?.kecamatan || "";

  const isComplete = Boolean(user?.profile_completed);
  setProfileEditMode(false, isComplete);

  if (badgeEl) {
    badgeEl.textContent = isComplete ? "Profil Lengkap" : "Belum Lengkap";
    badgeEl.className = isComplete ? "status-tag mendatang" : "status-tag";
  }
  if (bannerEl) {
    bannerEl.classList.toggle("is-complete", isComplete);
    bannerEl.classList.toggle("is-incomplete", !isComplete);
    bannerEl.innerHTML = isComplete
      ? '<i class="fa-solid fa-circle-check"></i><span>Data diri Anda sudah lengkap dan tersimpan.</span>'
      : '<i class="fa-solid fa-circle-info"></i><span>Selamat datang! Karena Anda baru masuk dengan Google, lengkapi data diri di bawah ini terlebih dahulu untuk membuka menu lainnya.</span>';
  }

  // Isi otomatis form presensi jika profil sudah lengkap
  if (isComplete) {
    const pJkn = document.getElementById("presensi-no-jkn");
    const pNama = document.getElementById("presensi-nama");
    const pInst = document.getElementById("presensi-instansi");
    const pHp = document.getElementById("presensi-hp");
    if (pJkn && !pJkn.value) pJkn.value = user.no_jkn || "";
    if (pNama && !pNama.value) pNama.value = user.nama || "";
    if (pInst && !pInst.value) pInst.value = user.instansi || "";
    if (pHp && !pHp.value) pHp.value = user.no_hp || "";
  }
}

function initProfileForm() {
  const form = document.getElementById("form-profil");
  const feedbackEl = document.getElementById("profil-feedback");
  const editBtn = document.getElementById("btn-edit-profil");
  const cancelBtn = document.getElementById("btn-cancel-edit-profil");
  if (!form) return;

  editBtn?.addEventListener("click", () => {
    if (feedbackEl) {
      feedbackEl.textContent = "";
      feedbackEl.className = "profile-feedback";
    }
    setProfileEditMode(true, Boolean(window.AuthState?.user?.profile_completed));
    document.getElementById("profil-nama")?.focus();
  });

  cancelBtn?.addEventListener("click", () => {
    if (feedbackEl) {
      feedbackEl.textContent = "";
      feedbackEl.className = "profile-feedback";
    }
    populateProfileForm(window.AuthState?.user);
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (feedbackEl) {
      feedbackEl.textContent = "";
      feedbackEl.className = "profile-feedback";
    }

    const payload = {
      nama: document.getElementById("profil-nama")?.value.trim() || "",
      no_jkn: document.getElementById("profil-no-jkn")?.value.trim() || "",
      no_hp: document.getElementById("profil-no-hp")?.value.trim() || "",
      instansi: document.getElementById("profil-instansi")?.value.trim() || "",
      kecamatan: document.getElementById("profil-kecamatan")?.value.trim() || "",
    };

    try {
      const { res, data } = await window.authFetch("api/profile.php", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        throw new Error(data.error || "Gagal menyimpan data diri");
      }

      if (window.AuthState) {
        window.AuthState.user = data.user || window.AuthState.user;
      }
      populateProfileForm(window.AuthState?.user);
      syncAccountMenuUI(window.AuthState?.user);
      document.dispatchEvent(new CustomEvent("sitra:auth-changed", { detail: window.AuthState?.user }));

      if (feedbackEl) {
        feedbackEl.textContent = data.message || "Data diri berhasil disimpan!";
        feedbackEl.className = "profile-feedback is-success";
      }
    } catch (err) {
      if (feedbackEl) {
        feedbackEl.textContent = err instanceof Error ? err.message : "Gagal menyimpan data diri";
        feedbackEl.className = "profile-feedback is-error";
      }
    }
  });
}

function switchTab(tabId) {
  const currentUser = window.AuthState?.user;
  const isAdmin = currentUser?.role === "admin";

  if (requiresProfileCompletion(currentUser) && tabId !== "tab-profil") {
    tabId = "tab-profil";
    const feedbackEl = document.getElementById("profil-feedback");
    if (feedbackEl) {
      feedbackEl.textContent = "Harap lengkapi dan simpan data diri Anda terlebih dahulu sebelum membuka menu lain.";
      feedbackEl.className = "profile-feedback is-error";
    }
  }

  if (tabId === "tab-admin-rekap" && !isAdmin) {
    tabId = "tab-dashboard";
  }

  if (
    (tabId === "tab-pengajuan" ||
      tabId === "tab-presensi" ||
      tabId === "tab-notifikasi" ||
      tabId === "tab-profil") &&
    isAdmin
  ) {
    tabId = "tab-dashboard";
  }

  AppState.activeTab = tabId;

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.getAttribute("data-tab") === tabId);
  });

  document.querySelectorAll(".tab-content").forEach((sec) => {
    sec.classList.toggle("active", sec.id === tabId);
  });

  if (tabId === "tab-admin-rekap") {
    renderAdminTables();
  }

  if (tabId === "tab-notifikasi") {
    renderBpjsNotifications();
  }

  if (isMobileViewport()) {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
}

function initTabs() {
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetTab = btn.getAttribute("data-tab");
      if (targetTab) switchTab(targetTab);
    });
  });

  document.getElementById("btn-header-bell")?.addEventListener("click", () => {
    switchTab("tab-notifikasi");
  });

  document.getElementById("btn-mobile-bell")?.addEventListener("click", () => {
    switchTab("tab-notifikasi");
  });
}

function setStatWithDenominator(elId, mainText, suffixText) {
  const el = document.getElementById(elId);
  if (!el) return;
  el.textContent = "";
  el.appendChild(document.createTextNode(`${mainText} `));
  if (suffixText) {
    const small = document.createElement("small");
    small.textContent = suffixText;
    el.appendChild(small);
  }
}

function renderDashboardStats() {
  const estimasiAgenda = AppState.agenda.reduce(
    (sum, item) => sum + (Number(item.jumlah) || 0),
    0
  );
  const totalPeserta = estimasiAgenda + AppState.presensi.length;

  const avgPaham =
    AppState.presensi.length > 0
      ? (
          AppState.presensi.reduce((sum, p) => sum + (Number(p.paham) || 0), 0) /
          AppState.presensi.length
        ).toFixed(1)
      : "0.0";

  const avgPuas =
    AppState.presensi.length > 0
      ? (
          AppState.presensi.reduce((sum, p) => sum + (Number(p.puas) || 0), 0) /
          AppState.presensi.length
        ).toFixed(1)
      : "0.0";

  setStatWithDenominator("stat-total-kegiatan", `${AppState.agenda.length} Acara`, "");
  setStatWithDenominator("stat-total-peserta", `${totalPeserta} Orang`, "");
  setStatWithDenominator("stat-skor-pemahaman", avgPaham, "/ 5.0");
  setStatWithDenominator("stat-skor-kepuasan", avgPuas, "/ 5.0");
}

function populateAgendaSelect() {
  const selectEl = document.getElementById("pilih-agenda-presensi");
  if (!selectEl) return;

  selectEl.textContent = "";
  if (AppState.agenda.length === 0) {
    const opt = document.createElement("option");
    opt.value = "";
    opt.textContent = "-- Belum ada agenda tersedia --";
    selectEl.appendChild(opt);
    return;
  }

  AppState.agenda.forEach((item) => {
    const opt = document.createElement("option");
    opt.value = String(item.id);
    opt.textContent = `${item.nama} — ${item.kecamatan} (${item.tanggal})`;
    selectEl.appendChild(opt);
  });
}

function openDetailModal(title, rows) {
  const modal = document.getElementById("modal-detail");
  const titleEl = document.getElementById("modal-title");
  const bodyEl = document.getElementById("modal-body");
  if (!modal || !titleEl || !bodyEl) return;

  titleEl.textContent = title;
  bodyEl.textContent = "";

  rows.forEach(([label, val]) => {
    const p = document.createElement("p");
    const strong = document.createElement("strong");
    strong.textContent = `${label}: `;
    p.appendChild(strong);
    p.appendChild(document.createTextNode(String(val)));
    bodyEl.appendChild(p);
  });

  modal.classList.remove("hidden");
}

function initModal() {
  const modal = document.getElementById("modal-detail");
  if (!modal) return;

  modal
    .querySelectorAll("[data-close-modal], .modal-overlay, .close-modal, .btn-close-modal")
    .forEach((btn) => {
      btn.addEventListener("click", () => modal.classList.add("hidden"));
    });
}

function renderBpjsNotifications() {
  const listEl = document.getElementById("daftar-notifikasi-bpjs");
  const badgeEl = document.getElementById("notif-unread-badge");
  const unreadItems = AppState.agenda.filter((item) => Number(item.is_read_user) === 0);
  const unreadCount = unreadItems.length;

  if (badgeEl) badgeEl.textContent = `${unreadCount}`;
  document.querySelectorAll("[data-notif-count-label]").forEach((el) => {
    el.textContent = String(unreadCount);
    el.classList.toggle("is-empty", unreadCount === 0);
  });

  if (!listEl) return;
  listEl.textContent = "";

  if (AppState.agenda.length === 0) {
    const p = document.createElement("p");
    p.className = "agenda-meta";
    p.textContent = "Belum ada notifikasi.";
    listEl.appendChild(p);
    return;
  }

  AppState.agenda.forEach((item) => {
    const isUnread = Number(item.is_read_user) === 0;
    const row = document.createElement("div");
    row.className = isUnread ? "notif-item is-unread" : "notif-item";

    const top = document.createElement("div");
    top.className = "flex-between";

    const title = document.createElement("strong");
    title.textContent = `${item.nama} — ${item.status_bpjs || "Menunggu Konfirmasi"}`;

    const statusSpan = document.createElement("span");
    statusSpan.className = isUnread
      ? "status-tag mendatang"
      : getStatusBadgeClass(item.status_bpjs);
    statusSpan.textContent = isUnread ? "Baru" : item.kecamatan;

    top.appendChild(title);
    top.appendChild(statusSpan);

    const desc = document.createElement("p");
    desc.className = "agenda-meta";
    desc.textContent = `${item.catatan_bpjs || "Pengajuan diterima oleh BPJS Kesehatan Kantor Kabupaten Nunukan."} (${item.tanggal})`;

    row.appendChild(top);
    row.appendChild(desc);

    row.addEventListener("click", async () => {
      if (isUnread) {
        item.is_read_user = 1;
        saveList(STORAGE_KEYS.agenda, AppState.agenda);
        renderBpjsNotifications();

        if (typeof window.authFetch === "function") {
          await window.authFetch("api/index.php", {
            method: "POST",
            body: JSON.stringify({ action: "mark_notif_read", id: item.id }),
          }).catch(() => null);
        }
      }

      openDetailModal(item.nama, [
        ["Status", item.status_bpjs || "Menunggu Konfirmasi"],
        ["Catatan", item.catatan_bpjs || "Pengajuan diterima oleh BPJS Kesehatan Kantor Kabupaten Nunukan."],
        ["Kecamatan", item.kecamatan],
        ["Tanggal", item.tanggal],
      ]);
    });

    listEl.appendChild(row);
  });
}

function initNotificationActions() {
  document.getElementById("btn-mark-all-read")?.addEventListener("click", async () => {
    AppState.agenda.forEach((item) => {
      item.is_read_user = 1;
    });
    saveList(STORAGE_KEYS.agenda, AppState.agenda);
    renderBpjsNotifications();

    if (typeof window.authFetch === "function") {
      await window.authFetch("api/index.php", {
        method: "POST",
        body: JSON.stringify({ action: "mark_notif_read" }),
      }).catch(() => null);
    }
  });
}

function renderCatalog() {
  const listEl = document.getElementById("daftar-kegiatan");
  const badgeEl = document.getElementById("total-badge");
  if (!listEl) return;

  const q = AppState.search.trim().toLowerCase();
  const filtered = AppState.agenda.filter((item) => {
    const matchKec = AppState.kecamatan === "Semua" || item.kecamatan === AppState.kecamatan;
    const matchText =
      !q ||
      String(item.nama).toLowerCase().includes(q) ||
      String(item.kecamatan).toLowerCase().includes(q) ||
      String(item.status_bpjs || "").toLowerCase().includes(q);
    return matchKec && matchText;
  });

  const shown = filtered.slice(0, AppState.limit);
  if (badgeEl) badgeEl.textContent = `${filtered.length} Acara`;

  listEl.textContent = "";
  if (shown.length === 0) {
    const emptyP = document.createElement("p");
    emptyP.className = "agenda-meta";
    emptyP.textContent = "Tidak ada agenda sosialisasi yang sesuai filter.";
    listEl.appendChild(emptyP);
    return;
  }

  shown.forEach((item) => {
    const card = document.createElement("article");
    card.className = "card";

    const topRow = document.createElement("div");
    topRow.className = "flex-between";

    const title = document.createElement("h4");
    title.textContent = item.nama;

    const tag = document.createElement("span");
    tag.className = getStatusBadgeClass(item.status_bpjs);
    tag.textContent = item.status_bpjs || item.kecamatan;

    topRow.appendChild(title);
    topRow.appendChild(tag);

    const meta = document.createElement("div");
    meta.className = "agenda-meta";
    meta.textContent = `${item.kecamatan} • Estimasi: ${item.jumlah} Peserta • Tanggal: ${item.tanggal}`;

    const note = document.createElement("p");
    note.className = "agenda-meta";
    note.textContent = item.catatan_bpjs || "Pengajuan diterima oleh BPJS Kesehatan Kantor Kabupaten Nunukan.";

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn-detail";
    btn.textContent = "Lihat Detail";
    btn.addEventListener("click", () => {
      openDetailModal(item.nama, [
        ["Instansi / Lokasi", item.nama],
        ["Kecamatan", item.kecamatan],
        ["Estimasi Peserta", `${item.jumlah} Orang`],
        ["Tanggal Pelaksanaan", item.tanggal],
        ["Kontak PIC Instansi", item.kontak_instansi || "-"],
        ["Status", item.status_bpjs || "Menunggu Konfirmasi"],
        ["Catatan", item.catatan_bpjs || "Pengajuan diterima oleh BPJS Kesehatan Kantor Kabupaten Nunukan."],
      ]);
    });

    card.appendChild(topRow);
    card.appendChild(meta);
    card.appendChild(note);
    card.appendChild(btn);
    listEl.appendChild(card);
  });
}

function downloadExcelCsv(filename, headers, rows) {
  const escapeCell = (val) => {
    const str = String(val ?? "").replace(/"/g, '""');
    return `"${str}"`;
  };

  const csvLines = [
    "sep=;",
    headers.map(escapeCell).join(";"),
    ...rows.map((row) => row.map(escapeCell).join(";")),
  ];

  const blob = new Blob(["\uFEFF" + csvLines.join("\r\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function initAdminExports() {
  const btnPengajuan = document.getElementById("btn-export-pengajuan");
  const btnPresensi = document.getElementById("btn-export-presensi");

  btnPengajuan?.addEventListener("click", () => {
    if (window.AuthState?.user?.role !== "admin") return;
    const today = new Date().toISOString().slice(0, 10);
    const headers = [
      "No",
      "Instansi / Agenda",
      "Kecamatan",
      "Estimasi Peserta",
      "Kontak Instansi",
      "Tanggal Pelaksanaan",
      "Status",
      "Catatan",
    ];
    const rows = AppState.agenda.map((item, idx) => [
      idx + 1,
      item.nama,
      item.kecamatan,
      item.jumlah,
      item.kontak_instansi ? `'${item.kontak_instansi}` : "-",
      item.tanggal,
      item.status_bpjs || "Menunggu Konfirmasi",
      item.catatan_bpjs || "",
    ]);
    downloadExcelCsv(`rekap-pengajuan-sitra-${today}.csv`, headers, rows);
  });

  btnPresensi?.addEventListener("click", () => {
    if (window.AuthState?.user?.role !== "admin") return;
    const today = new Date().toISOString().slice(0, 10);
    const headers = [
      "No",
      "Nama Peserta",
      "No. Kartu JKN",
      "Agenda Sosialisasi",
      "Asal Instansi",
      "No. WhatsApp / HP",
      "Skor Pemahaman (1-5)",
      "Skor Kepuasan (1-5)",
    ];
    const rows = AppState.presensi.map((p, idx) => [
      idx + 1,
      p.namaPeserta,
      `'${p.noJkn}`,
      p.agendaNama,
      p.instansi,
      p.noHp ? `'${p.noHp}` : "-",
      p.paham,
      p.puas,
    ]);
    downloadExcelCsv(`rekap-presensi-evaluasi-sitra-${today}.csv`, headers, rows);
  });
}

function renderAdminTables() {
  if (window.AuthState?.user?.role !== "admin") return;

  const pengajuanBody = document.getElementById("admin-rekap-pengajuan");
  const presensiBody = document.getElementById("admin-rekap-presensi");

  if (pengajuanBody) {
    pengajuanBody.textContent = "";
    if (AppState.agenda.length === 0) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 6;
      td.className = "agenda-meta";
      td.textContent = "Belum ada data pengajuan kegiatan.";
      tr.appendChild(td);
      pengajuanBody.appendChild(tr);
    } else {
      AppState.agenda.forEach((item) => {
        const tr = document.createElement("tr");

        const tdNama = document.createElement("td");
        tdNama.textContent = item.nama;

        const tdKec = document.createElement("td");
        tdKec.textContent = item.kecamatan;

        const tdJml = document.createElement("td");
        tdJml.textContent = `${item.jumlah} Orang`;

        const tdTgl = document.createElement("td");
        tdTgl.textContent = item.tanggal;

        const tdStatus = document.createElement("td");
        tdStatus.className = "admin-acc-cell";

        const statusSelect = document.createElement("select");
        statusSelect.className = "select-input admin-acc-select";
        ["Menunggu Konfirmasi", "Disetujui & Terjadwal", "Perlu Konfirmasi Ulang", "Ditolak"].forEach((st) => {
          const opt = document.createElement("option");
          opt.value = st;
          opt.textContent = st;
          if ((item.status_bpjs || "Menunggu Konfirmasi") === st) opt.selected = true;
          statusSelect.appendChild(opt);
        });

        const noteInput = document.createElement("input");
        noteInput.type = "text";
        noteInput.className = "select-input admin-acc-note";
        noteInput.value = item.catatan_bpjs || "Pengajuan disetujui & dijadwalkan oleh BPJS Kesehatan Kab. Nunukan.";
        noteInput.placeholder = "Catatan balasan...";

        const accBtn = document.createElement("button");
        accBtn.type = "button";
        accBtn.className = "btn-acc-compact";
        accBtn.textContent = "ACC";
        accBtn.addEventListener("click", async () => {
          const nextStatus = statusSelect.value;
          const nextNote = noteInput.value.trim();
          if (nextNote.length < 3) return;

          item.status_bpjs = nextStatus;
          item.catatan_bpjs = nextNote;
          item.is_read_user = 0;
          saveList(STORAGE_KEYS.agenda, AppState.agenda);

          if (typeof window.authFetch === "function") {
            await window.authFetch("api/index.php", {
              method: "POST",
              body: JSON.stringify({
                action: "update_status_bpjs",
                id: item.id,
                statusBpjs: nextStatus,
                catatanBpjs: nextNote,
              }),
            }).catch(() => null);
          }

          renderCatalog();
          renderBpjsNotifications();
          renderAdminTables();
          openDetailModal(item.nama, [
            ["Status", nextStatus],
            ["Catatan", nextNote],
          ]);
        });

        tdStatus.appendChild(statusSelect);
        tdStatus.appendChild(noteInput);
        tdStatus.appendChild(accBtn);

        const tdAksi = document.createElement("td");
        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "btn-sm-danger";
        delBtn.textContent = "Hapus";
        delBtn.addEventListener("click", async () => {
          if (typeof window.authFetch === "function") {
            await window.authFetch("api/index.php", {
              method: "POST",
              body: JSON.stringify({ action: "delete_agenda", id: item.id }),
            }).catch(() => null);
          }

          AppState.agenda = AppState.agenda.filter((a) => a.id !== item.id);
          saveList(STORAGE_KEYS.agenda, AppState.agenda);
          renderDashboardStats();
          populateAgendaSelect();
          renderCatalog();
          renderBpjsNotifications();
          renderAdminTables();
        });
        tdAksi.appendChild(delBtn);

        tr.appendChild(tdNama);
        tr.appendChild(tdKec);
        tr.appendChild(tdJml);
        tr.appendChild(tdTgl);
        tr.appendChild(tdStatus);
        tr.appendChild(tdAksi);
        pengajuanBody.appendChild(tr);
      });
    }
  }

  if (presensiBody) {
    presensiBody.textContent = "";
    if (AppState.presensi.length === 0) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 5;
      td.className = "agenda-meta";
      td.textContent = "Belum ada data presensi & evaluasi.";
      tr.appendChild(td);
      presensiBody.appendChild(tr);
    } else {
      AppState.presensi.forEach((p) => {
        const tr = document.createElement("tr");

        const tdNama = document.createElement("td");
        tdNama.textContent = p.namaPeserta;

        const tdJkn = document.createElement("td");
        tdJkn.textContent = p.noJkn;

        const tdAgenda = document.createElement("td");
        tdAgenda.textContent = p.agendaNama;

        const tdInstansi = document.createElement("td");
        tdInstansi.textContent = p.instansi;

        const tdSkor = document.createElement("td");
        tdSkor.textContent = `Paham ${p.paham}/5 • Puas ${p.puas}/5`;

        tr.appendChild(tdNama);
        tr.appendChild(tdJkn);
        tr.appendChild(tdAgenda);
        tr.appendChild(tdInstansi);
        tr.appendChild(tdSkor);
        presensiBody.appendChild(tr);
      });
    }
  }
}

function initForms() {
  const formPengajuan = document.getElementById("form-pengajuan");
  const statusPengajuan = document.getElementById("form-status");

  if (formPengajuan) {
    formPengajuan.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (statusPengajuan) statusPengajuan.textContent = "";

      const nama = document.getElementById("nama-instansi")?.value.trim() || "";
      const kecamatan = document.getElementById("lokasi-kecamatan")?.value.trim() || "";
      const jumlah = Number(document.getElementById("estimasi-peserta")?.value || 0);
      const tanggal = document.getElementById("tanggal-pengajuan")?.value || "";
      const kontakInstansi = document.getElementById("kontak-instansi")?.value.trim() || "";

      if (nama.length < 3 || !kecamatan || jumlah < 1 || !tanggal) {
        if (statusPengajuan) {
          statusPengajuan.textContent = "Lengkapi semua field pengajuan dengan benar.";
        }
        return;
      }

      const newItem = {
        id: Date.now(),
        nama,
        kecamatan,
        jumlah,
        kontak_instansi: kontakInstansi,
        tanggal,
        status_bpjs: "Menunggu Konfirmasi",
        catatan_bpjs: "Pengajuan diterima oleh BPJS Kesehatan Kantor Kabupaten Nunukan.",
        is_read_user: 1,
      };

      if (typeof window.authFetch === "function") {
        const res = await window.authFetch("api/index.php", {
          method: "POST",
          body: JSON.stringify({
            action: "create_agenda",
            nama,
            kecamatan,
            jumlah,
            kontakInstansi,
            tanggal,
          }),
        }).catch(() => null);

        if (res && res.ok) {
          const data = await res.json().catch(() => null);
          if (data?.id) newItem.id = Number(data.id);
        }
      }

      AppState.agenda.unshift(newItem);
      saveList(STORAGE_KEYS.agenda, AppState.agenda);
      formPengajuan.reset();
      renderDashboardStats();
      populateAgendaSelect();
      renderCatalog();
      renderBpjsNotifications();
      renderAdminTables();

      if (statusPengajuan) {
        statusPengajuan.textContent = "Pengajuan kegiatan berhasil dikirim.";
      }
    });
  }

  const formPresensi = document.getElementById("form-presensi");
  if (formPresensi) {
    formPresensi.addEventListener("submit", async (e) => {
      e.preventDefault();

      const agendaSelect = document.getElementById("pilih-agenda-presensi");
      const selectedId = Number(agendaSelect?.value || 0);
      const agendaObj = AppState.agenda.find((a) => a.id === selectedId);
      const noJkn = document.getElementById("no-jkn")?.value.trim() || "";
      const namaPeserta = document.getElementById("nama-peserta")?.value.trim() || "";
      const instansi = document.getElementById("asal-instansi")?.value.trim() || "";
      const noHp = document.getElementById("no-hp")?.value.trim() || "";
      const paham = Number(document.getElementById("skor-pemahaman")?.value || 4);
      const puas = Number(document.getElementById("skor-kepuasan")?.value || 5);

      if (!noJkn || !namaPeserta || !instansi || !noHp) return;

      const record = {
        id: Date.now(),
        agendaNama: agendaObj ? agendaObj.nama : "Agenda Sosialisasi",
        noJkn,
        namaPeserta,
        instansi,
        noHp,
        paham,
        puas,
      };

      if (typeof window.authFetch === "function") {
        const res = await window.authFetch("api/index.php", {
          method: "POST",
          body: JSON.stringify({ action: "create_presensi", ...record }),
        }).catch(() => null);

        if (res && res.ok) {
          const data = await res.json().catch(() => null);
          if (data?.id) record.id = Number(data.id);
        }
      }

      AppState.presensi.unshift(record);
      saveList(STORAGE_KEYS.presensi, AppState.presensi);
      formPresensi.reset();
      populateAgendaSelect();
      renderDashboardStats();
      renderAdminTables();
      openDetailModal("Presensi & Evaluasi Tersimpan", [
        ["Nama Peserta", namaPeserta],
        ["No. Kartu JKN", noJkn],
        ["Agenda", record.agendaNama],
        ["Skor Paham / Puas", `${paham}/5 • ${puas}/5`],
      ]);
    });
  }
}

function initFilters() {
  const searchInput = document.getElementById("search-input-kegiatan");
  const kecSelect = document.getElementById("filter-kecamatan-select");
  const limitSelect = document.getElementById("limit-select");

  searchInput?.addEventListener("input", (e) => {
    AppState.search = e.target.value || "";
    renderCatalog();
  });

  kecSelect?.addEventListener("change", (e) => {
    AppState.kecamatan = e.target.value || "Semua";
    renderCatalog();
  });

  limitSelect?.addEventListener("change", (e) => {
    AppState.limit = Number(e.target.value) || 10;
    renderCatalog();
  });
}

async function syncInitialDataFromApi() {
  try {
    const res = await fetch("api/index.php", { credentials: "same-origin" });
    if (!res.ok) return;
    const payload = await res.json();
    if (Array.isArray(payload.agenda)) {
      AppState.agenda = payload.agenda;
      saveList(STORAGE_KEYS.agenda, AppState.agenda);
    }
    if (Array.isArray(payload.presensi)) {
      AppState.presensi = payload.presensi;
      saveList(STORAGE_KEYS.presensi, AppState.presensi);
    }
    renderDashboardStats();
    populateAgendaSelect();
    renderCatalog();
    renderBpjsNotifications();
    if (window.AuthState?.user?.role === "admin") {
      renderAdminTables();
    }
  } catch {
    // Tetap gunakan cache lokal jika endpoint belum merespons
  }
}

document.addEventListener("DOMContentLoaded", () => {
  initSidebarToggle();
  initAccountMenu();
  initThemeToggle();
  initTabs();
  initModal();
  initForms();
  initProfileForm();
  initFilters();
  initAdminExports();
  initNotificationActions();
  renderDashboardStats();
  populateAgendaSelect();
  renderCatalog();
  renderBpjsNotifications();
  syncInitialDataFromApi();
});

document.addEventListener("sitra:auth-changed", (e) => {
  const user = e.detail;
  syncRoleVisibility(user);
  syncAccountMenuUI(user);
  populateProfileForm(user);
  renderBpjsNotifications();
  if (!user) {
    switchTab("tab-dashboard");
    return;
  }
  if (requiresProfileCompletion(user)) {
    switchTab("tab-profil");
    return;
  }
  if (user.role === "admin") {
    renderAdminTables();
  }
});