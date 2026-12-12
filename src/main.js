import './index.css';

const STORAGE_KEY = 'bagipangan_foods_v1';

/**
 * Format Date ke format input datetime-local (YYYY-MM-DDTHH:mm) sesuai zona waktu lokal.
 */
function toLocalDatetimeInputValue(date) {
  const pad = (n) => String(n).padStart(2, '0');
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

/**
 * Buat 3 data contoh awal dalam bahasa Indonesia.
 */
function createSampleData() {
  const now = Date.now();
  const hour = 60 * 60 * 1000;

  return [
    {
      id: 'sample-1',
      name: 'Nasi Uduk Komplit & Telur Balado',
      portions: 6,
      address: 'Jl. Melati No. 14, RT 03/RW 02, Kel. Sukamaju',
      contact: '0812-3456-7890 (Ibu Sari)',
      expiresAt: new Date(now + 4 * hour).toISOString(),
      createdAt: new Date(now - 35 * 60 * 1000).toISOString(),
      status: 'available',
      claimCode: null,
      claimedAt: null,
    },
    {
      id: 'sample-2',
      name: 'Kue Pisang & Lemper Ayam (Sisa Rapat Warga)',
      portions: 10,
      address: 'Pendopo RW 05, Jl. Kenanga Blok B',
      contact: '0857-9876-5432 (Pak Budi)',
      expiresAt: new Date(now + 6 * hour).toISOString(),
      createdAt: new Date(now - 90 * 60 * 1000).toISOString(),
      status: 'claimed',
      claimCode: 'BP-7392',
      claimedAt: new Date(now - 20 * 60 * 1000).toISOString(),
    },
    {
      id: 'sample-3',
      name: 'Soto Ayam Lamongan Hangat',
      portions: 4,
      address: 'Jl. Anggrek Raya No. 8, Samping Masjid Al-Ikhlas',
      contact: '0813-2244-6688 (Bu Ratna)',
      expiresAt: new Date(now - 2 * hour).toISOString(),
      createdAt: new Date(now - 8 * hour).toISOString(),
      status: 'available',
      claimCode: null,
      claimedAt: null,
    },
  ];
}

function loadFoods() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = createSampleData();
      saveFoods(seeded);
      return seeded;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      const seeded = createSampleData();
      saveFoods(seeded);
      return seeded;
    }
    return parsed;
  } catch {
    const seeded = createSampleData();
    saveFoods(seeded);
    return seeded;
  }
}

function saveFoods(items) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    showToast('Gagal menyimpan ke penyimpanan browser.');
  }
}

function getEffectiveStatus(item) {
  if (item.status === 'claimed') {
    return 'claimed';
  }
  const expiryTime = new Date(item.expiresAt).getTime();
  if (Number.isNaN(expiryTime) || Date.now() > expiryTime) {
    return 'expired';
  }
  return 'available';
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDeadline(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date) + ' WIB';
}

function formatRemainingTime(isoString, status) {
  if (status === 'claimed') return 'Sudah diklaim warga';
  const diffMs = new Date(isoString).getTime() - Date.now();
  if (diffMs <= 0) return 'Melewati batas waktu';
  const totalMinutes = Math.ceil(diffMs / 60000);
  if (totalMinutes < 60) {
    return `Sisa ${totalMinutes} menit`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `Sisa ${hours} jam ${mins} menit` : `Sisa ${hours} jam`;
}

function generatePickupCode(existingItems) {
  const used = new Set(existingItems.map((i) => i.claimCode).filter(Boolean));
  let code = '';
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const num = Math.floor(1000 + Math.random() * 9000);
    const candidate = `BP-${num}`;
    if (!used.has(candidate)) {
      code = candidate;
      break;
    }
  }
  if (!code) {
    code = `BP-${String(Date.now()).slice(-4)}`;
  }
  return code;
}

// State aplikasi
let foods = loadFoods();
let activeFilter = 'all';
let searchQuery = '';
let toastTimer = null;
let currentModalItemId = null;

// Elemen DOM
const foodListEl = document.getElementById('food-list');
const statSavedPortionsEl = document.getElementById('stat-saved-portions');
const statAvailablePortionsEl = document.getElementById('stat-available-portions');
const statAvailableCountEl = document.getElementById('stat-available-count');
const searchInputEl = document.getElementById('search-input');
const filterTabsEl = document.getElementById('filter-tabs');
const postFormEl = document.getElementById('post-form');
const formErrorEl = document.getElementById('form-error');
const foodNameInput = document.getElementById('food-name');
const foodPortionsInput = document.getElementById('food-portions');
const foodAddressInput = document.getElementById('food-address');
const foodContactInput = document.getElementById('food-contact');
const foodExpiryInput = document.getElementById('food-expiry');
const resetDemoBtn = document.getElementById('reset-demo-btn');
const headerCtaEl = document.getElementById('header-cta');
const heroPostBtnEl = document.getElementById('hero-post-btn');

