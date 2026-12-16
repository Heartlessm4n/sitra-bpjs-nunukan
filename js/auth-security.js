// js/auth-security.js
const GOOGLE_CLIENT_ID = "736068599753-f668p9g2rubfkj7lkotkq25gf24utr7p.apps.googleusercontent.com";

const AuthState = {
  user: null,
  csrfToken: null,
};
window.AuthState = AuthState;

function setAuthGateMode(mode = "visitor") {
  const visitorPanel = document.querySelector("[data-auth-panel='visitor']");
  const adminPanel = document.querySelector("[data-auth-panel='admin']");
  const tabVisitor = document.querySelector("[data-auth-mode='visitor']");
  const tabAdmin = document.querySelector("[data-auth-mode='admin']");
  const loginErr = document.querySelector("[data-login-error]");
  const googleErr = document.querySelector("[data-google-error]");

  if (loginErr) loginErr.textContent = "";
  if (googleErr) googleErr.textContent = "";

  const isAdminMode = mode === "admin";
  if (visitorPanel) visitorPanel.style.display = isAdminMode ? "none" : "";
  if (adminPanel) adminPanel.style.display = isAdminMode ? "" : "none";

  if (tabVisitor) tabVisitor.classList.toggle("is-active", !isAdminMode);
  if (tabAdmin) tabAdmin.classList.toggle("is-active", isAdminMode);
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

async function loginWithGoogleCredential(credential) {
  const res = await fetch("api/google-login.php", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ credential }),
  });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.error || `Gagal masuk dengan Google (HTTP ${res.status})`);
  }

  AuthState.user = data.user || null;
  if (typeof data.csrf_token === "string" && data.csrf_token !== "") {
    AuthState.csrfToken = data.csrf_token;
  }

  renderAuthUI();
  document.dispatchEvent(new CustomEvent("sitra:auth-changed", { detail: AuthState.user }));
  return AuthState.user;
}

function initGoogleSignIn(attempt = 0) {
  const container = document.getElementById("google-signin-btn");
  const googleErrEl = document.querySelector("[data-google-error]");
  if (!container) return;

  const googleAccounts = window.google?.accounts?.id;
  if (!googleAccounts) {
    if (attempt < 25) {
      setTimeout(() => initGoogleSignIn(attempt + 1), 200);
    } else if (googleErrEl) {
      googleErrEl.textContent = "Layanan Google Sign-In gagal dimuat. Periksa koneksi internet Anda.";
    }
    return;
  }

  googleAccounts.initialize({
    client_id: GOOGLE_CLIENT_ID,
    callback: async (response) => {
      if (googleErrEl) googleErrEl.textContent = "";
      try {
        if (!response || !response.credential) {
          throw new Error("Kredensial Google tidak diterima");
        }
        await loginWithGoogleCredential(response.credential);
      } catch (err) {
        if (googleErrEl) {
          googleErrEl.textContent = err instanceof Error ? err.message : "Gagal masuk dengan Google";
        }
      }
    },
  });

  container.innerHTML = "";
  googleAccounts.renderButton(container, {
    theme: "outline",
    size: "large",
    text: "signin_with",
    shape: "pill",
    locale: "id",
    width: 300,
  });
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
  setAuthGateMode("visitor");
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
  const loginForm = document.querySelector("[data-login-form]");
  const loginErrorEl = document.querySelector("[data-login-error]");
  const isAdminPage = Boolean(document.querySelector("[data-admin-gate]"));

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
        if (isAdminPage) {
          window.location.href = "index.html";
        }
      } catch (err) {
        if (loginErrorEl) {
          loginErrorEl.textContent = err instanceof Error ? err.message : "Gagal masuk";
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
  const isAdminPage = Boolean(document.querySelector("[data-admin-gate]"));
  bindAuthEvents();

  if (!isAdminPage) {
    initGoogleSignIn();
  }

  const user = await fetchMe();
  if (isAdminPage && user && ["admin", "petugas"].includes(String(user.role || "").toLowerCase())) {
    window.location.href = "index.html";
  }
});