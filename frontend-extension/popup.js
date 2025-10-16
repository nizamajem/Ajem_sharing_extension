const loginBtn = document.getElementById('loginBtn');
const seatBtn = document.getElementById('seatBtn');
const backendInput = document.getElementById('backendUrl');
const orgInput = document.getElementById('orgId');
const tokenInfo = document.getElementById('tokenInfo');
const statusEl = document.getElementById('status');

const credentialForm = document.getElementById('credentialForm');
const emailInput = document.getElementById('emailInput');
const cookieInput = document.getElementById('cookieInput');
const passwordInput = document.getElementById('passwordInput');
const successPanel = document.getElementById('successPanel');
const summaryEmail = document.getElementById('summaryEmail');
const summaryCookies = document.getElementById('summaryCookies');
const summaryOrg = document.getElementById('summaryOrg');
const summaryPassword = document.getElementById('summaryPassword');
const proBadge = document.getElementById('proBadge');
const accessCard = document.getElementById('accessCard');
const openPortalBtn = document.getElementById('openPortalBtn');

const EXTENSION_ORIGIN = `chrome-extension://${chrome.runtime.id}`;
let currentBackendOrigin = null;
let defaultsCache = null;

loginBtn?.addEventListener('click', () => startOAuth().catch((err) => showError(err)));
seatBtn?.addEventListener('click', () => requestSeat().catch((err) => showError(err)));
credentialForm?.addEventListener('submit', (event) => {
  event.preventDefault();
  verifyCredentials().catch((err) => showError(err));
});
window.addEventListener('message', handleMessage);
[emailInput, cookieInput, passwordInput, orgInput].forEach((field) =>
  field?.addEventListener('input', () => {
    resetSuccessState();
    persistCredentialDraft();
  }),
);

openPortalBtn?.addEventListener('click', () => {
  const profile = enrichProfile({
    email: emailInput?.value?.trim() ?? '',
    cookies: cookieInput?.value?.trim() ?? '',
    password: passwordInput?.value?.trim() ?? '',
    organizationId: orgInput?.value?.trim() ?? '',
  });
  notifyProPortal(profile).catch((error) => showError(error));
});

document.addEventListener('DOMContentLoaded', () => {
  restoreSettings();
  restoreCredentials();
});

async function getExtensionDefaults() {
  if (defaultsCache) {
    return defaultsCache;
  }
  try {
    const url = chrome.runtime.getURL('config.json');
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to load config: ${response.status}`);
    }
    defaultsCache = await response.json();
    return defaultsCache;
  } catch (error) {
    console.warn('Extension defaults not loaded, falling back to local values.', error);
    defaultsCache = {};
    return defaultsCache;
  }
}

async function restoreSettings() {
  const defaults = await getExtensionDefaults();
  const fallbackBackend = typeof defaults.defaultBackendUrl === 'string' ? defaults.defaultBackendUrl : 'http://localhost:3000';

  const [{ backendUrl = '', orgId = '' }, state] = await Promise.all([
    chrome.storage.local.get(['backendUrl', 'orgId']),
    chrome.runtime.sendMessage({ type: 'get-state' }).catch(() => null),
  ]);

  const initialBackend = backendUrl || fallbackBackend;
  backendInput.value = initialBackend;
  orgInput.value = orgId;
  currentBackendOrigin = safeOrigin(initialBackend);
  if (!backendUrl) {
    await chrome.storage.local.set({ backendUrl: initialBackend, orgId });
  }
  updateTokenState(state);
}

async function restoreCredentials() {
  if (!emailInput || !cookieInput || !passwordInput) {
    return;
  }

  const { credentialProfile } = await chrome.storage.local.get('credentialProfile');
  if (!credentialProfile) {
    return;
  }

  emailInput.value = credentialProfile.email ?? '';
  cookieInput.value = credentialProfile.cookies ?? '';
  passwordInput.value = credentialProfile.password ?? '';
  if (orgInput) {
    orgInput.value = credentialProfile.organizationId ?? orgInput.value ?? '';
  }

  if (credentialProfile.unlocked) {
    showProSuccess(credentialProfile, { skipPersist: true, silentStatus: true, skipPortal: true });
  }
}

function updateTokenState(state) {
  if (!state?.token) {
    tokenInfo.textContent = 'Ephemeral token not yet issued.';
    seatBtn.disabled = true;
    return;
  }

  const expiresAt = state.expiresAt ? new Date(state.expiresAt) : null;
  const expiryText = expiresAt ? expiresAt.toLocaleTimeString() : 'unknown';
  tokenInfo.textContent = `Token: ${state.token}\nExpires at: ${expiryText}`;
  seatBtn.disabled = false;
}

async function startOAuth() {
  const backendUrl = backendInput.value.trim().replace(/\/$/, '');
  const orgId = orgInput.value.trim();
  if (!backendUrl) {
    showError('Backend URL is required.');
    return;
  }
  await chrome.storage.local.set({ backendUrl, orgId });
  currentBackendOrigin = safeOrigin(backendUrl);

  const response = await fetch(`${backendUrl}/oauth/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      provider: 'mock',
      redirectUri: `${backendUrl}/oauth/callback`,
      extensionRedirectUri: EXTENSION_ORIGIN,
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`OAuth start failed: ${response.status} ${errorBody}`);
  }

  const data = await response.json();
  showStatus('OAuth flow started. Complete the login in the opened window.');
  window.open(data.authorizationUrl, 'oauth-pkce', 'width=420,height=640');
}