// Elemen Modal
const claimModalEl = document.getElementById('claim-modal');
const modalCloseXEl = document.getElementById('modal-close-x');
const modalCloseBtnEl = document.getElementById('modal-close-btn');
const modalCopyBtnEl = document.getElementById('modal-copy-btn');
const modalFoodSummaryEl = document.getElementById('modal-food-summary');
const modalClaimCodeEl = document.getElementById('modal-claim-code');
const modalFoodAddressEl = document.getElementById('modal-food-address');
const modalFoodContactEl = document.getElementById('modal-food-contact');
const modalFoodExpiryEl = document.getElementById('modal-food-expiry');
const toastEl = document.getElementById('toast');

function setDefaultExpiryInput() {
  if (!foodExpiryInput) return;
  const now = new Date();
  const fourHoursLater = new Date(now.getTime() + 4 * 60 * 60 * 1000);
  foodExpiryInput.min = toLocalDatetimeInputValue(now);
  foodExpiryInput.value = toLocalDatetimeInputValue(fourHoursLater);
}

function showToast(message) {
  if (!toastEl) return;
  toastEl.textContent = message;
  toastEl.classList.remove('opacity-0', 'translate-y-4');
  toastEl.classList.add('opacity-100', 'translate-y-0');

  if (toastTimer) {
    clearTimeout(toastTimer);
  }
  toastTimer = setTimeout(() => {
    toastEl.classList.remove('opacity-100', 'translate-y-0');
    toastEl.classList.add('opacity-0', 'translate-y-4');
  }, 3000);
}

async function copyText(text, successMsg) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    showToast(successMsg);
    return true;
  } catch {
    showToast(`Kode pengambilan: ${text}`);
    return false;
  }
}

function renderStatsAndCounts() {
  let savedPortions = 0;
  let availablePortions = 0;
  let availableCount = 0;
  let claimedCount = 0;
  let expiredCount = 0;

  for (const item of foods) {
    const status = getEffectiveStatus(item);
    const portions = Number(item.portions) || 0;
    if (status === 'claimed') {
      savedPortions += portions;
      claimedCount += 1;
    } else if (status === 'available') {
      availablePortions += portions;
      availableCount += 1;
    } else {
      expiredCount += 1;
    }
  }

  if (statSavedPortionsEl) statSavedPortionsEl.textContent = String(savedPortions);
  if (statAvailablePortionsEl) statAvailablePortionsEl.textContent = String(availablePortions);
  if (statAvailableCountEl) statAvailableCountEl.textContent = String(availableCount);

  const countMap = {
    all: foods.length,
    available: availableCount,
    claimed: claimedCount,
    expired: expiredCount,
  };

  Object.entries(countMap).forEach(([key, count]) => {
    const el = document.querySelector(`[data-count="${key}"]`);
    if (el) el.textContent = String(count);
  });
}

function renderFilterTabStyles() {
  if (!filterTabsEl) return;
  const tabs = filterTabsEl.querySelectorAll('.filter-tab');
  tabs.forEach((tab) => {
    const isActive = tab.dataset.filter === activeFilter;
    tab.setAttribute('aria-selected', isActive ? 'true' : 'false');
    if (isActive) {
      tab.classList.add('bg-white', 'text-[#142218]', 'font-semibold', 'shadow-xs');
      tab.classList.remove('text-[#47594b]', 'font-medium');
    } else {
      tab.classList.remove('bg-white', 'text-[#142218]', 'font-semibold', 'shadow-xs');
      tab.classList.add('text-[#47594b]', 'font-medium');
    }
  });
}

function getStatusDisplay(status) {
  if (status === 'available') {
    return {
      label: 'Tersedia',
      textClass: 'text-emerald-800',
      iconSvg:
        '<svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path stroke-linecap="round" stroke-linejoin="round" d="m9 12 2 2 4-4"/></svg>',
    };
  }
  if (status === 'claimed') {
    return {
      label: 'Diklaim',
      textClass: 'text-[#28593c]',
      iconSvg:
        '<svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M20 7 9 18l-5-5"/></svg>',
    };
  }
  return {
    label: 'Kedaluwarsa',
    textClass: 'text-[#7b5b3c]',
    iconSvg:
      '<svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path stroke-linecap="round" d="M12 7v5l3 2"/></svg>',
  };
}

