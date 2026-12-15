// js/auth-security.js
const AuthState = {
  user: null,
  csrfToken: null,
};
window.AuthState = AuthState;

function setAuthGateMode(mode = "login") {
  const loginPanel = document.querySelector("[data-auth-panel='login']");
  const registerPanel = document.querySelector("[data-auth-panel='register']");
  const tabLogin = document.querySelector("[data-auth-mode='login']");
  const tabRegister = document.querySelector("[data-auth-mode='register']");
  const loginErr = document.querySelector("[data-login-error]");
  const regErr = document.querySelector("[data-register-error]");
  const regOk = document.querySelector("[data-register-success]");

  if (loginErr) loginErr.textContent = "";
  if (regErr) regErr.textContent = "";
  if (regOk) regOk.textContent = "";

  const isRegister = mode === "register";
  if (loginPanel) loginPanel.style.display = isRegister ? "none" : "";
  if (registerPanel) registerPanel.style.display = isRegister ? "" : "none";

  if (tabLogin) tabLogin.classList.toggle("is-active", !isRegister);
  if (tabRegister) tabRegister.classList.toggle("is-active", isRegister);
}

function isAdminUser() {
  return Boolean(
    AuthState.user && String(AuthState.user.role || "").toLowerCase() === "admin"
  );
}

function isLoggedInUser() {
  return Boolean(AuthState.user);
}

async function fetchMe() {
  const res = await fetch("api/me.php", {
    method: "GET",
    credentials: "same-origin",
  });
  const data = await res.json().catch(() => ({}));

  if (typeof data.csrf_token === "string" && data.csrf_token !== "") {
    AuthState.csrfToken = data.csrf_token;
  }

  AuthState.user = res.ok && data.user ? data.user : null;
  renderAuthUI();
  document.dispatchEvent(new CustomEvent("sitra:auth-changed", { detail: AuthState.user }));
  return AuthState.user;
}

async function loginUser(email, password) {
  const res = await fetch("api/login.php", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.error || "Email atau password salah");
  }

  AuthState.user = data.user || null;
  if (typeof data.csrf_token === "string" && data.csrf_token !== "") {
    AuthState.csrfToken = data.csrf_token;
  }

  renderAuthUI();
  document.dispatchEvent(new CustomEvent("sitra:auth-changed", { detail: AuthState.user }));
  return AuthState.user;
}

async function registerUser(nama, email, password) {
  const res = await fetch("api/register.php", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nama, email, password }),
  });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.error || "Pendaftaran gagal");
  }

  return data;
}

async function logoutUser() {
  if (!AuthState.csrfToken) {
    await fetchMe();
  }

  const res = await fetch("api/logout.php", {
    method: "POST",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      "X-CSRF-Token": AuthState.csrfToken || "",
    },
    body: JSON.stringify({}),
  });
  const data = await res.json().catch(() => ({}));

  AuthState.user = null;
  AuthState.csrfToken = null;
  setAuthGateMode("login");
  renderAuthUI();
  document.dispatchEvent(new CustomEvent("sitra:auth-changed", { detail: null }));

  if (!res.ok) {
    throw new Error(data.error || "Logout gagal");
  }

  await fetchMe();
}

async function authFetch(url, options = {}) {
  const method = (options.method || "GET").toUpperCase();
  const headers = new Headers(options.headers || {});

  if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
    if (!AuthState.csrfToken) {
      await fetchMe();
    }
    if (AuthState.csrfToken) {
      headers.set("X-CSRF-Token", AuthState.csrfToken);
    }
    if (!headers.has("Content-Type") && options.body && !(options.body instanceof FormData)) {
      headers.set("Content-Type", "application/json");
    }
  }

  const res = await fetch(url, {
    ...options,
    method,
    headers,
    credentials: "same-origin",
  });

  const data = await res.json().catch(() => ({}));
  if (typeof data.csrf_token === "string" && data.csrf_token !== "") {
    AuthState.csrfToken = data.csrf_token;
  }

  if (res.status === 401) {
    AuthState.user = null;
    renderAuthUI();
    document.dispatchEvent(new CustomEvent("sitra:auth-changed", { detail: null }));
  }

  return { res, data };
}
window.authFetch = authFetch;

