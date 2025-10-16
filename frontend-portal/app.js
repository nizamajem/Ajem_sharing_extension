const services = [
  {
    id: 'netflix',
    icon: '🍿',
    name: 'Netflix Premium',
    blurb: 'Serial 4K, rilisan terbaru, dan profil keluarga dalam satu paket.',
    action: 'Masuk ke netflix.com, klik Sign In, tempel email & password dari bundle ini.',
    badge: 'Entertainment'
  },
  {
    id: 'chatgpt',
    icon: '🤖',
    name: 'ChatGPT Plus',
    blurb: 'GPT-4, Advanced Data Analysis, dan memori percakapan siap bantu brainstorming.',
    action: 'Buka chat.openai.com lalu pilih “Log in with email”. Tempel credential dummy untuk demo.',
    badge: 'AI Workspace'
  },
  {
    id: 'capcut',
    icon: '🎬',
    name: 'CapCut Creative Suite',
    blurb: 'Template premium, cloud 100GB, dan lisensi komersial untuk tim konten.',
    action: 'Gunakan capcut.com, login dengan email ini, dan jelaskan fitur premium ke audiens kamu.',
    badge: 'Creative Studio'
  },
  {
    id: 'hbo',
    icon: '📺',
    name: 'HBO GO Family',
    blurb: 'Film eksklusif, max 5 profil tersinkron, dan watch party dummy.',
    action: 'Masuk ke hbogoasia.id (atau regionalmu) dan tunjukkan cara share layar aman.',
    badge: 'Movies'
  },
  {
    id: 'spotify',
    icon: '🎧',
    name: 'Spotify Duo',
    blurb: 'Playlist kolaboratif, kualitas HQ, dan podcast premium untuk demo audio.',
    action: 'Buka open.spotify.com dan login. Tunjukkan bagaimana extension menjaga sesi.',
    badge: 'Audio'
  },
  {
    id: 'canva',
    icon: '🎨',
    name: 'Canva Pro Squad',
    blurb: 'Brand kit, magic resize, dan template eksklusif buat tim pemasaran.',
    action: 'Masuk via app.canva.com dan jelaskan fitur Pro dengan credential yang sama.',
    badge: 'Design'
  }
];

const state = {
  persona: 'Pro Explorer',
  profileId: 'manual-entry',
  email: '',
  password: '',
  cookies: '',
  organizationId: '',
  backendUrl: ''
};

bootstrap();

function bootstrap() {
  applyPayloadFromQuery();
  renderServices();
  renderSummary();
  registerInteractions();
  window.addEventListener('message', handleMessage);
}

function applyPayloadFromQuery() {
  const params = new URLSearchParams(window.location.search);
  applyPayload({
    persona: params.get('persona'),
    profileId: params.get('profileId'),
    email: params.get('email'),
    password: params.get('password'),
    cookies: params.get('cookies'),
    organizationId: params.get('organizationId'),
    backendUrl: params.get('backendUrl')
  });
}

function handleMessage(event) {
  if (!event?.data || event.data.type !== 'ajem-pro-payload') {
    return;
  }
  applyPayload(event.data.payload);
  renderSummary(true);
}

function applyPayload(payload = {}) {
  if (!payload) return;
  if (payload.persona) state.persona = payload.persona;
  if (payload.profileId) state.profileId = payload.profileId;
  if (payload.email) state.email = payload.email;
  if (payload.password) state.password = payload.password;
  if (payload.cookies) state.cookies = payload.cookies;
  if (payload.organizationId) state.organizationId = payload.organizationId;
  if (payload.backendUrl) state.backendUrl = payload.backendUrl;
}

function renderServices() {
  const grid = document.getElementById('serviceGrid');
  if (!grid) return;
  grid.innerHTML = '';
  services.forEach((service) => {
    const card = document.createElement('article');
    card.className = 'service-card';
    card.innerHTML = `
      <span class="service-card__pill">${service.badge}</span>
      <span class="service-card__icon">${service.icon}</span>
      <h3 class="service-card__title">${service.name}</h3>
      <p class="service-card__tagline">${service.blurb}</p>
      <p class="service-card__cta">${service.action}</p>
    `;
    grid.appendChild(card);
  });
}

function renderSummary(showToast = false) {
  setText('personaName', state.persona || 'Pro Explorer');
  setText('orgIdMeta', state.organizationId || 'Belum tersedia');
  setText('backendMeta', state.backendUrl || 'Belum diatur');

  setText('summaryEmail', fallbackValue(state.email));
  setText('summaryPassword', fallbackValue(state.password));
  setText('summaryCookies', fallbackValue(state.cookies));
  setText('summaryOrg', fallbackValue(state.organizationId));

  if (showToast) {
    showToastMessage('Portal pro kamu sudah disinkronkan ulang ✨');
  }
}

function fallbackValue(value) {
  return value && value.trim() ? value : 'Belum diterima';
}

function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

function registerInteractions() {
  document.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', () => handleCopyField(btn.dataset.copy));
  });

  const copyAllBtn = document.getElementById('copyAllBtn');
  copyAllBtn?.addEventListener('click', handleCopyAll);

  const howToBtn = document.getElementById('howToBtn');
  const tipsSection = document.getElementById('tipsSection');
  howToBtn?.addEventListener('click', () => {
    tipsSection?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    tipsSection?.classList.add('tips--pulse');
    setTimeout(() => tipsSection?.classList.remove('tips--pulse'), 1200);
  });
}

async function handleCopyField(field) {
  const map = {
    email: 'Email akses',
    password: 'Password',
    cookies: 'Cookies sesi',
    organizationId: 'Organisation ID'
  };
  const value = state[field];
  if (!value) {
    showToastMessage('Belum ada data yang bisa disalin. Sinkronkan dari extension terlebih dahulu.');
    return;
  }
  try {
    await navigator.clipboard.writeText(value);
    showToastMessage(`${map[field] || 'Data'} tersalin ke clipboard 🎯`);
  } catch (error) {
    showToastMessage('Clipboard ditolak browser. Silakan salin manual.');
  }
}

async function handleCopyAll() {
  const lines = [
    ['Persona', state.persona],
    ['Profile ID', state.profileId],
    ['Email', state.email],
    ['Password', state.password],
    ['Cookies', state.cookies],
    ['Organisation ID', state.organizationId],
    ['Backend URL', state.backendUrl]
  ]
    .filter(([, value]) => value && value.trim())
    .map(([label, value]) => `${label}: ${value}`);

  if (!lines.length) {
    showToastMessage('Belum ada data yang bisa disalin. Sinkronkan dari extension terlebih dahulu.');
    return;
  }

  try {
    await navigator.clipboard.writeText(lines.join('\n'));
    showToastMessage('Semua credential dummy tersalin. Jaga kerahasiaannya ya!');
  } catch (error) {
    showToastMessage('Clipboard ditolak browser. Salin manual saja.');
  }
}

let toastTimer = null;
function showToastMessage(message) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 3400);
}