function renderFoodList() {
  if (!foodListEl) return;

  const query = searchQuery.trim().toLowerCase();

  // Urutkan: Tersedia dulu, lalu Diklaim, lalu Kedaluwarsa; di dalam status urutkan terbaru
  const statusOrder = { available: 0, claimed: 1, expired: 2 };
  const sorted = [...foods].sort((a, b) => {
    const sa = getEffectiveStatus(a);
    const sb = getEffectiveStatus(b);
    if (statusOrder[sa] !== statusOrder[sb]) {
      return statusOrder[sa] - statusOrder[sb];
    }
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  const filtered = sorted.filter((item) => {
    const status = getEffectiveStatus(item);
    if (activeFilter !== 'all' && status !== activeFilter) {
      return false;
    }
    if (query) {
      const haystack = `${item.name} ${item.address} ${item.contact}`.toLowerCase();
      return haystack.includes(query);
    }
    return true;
  });

  if (filtered.length === 0) {
    const hasFilter = activeFilter !== 'all' || query.length > 0;
    foodListEl.innerHTML = `
      <div class="rounded-2xl border border-[#dce6dc] bg-white px-6 py-10 text-center">
        <p class="font-display text-base font-semibold text-[#142218]">
          ${hasFilter ? 'Tidak ada makanan yang cocok dengan pencarian atau filter.' : 'Belum ada makanan yang dibagikan.'}
        </p>
        <p class="mt-1.5 text-sm text-[#47594b]">
          ${hasFilter ? 'Coba ubah kata kunci atau pilih tab Semua untuk melihat daftar lengkap.' : 'Mulai bagikan makanan berlebih melalui formulir di samping.'}
        </p>
        ${
          hasFilter
            ? `<button type="button" id="clear-filters-btn" class="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#cad8ca] bg-white px-4 py-2 text-sm font-medium text-[#142218] transition-colors hover:bg-[#eef4ee]">Tampilkan Semua Makanan</button>`
            : ''
        }
      </div>
    `;
    const clearBtn = document.getElementById('clear-filters-btn');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        activeFilter = 'all';
        searchQuery = '';
        if (searchInputEl) searchInputEl.value = '';
        renderAll();
      });
    }
    return;
  }

  foodListEl.innerHTML = filtered
    .map((item) => {
      const status = getEffectiveStatus(item);
      const statusInfo = getStatusDisplay(status);
      const deadlineFormatted = formatDeadline(item.expiresAt);
      const remainingText = formatRemainingTime(item.expiresAt, status);
      const isExpired = status === 'expired';
      const isClaimed = status === 'claimed';

      let actionSection = '';
      if (status === 'available') {
        actionSection = `
          <div class="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#ebf0eb] pt-4">
            <span class="text-xs font-medium text-emerald-800">${escapeHtml(remainingText)}</span>
            <button
              type="button"
              data-action="claim"
              data-id="${escapeHtml(item.id)}"
              class="min-h-[44px] w-full sm:w-auto rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-emerald-800 active:scale-[0.99] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2"
            >
              Klaim Makanan
            </button>
          </div>
        `;
      } else if (isClaimed) {
        actionSection = `
          <div class="mt-4 flex flex-col gap-3 border-t border-[#ebf0eb] pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p class="text-xs font-medium text-[#5d6f61]">Kode Pengambilan</p>
              <p class="font-mono text-lg font-bold tracking-wider text-emerald-900 tabular-nums">
                ${escapeHtml(item.claimCode || '-')}
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-action="copy-code"
                data-code="${escapeHtml(item.claimCode || '')}"
                class="min-h-[44px] flex-1 sm:flex-none rounded-xl border border-[#cad8ca] bg-white px-4 py-2 text-xs font-semibold text-[#142218] transition-colors hover:bg-[#eef4ee] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
              >
                Salin Kode
              </button>
              <button
                type="button"
                data-action="view-code"
                data-id="${escapeHtml(item.id)}"
                class="min-h-[44px] flex-1 sm:flex-none rounded-xl bg-[#eef4ee] px-4 py-2 text-xs font-semibold text-emerald-900 transition-colors hover:bg-[#e1ece1] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
              >
                Lihat Rincian
              </button>
            </div>
          </div>
        `;
      } else {
        actionSection = `
          <div class="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#ebf0eb] pt-4">
            <span class="text-xs text-[#7b5b3c]">Tidak dapat diklaim karena melewati batas waktu konsumsi</span>
            <button
              type="button"
              data-action="delete"
              data-id="${escapeHtml(item.id)}"
              class="min-h-[44px] rounded-xl border border-[#dce6dc] bg-white px-4 py-2 text-xs font-medium text-[#47594b] transition-colors hover:bg-[#f4f6f4] hover:text-[#142218] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
            >
              Hapus Daftar
            </button>
          </div>
        `;
      }

      return `
        <article class="rounded-2xl border border-[#dce6dc] bg-white p-5 transition-colors ${isExpired ? 'bg-[#fafbfa] opacity-85' : ''}">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="inline-flex items-center gap-1.5 text-xs font-semibold ${statusInfo.textClass}">
              ${statusInfo.iconSvg}
              <span>${statusInfo.label}</span>
            </div>
            <span class="text-xs font-medium text-[#47594b] tabular-nums">
              Batas: ${escapeHtml(deadlineFormatted)}
            </span>
          </div>

          <h3 class="mt-2 font-display text-lg font-bold tracking-tight text-[#142218]">
            ${escapeHtml(item.name)}
          </h3>

          <p class="mt-1 text-sm font-medium text-emerald-800 tabular-nums">
            ${escapeHtml(item.portions)} porsi
          </p>

          <dl class="mt-3 space-y-1.5 text-sm text-[#47594b]">
            <div class="flex items-start gap-2">
              <dt class="shrink-0 font-medium text-[#142218]">Alamat:</dt>
              <dd class="break-words">${escapeHtml(item.address)}</dd>
            </div>
            <div class="flex items-start gap-2">
              <dt class="shrink-0 font-medium text-[#142218]">Kontak:</dt>
              <dd class="break-words">${escapeHtml(item.contact)}</dd>
            </div>
          </dl>

          ${actionSection}
        </article>
      `;
    })
    .join('');
}