async function requestSeat() {
  const backendUrl = backendInput.value.trim().replace(/\/$/, '');
  const orgId = orgInput.value.trim();
  if (!backendUrl || !orgId) {
    showError('Backend URL and Organization ID are required.');
    return;
  }

  const state = await chrome.runtime.sendMessage({ type: 'get-state' }).catch(() => null);
  if (!state?.token) {
    showError('Login required before requesting a seat.');
    return;
  }

  const response = await fetch(`${backendUrl}/orgs/${orgId}/seat/request`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${state.token}`,
    },
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Seat request failed: ${response.status} ${errorBody}`);
  }

  const result = await response.json();
  if (result.ephemeralToken) {
    await persistToken(result.ephemeralToken, result.expiresIn);
  }

  const message = result.waitlisted
    ? 'Added to waitlist. No seats currently available.'
    : `Seat granted. Seat ID: ${result.seatId}`;
  showStatus(message, false);
}

async function persistToken(token, expiresInSeconds) {
  const expiresAt = Date.now() + (expiresInSeconds ?? 0) * 1000;
  await chrome.runtime.sendMessage({ type: 'set-state', data: { token, expiresAt } });
  updateTokenState({ token, expiresAt });
}

function handleMessage(event) {
  if (!currentBackendOrigin || event.origin !== currentBackendOrigin) {
    return;
  }
  const data = event.data;
  if (!data || data.type !== 'ephemeral_token') {
    return;
  }
  persistToken(data.token, data.expiresIn ?? 0).catch((err) => showError(err));
  showStatus('Ephemeral token received from backend.');
}

function safeOrigin(url) {
  try {
    return new URL(url).origin;
  } catch (error) {
    return null;
  }
}

function detectProfileId(email) {
  const normalised = (email ?? '').toLowerCase();
  if (normalised.includes('owner.pro')) {
    return 'owner-pro-access';
  }
  if (normalised.includes('member.ready')) {
    return 'member-seat-ready';
  }
  if (normalised.includes('waitlist')) {
    return 'member-waitlist-explorer';
  }
  return 'manual-entry';
}

function profileLabelFor(profileId) {
  switch (profileId) {
    case 'owner-pro-access':
      return 'Owner Pro Access';
    case 'member-seat-ready':
      return 'Member Seat Ready';
    case 'member-waitlist-explorer':
      return 'Member Waitlist Explorer';
    default:
      return 'Custom Pro Combo';
  }
}

function enrichProfile(profile) {
  const organizationId = profile.organizationId ?? orgInput?.value?.trim() ?? '';
  const backendUrl = backendInput?.value?.trim().replace(/\/$/, '') ?? '';
  const profileId = profile.profileId ?? detectProfileId(profile.email);
  const persona = profile.persona ?? profileLabelFor(profileId);
  return {
    ...profile,
    organizationId,
    backendUrl,
    profileId,
    persona,
  };
}

async function notifyProPortal(profile) {
  try {
    const defaults = await getExtensionDefaults();
    const portalUrl = defaults?.proPortalUrl;
    if (!portalUrl) {
      showStatus('Konfigurasi portal belum diatur. Update proPortalUrl di config.json.', true);
      return;
    }

    let targetUrl;
    try {
      targetUrl = new URL(portalUrl);
    } catch (error) {
      targetUrl = new URL(portalUrl, window.location.href);
    }

    if (profile.profileId) targetUrl.searchParams.set('profileId', profile.profileId);
    if (profile.persona) targetUrl.searchParams.set('persona', profile.persona);
    if (profile.email) targetUrl.searchParams.set('email', profile.email);
    if (profile.organizationId) targetUrl.searchParams.set('organizationId', profile.organizationId);
    if (profile.backendUrl) targetUrl.searchParams.set('backendUrl', profile.backendUrl);

    const opened = window.open(targetUrl.toString(), '_blank');
    if (!opened) {
      showStatus('Tab portal diblokir oleh browser. Izinkan pop-up untuk extension.', true);
      return;
    }

    const payload = {
      type: 'ajem-pro-payload',
      payload: {
        profileId: profile.profileId,
        persona: profile.persona,
        email: profile.email,
        password: profile.password,
        cookies: profile.cookies,
        organizationId: profile.organizationId,
        backendUrl: profile.backendUrl,
        timestamp: Date.now(),
      },
    };

    const post = () => {
      try {
        opened.postMessage(payload, '*');
      } catch (error) {
        console.warn('Unable to post message to portal window', error);
      }
    };

    post();
    const interval = setInterval(post, 500);
    setTimeout(() => clearInterval(interval), 2500);
  } catch (error) {
    console.warn('Failed to open pro portal', error);
  }
}