function renderAuthUI() {
  const isLoggedIn = isLoggedInUser();
  const isAdmin = isAdminUser();

  const gateEl = document.querySelector("[data-auth-gate]");
  const appLayoutEl = document.querySelector(".app-layout");
  const badgeEls = document.querySelectorAll("[data-auth-badge]");
  const logoutBtns = document.querySelectorAll("[data-logout-btn]");

  if (gateEl) {
    gateEl.style.display = isLoggedIn ? "none" : "";
  }

  if (appLayoutEl) {
    appLayoutEl.style.display = isLoggedIn ? "" : "none";
  }

  badgeEls.forEach((badgeEl) => {
    badgeEl.textContent = isLoggedIn
      ? `${AuthState.user.nama} (${AuthState.user.role})`
      : "Belum login";
  });

  logoutBtns.forEach((btn) => {
    btn.style.display = isLoggedIn ? "" : "none";
  });

  document.querySelectorAll("[data-requires-admin]").forEach((el) => {
    if (el.tagName === "SECTION" || el.tagName === "BUTTON" || el.classList.contains("admin-only-block")) {
      el.style.display = isAdmin ? "" : "none";
    }
    if ("disabled" in el) {
      el.disabled = !isAdmin;
    }
    el.setAttribute("aria-disabled", String(!isAdmin));
  });

  document.querySelectorAll("[data-requires-user]").forEach((el) => {
    if ("disabled" in el) {
      el.disabled = !isLoggedIn;
    }
    el.setAttribute("aria-disabled", String(!isLoggedIn));
  });
}

function bindAuthEvents() {
  document.querySelectorAll("[data-auth-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      setAuthGateMode(btn.getAttribute("data-auth-mode") || "login");
    });
  });

  const loginForm = document.querySelector("[data-login-form]");
  const loginErrorEl = document.querySelector("[data-login-error]");
  const regSuccessEl = document.querySelector("[data-register-success]");

  if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (loginErrorEl) loginErrorEl.textContent = "";

      const formData = new FormData(loginForm);
      const email = String(formData.get("email") || "").trim();
      const password = String(formData.get("password") || "");

      try {
        await loginUser(email, password);
        loginForm.reset();
      } catch (err) {
        if (loginErrorEl) {
          loginErrorEl.textContent = err instanceof Error ? err.message : "Gagal masuk";
        }
      }
    });
  }

  const registerForm = document.querySelector("[data-register-form]");
  const registerErrorEl = document.querySelector("[data-register-error]");

  if (registerForm) {
    registerForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (registerErrorEl) registerErrorEl.textContent = "";
      if (regSuccessEl) regSuccessEl.textContent = "";

      const formData = new FormData(registerForm);
      const nama = String(formData.get("nama") || "").trim();
      const email = String(formData.get("email") || "").trim();
      const password = String(formData.get("password") || "");

      try {
        const resData = await registerUser(nama, email, password);
        registerForm.reset();
        setAuthGateMode("login");
        if (regSuccessEl) {
          regSuccessEl.textContent =
            resData.message || "Akun berhasil dibuat. Silakan login.";
        }
        const loginEmailInput = loginForm?.querySelector('input[name="email"]');
        if (loginEmailInput) {
          loginEmailInput.value = email;
        }
      } catch (err) {
        if (registerErrorEl) {
          registerErrorEl.textContent = err instanceof Error ? err.message : "Gagal mendaftar";
        }
      }
    });
  }

  document.querySelectorAll("[data-logout-btn]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      try {
        await logoutUser();
      } catch (err) {
        if (loginErrorEl) {
          loginErrorEl.textContent = err instanceof Error ? err.message : "Gagal keluar";
        }
      }
    });
  });
}

document.addEventListener("DOMContentLoaded", async () => {
  setAuthGateMode("login");
  bindAuthEvents();
  await fetchMe();
});