function renderAll() {
  renderStatsAndCounts();
  renderFilterTabStyles();
  renderFoodList();
}

function openClaimModal(item) {
  if (!claimModalEl || !item) return;
  currentModalItemId = item.id;
  modalFoodSummaryEl.textContent = `${item.name} (${item.portions} porsi)`;
  modalClaimCodeEl.textContent = item.claimCode || '-';
  modalFoodAddressEl.textContent = item.address;
  modalFoodContactEl.textContent = item.contact;
  modalFoodExpiryEl.textContent = formatDeadline(item.expiresAt);
  modalCopyBtnEl.textContent = 'Salin Kode';

  claimModalEl.classList.remove('hidden');
  claimModalEl.classList.add('flex');
  modalCloseBtnEl.focus();
}

function closeClaimModal() {
  if (!claimModalEl) return;
  claimModalEl.classList.add('hidden');
  claimModalEl.classList.remove('flex');
  currentModalItemId = null;
}

function handleClaimFood(id) {
  const index = foods.findIndex((f) => f.id === id);
  if (index === -1) return;

  const item = foods[index];
  const currentStatus = getEffectiveStatus(item);
  if (currentStatus === 'expired') {
    renderAll();
    showToast('Maaf, makanan ini baru saja melewati batas waktu konsumsi.');
    return;
  }
  if (currentStatus === 'claimed') {
    openClaimModal(item);
    return;
  }

  const pickupCode = generatePickupCode(foods);
  const updated = {
    ...item,
    status: 'claimed',
    claimCode: pickupCode,
    claimedAt: new Date().toISOString(),
  };

  foods[index] = updated;
  saveFoods(foods);
  renderAll();
  openClaimModal(updated);
}

function handleDeleteFood(id) {
  foods = foods.filter((f) => f.id !== id);
  saveFoods(foods);
  renderAll();
  showToast('Daftar makanan berhasil dihapus.');
}

function showFormError(message) {
  if (!formErrorEl) return;
  if (!message) {
    formErrorEl.textContent = '';
    formErrorEl.classList.add('hidden');
  } else {
    formErrorEl.textContent = message;
    formErrorEl.classList.remove('hidden');
  }
}

// Event listeners
if (filterTabsEl) {
  filterTabsEl.addEventListener('click', (event) => {
    const button = event.target.closest('.filter-tab');
    if (!button) return;
    activeFilter = button.dataset.filter || 'all';
    renderAll();
  });
}

if (searchInputEl) {
  searchInputEl.addEventListener('input', (event) => {
    searchQuery = event.target.value || '';
    renderFoodList();
  });
}