async function verifyCredentials() {
  if (!emailInput || !cookieInput || !passwordInput || !orgInput) {
    return;
  }

  clearValidation();

  const email = emailInput.value.trim();
  const cookies = cookieInput.value.trim();
  const password = passwordInput.value.trim();
  const organizationId = orgInput.value.trim();

  const errors = [];
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.push('Gunakan format email yang valid.');
    emailInput.classList.add('input-error');
  }

  if (!cookies || !/\w+=/.test(cookies)) {
    errors.push('Masukkan cookies terdaftar dengan format key=value.');
    cookieInput.classList.add('input-error');
  }

  if (!password || password.length < 8) {
    errors.push('Password Pro minimal 8 karakter.');
    passwordInput.classList.add('input-error');
  }

  if (!organizationId) {
    errors.push('Isi Organization ID dari portal sebelum unlock akses Pro.');
    orgInput.classList.add('input-error');
  }

  if (errors.length > 0) {
    showError(errors.join('\n'));
    return;
  }

  const state = await chrome.runtime.sendMessage({ type: 'get-state' }).catch(() => null);
  if (!state?.token) {
    showError('Selesaikan login & request seat sebelum membuka akses Pro.');
    return;
  }

  const profile = { email, cookies, password, organizationId };
  showProSuccess(profile);
}

function showProSuccess(profile, options = {}) {
  if (!successPanel || !summaryEmail || !summaryCookies || !summaryPassword || !summaryOrg) {
    return;
  }

  const enriched = enrichProfile(profile);

  summaryEmail.textContent = enriched.email;
  summaryCookies.textContent = enriched.cookies;
  summaryOrg.textContent = enriched.organizationId ?? '';
  summaryPassword.textContent = enriched.password;

  successPanel.classList.remove('hidden');
  successPanel.classList.add('reveal');
  accessCard?.classList.add('access-card--unlocked');

  if (proBadge) {
    proBadge.classList.add('badge-active');
    proBadge.textContent = 'Pro unlocked';
  }

  if (!options.skipPersist) {
    chrome.storage.local.set({
      credentialProfile: {
        email: enriched.email,
        cookies: enriched.cookies,
        password: enriched.password,
        organizationId: enriched.organizationId ?? '',
        profileId: enriched.profileId,
        persona: enriched.persona,
        unlocked: true,
      },
    });
  }

  if (!options.silentStatus) {
    showStatus('Akses Pro siap dipakai. Buka portal untuk lanjut.', false);
  }

  if (!options.skipPortal) {
    notifyProPortal(enriched).catch((error) => console.warn('Failed to notify portal', error));
  }
}

function resetSuccessState() {
  if (!successPanel || successPanel.classList.contains('hidden')) {
    return;
  }

  successPanel.classList.add('hidden');
  successPanel.classList.remove('reveal');
  accessCard?.classList.remove('access-card--unlocked');

  if (proBadge) {
    proBadge.classList.remove('badge-active');
    proBadge.textContent = 'Pro locked';
  }

  const profileId = detectProfileId(emailInput?.value ?? '');
  const persona = profileLabelFor(profileId);
  chrome.storage.local.set({
    credentialProfile: {
      email: emailInput?.value ?? '',
      cookies: cookieInput?.value ?? '',
      password: passwordInput?.value ?? '',
      organizationId: orgInput?.value ?? '',
      profileId,
      persona,
      unlocked: false,
    },
  });
}

function persistCredentialDraft() {
  const profileId = detectProfileId(emailInput?.value ?? '');
  chrome.storage.local.set({
    credentialProfile: {
      email: emailInput?.value ?? '',
      cookies: cookieInput?.value ?? '',
      password: passwordInput?.value ?? '',
      organizationId: orgInput?.value ?? '',
      profileId,
      persona: profileLabelFor(profileId),
      unlocked: successPanel && !successPanel.classList.contains('hidden'),
    },
  });
}

function clearValidation() {
  [emailInput, cookieInput, passwordInput, orgInput].forEach((field) => field?.classList.remove('input-error'));
}

function showStatus(message, isError = false) {
  if (!statusEl) {
    return;
  }

  statusEl.textContent = message;
  statusEl.dataset.variant = isError ? 'error' : 'success';
  statusEl.classList.add('visible');
}

function showError(error) {
  console.error(error);
  const message = typeof error === 'string' ? error : error?.message ?? 'Unexpected error';
  showStatus(message, true);
}