if (foodListEl) {
  foodListEl.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    const action = button.dataset.action;
    const id = button.dataset.id;

    if (action === 'claim' && id) {
      handleClaimFood(id);
    } else if (action === 'view-code' && id) {
      const item = foods.find((f) => f.id === id);
      if (item) openClaimModal(item);
    } else if (action === 'copy-code') {
      const code = button.dataset.code;
      if (code) copyText(code, `Kode ${code} disalin.`);
    } else if (action === 'delete' && id) {
      handleDeleteFood(id);
    }
  });
}

if (postFormEl) {
  postFormEl.addEventListener('submit', (event) => {
    event.preventDefault();
    showFormError('');

    const name = (foodNameInput?.value || '').trim();
    const portionsRaw = Number(foodPortionsInput?.value);
    const address = (foodAddressInput?.value || '').trim();
    const contact = (foodContactInput?.value || '').trim();
    const expiresVal = foodExpiryInput?.value || '';

    if (!name) {
      showFormError('Nama makanan wajib diisi.');
      foodNameInput?.focus();
      return;
    }
    if (!Number.isInteger(portionsRaw) || portionsRaw < 1 || portionsRaw > 500) {
      showFormError('Jumlah porsi harus berupa angka antara 1 hingga 500.');
      foodPortionsInput?.focus();
      return;
    }
    if (!contact) {
      showFormError('Kontak warga pemberi wajib diisi agar mudah dihubungi.');
      foodContactInput?.focus();
      return;
    }
    if (!address) {
      showFormError('Alamat pengambilan wajib diisi.');
      foodAddressInput?.focus();
      return;
    }
    if (!expiresVal) {
      showFormError('Batas waktu konsumsi wajib diisi.');
      foodExpiryInput?.focus();
      return;
    }

    const expiryDate = new Date(expiresVal);
    if (Number.isNaN(expiryDate.getTime()) || expiryDate.getTime() <= Date.now()) {
      showFormError('Batas waktu konsumsi harus lebih lambat dari waktu sekarang.');
      foodExpiryInput?.focus();
      return;
    }

    const newItem = {
      id: `food-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      portions: portionsRaw,
      address,
      contact,
      expiresAt: expiryDate.toISOString(),
      createdAt: new Date().toISOString(),
      status: 'available',
      claimCode: null,
      claimedAt: null,
    };

    foods.unshift(newItem);
    saveFoods(foods);

    if (activeFilter === 'claimed' || activeFilter === 'expired') {
      activeFilter = 'available';
    }
    searchQuery = '';
    if (searchInputEl) searchInputEl.value = '';

    postFormEl.reset();
    setDefaultExpiryInput();
    renderAll();

    showToast(`"${name}" (${portionsRaw} porsi) berhasil dibagikan!`);
    document.getElementById('daftar-makanan')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}

if (resetDemoBtn) {
  resetDemoBtn.addEventListener('click', () => {
    foods = createSampleData();
    saveFoods(foods);
    activeFilter = 'all';
    searchQuery = '';
    if (searchInputEl) searchInputEl.value = '';
    renderAll();
    showToast('3 data contoh berhasil dimuat ulang.');
  });
}

function focusPostForm() {
  setTimeout(() => {
    foodNameInput?.focus();
  }, 250);
}

headerCtaEl?.addEventListener('click', focusPostForm);
heroPostBtnEl?.addEventListener('click', focusPostForm);

modalCloseXEl?.addEventListener('click', closeClaimModal);
modalCloseBtnEl?.addEventListener('click', closeClaimModal);
claimModalEl?.addEventListener('click', (event) => {
  if (event.target === claimModalEl) {
    closeClaimModal();
  }
});

modalCopyBtnEl?.addEventListener('click', async () => {
  const item = foods.find((f) => f.id === currentModalItemId);
  const code = item?.claimCode || modalClaimCodeEl?.textContent?.trim();
  if (!code) return;
  const ok = await copyText(code, `Kode ${code} disalin.`);
  if (ok && modalCopyBtnEl) {
    modalCopyBtnEl.textContent = 'Tersalin!';
    setTimeout(() => {
      if (modalCopyBtnEl) modalCopyBtnEl.textContent = 'Salin Kode';
    }, 1800);
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && claimModalEl && !claimModalEl.classList.contains('hidden')) {
    closeClaimModal();
  }
});

// Inisialisasi aplikasi
setDefaultExpiryInput();
renderAll();

// Perbarui status kedaluwarsa secara berkala setiap 30 detik
setInterval(() => {
  renderAll();
}, 30000);
