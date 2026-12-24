// app_01_core.js
'use strict';
/* Yuvan Web — PWA (Liquid Glass). Логика портирована из core/ и android/ (Сессии 1–6.5). */
const VERSION = '1.2.0';
const PIN = '4729';
const EDGE_BASE = 'https://ndbldxkgbvgoeriyrulx.supabase.co/functions/v1/yuvan';
let CAT = null;
let NAME_TO_ID = {}, ID_TO_NAME = {}, ALL_VENDOR_IDS = '';
let S = null;

// ---------- утилиты ----------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const LS = {
  get(k, d) { try { const v = localStorage.getItem('yv_' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('yv_' + k, JSON.stringify(v)); } catch (e) {} },
  del(k) { try { localStorage.removeItem('yv_' + k); } catch (e) {} },
};
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const J = (v) => esc(JSON.stringify(String(v)));
const escapeRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const fmtGrouped = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const hourNow = () => { const d = new Date(); return d.toTimeString().slice(0, 5); };

const CURRENCIES = ['JPY', 'USD', 'RUB', 'EUR'];
const CUR_LABEL = { JPY: '¥ JPY', USD: '$ USD', RUB: '₽ RUB', EUR: '€ EUR' };
const THEMES = [
  { id: 'dark', name: 'Тёмное стекло', g1: '#5ab8ff', g2: '#8f7bff', bg: '#0b1430' },
  { id: 'light', name: 'Светлое стекло', g1: '#9cc9ff', g2: '#b9a6ff', bg: '#eef4ff' },
  { id: 'neon', name: 'Неон / Ночь', g1: '#ff2bd6', g2: '#00e5ff', bg: '#0a0420' },
  { id: 'ice', name: 'Лёд', g1: '#7fd3ff', g2: '#c7eaff', bg: '#e8f5ff' },
  { id: 'classic', name: 'Классика / Минимал', g1: '#dfe3ea', g2: '#f5f6f8', bg: '#eef0f3' },
  { id: 'system', name: 'Как в системе', g1: '#5ab8ff', g2: '#8f7bff', bg: '#0b1430' },
];
const SORTS_AU = [
  { v: '', label: 'По умолчанию' }, { v: 'year:desc', label: 'Год: новые' }, { v: 'year:asc', label: 'Год: старые' },
  { v: 'price_start:asc', label: 'Старт: дешевле' }, { v: 'price_start:desc', label: 'Старт: дороже' },
  { v: 'mileage:asc', label: 'Пробег: меньше' }, { v: 'rate:desc', label: 'Оценка: выше' }, { v: 'date:desc', label: 'Дата: ближе' },
];
const SORTS_ST = [
  { v: '', label: 'По умолчанию' }, { v: 'year:desc', label: 'Год: новые' }, { v: 'year:asc', label: 'Год: старые' },
  { v: 'price_finish:desc', label: 'Продано: дороже' }, { v: 'price_finish:asc', label: 'Продано: дешевле' },
  { v: 'mileage:asc', label: 'Пробег: меньше' }, { v: 'rate:desc', label: 'Оценка: выше' }, { v: 'date:desc', label: 'Дата: ближе' },
];
const FUEL_OPTIONS = [[1, 'Дизель'], [2, 'Бензин'], [3, 'Электро'], [4, 'Бенз. гибрид'], [5, 'Диз. гибрид']];
const NAV = [
  { id: 'auctions', label: 'Аукционы', icon: 'search' },
  { id: 'st', label: 'Статистика', icon: 'stats' },
  { id: 'favorites', label: 'Избранное', icon: 'star' },
  { id: 'profile', label: 'Профиль', icon: 'user' },
];
const ICON = {
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
  stats: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z"/></svg>',
  user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>',
};

// ---------- деньги и форматирование ----------
function convertJpy(amount, cur, r) {
  amount = Number(amount || 0);
  const jpyRub = r && r.usdJpy ? r.usdRub / r.usdJpy : 0;
  switch (cur) {
    case 'USD': return r.usdJpy ? amount / r.usdJpy : 0;
    case 'RUB': return amount * jpyRub;
    case 'EUR': return r.eurRub ? amount * jpyRub / r.eurRub : 0;
    default: return amount;
  }
}
function fmtMoney(jpy, cur = S.currency, rates = S.rates) {
  jpy = Number(jpy) || 0;
  if (jpy <= 0) return '—';
  const v = Math.round(convertJpy(jpy, cur, rates));
  const g = fmtGrouped(v);
  return cur === 'JPY' ? '¥' + g : cur === 'USD' ? '$' + g : cur === 'EUR' ? '€' + g : g + ' ₽';
}
const fmtMileage = (km) => Number(km) > 0 ? fmtGrouped(km) + ' км' : '—';
function fmtEngine(cc, hp) {
  const parts = [];
  if (Number(cc) > 0) parts.push(fmtGrouped(cc) + ' см³');
  if (Number(hp) > 0) parts.push(hp + ' л.с.');
  return parts.length ? parts.join(' · ') : '—';
}
const fmtDateTime = (d, t) => [String(d || '').trim(), String(t || '').trim().replace(/^\[|\]$/g, '')].filter(Boolean).join(' ');

// ---------- журнал (маскировка секретов) ----------
function maskSecrets(str) {
  return String(str ?? '')
    .replace(/(password|passwd|pwd|token|secret|ajuser|cookie|authorization)(["']?\s*[:=]\s*["']?)([^"'&\s;]+)/gi, '$1$2***')
    .replace(/(Bearer\s+)[A-Za-z0-9._\-]+/gi, '$1***');
}
function log(tag, action, result) {
  if (!S) return;
  const d = new Date();
  const ts = d.toTimeString().slice(0, 8) + '.' + String(d.getMilliseconds()).padStart(3, '0');
  const line = `${ts} [${tag}] ${maskSecrets(action)}${result ? ' → ' + maskSecrets(result) : ''}`;
  S.logs.push(line);
  if (S.logs.length > 300) S.logs.splice(0, S.logs.length - 300);
  LS.set('logs', S.logs);
  if (S.view === 'dev' && S.devAutoLog) { S.devAutoLog = false; renderDevLogs(); }
}
function debugLog(tag, action, result) { if (S && S.verbose) log(tag, action, result); }

// ---------- каталог ----------
function initCatalog() {
  NAME_TO_ID = {}; ID_TO_NAME = {};
  CAT.m.forEach(([id, name]) => { NAME_TO_ID[String(name).toUpperCase()] = id; ID_TO_NAME[id] = name; });
  ALL_VENDOR_IDS = CAT.m.map((x) => x[0]).join(',');
}

// Единый VehicleCatalog: отдельный файл vehicle_catalog.json + проверка sha256; при сбое — кэш/встроенный.
async function loadVehicleCatalog() {
  let cached = null;
  try { cached = LS.get('vc', null); } catch (e) {}
  try {
    const [jr, sr] = await Promise.all([fetch('./vehicle_catalog.json'), fetch('./vehicle_catalog.sha256')]);
    if (jr.ok && sr.ok) {
      const buf = await jr.arrayBuffer();
      const shaText = (await sr.text()).trim().split(/\s+/)[0].toLowerCase();
      if (window.crypto && crypto.subtle) {
        const dig = await crypto.subtle.digest('SHA-256', buf);
        const hex = Array.from(new Uint8Array(dig)).map((b) => b.toString(16).padStart(2, '0')).join('');
        if (hex === shaText) {
          const vc = JSON.parse(new TextDecoder('utf-8').decode(buf));
          if (vc && Array.isArray(vc.brands) && vc.brands.length) {
            CAT.vc = vc; LS.set('vc', vc); _vcBodyIndexRef = null;
            return;
          }
        }
      }
    }
  } catch (e) {}
  if (cached && Array.isArray(cached.brands)) { CAT.vc = cached; _vcBodyIndexRef = null; }
}
function labelColour(v, options) {
  const list = (options && options.colours) || CAT.co.map(([label, value]) => ({ label, value }));
  const f = list.find((c) => c.value === v);
  return f ? f.label : v;
}
function labelStatus(v, options) {
  const list = (options && options.statuses) || CAT.st.map(([label, value]) => ({ label, value }));
  const f = list.find((c) => c.value === v);
  return f ? f.label : v;
}
function labelKpp(v) { return v === 'AT' ? 'AT (автомат)' : v === 'MT' ? 'MT (механика)' : v === 'other' ? 'Другая' : v; }

// ---------- состояние ----------
function freshState() {
  return {
    cookie: LS.get('cookie', ''), envCreds: false, loginError: '', loginBusy: false,
    tab: 'auctions', view: '',
    currency: CURRENCIES.includes(LS.get('currency', 'JPY')) ? LS.get('currency', 'JPY') : 'JPY',
    theme: LS.get('theme', 'dark'),
    rates: LS.get('rates', { jpyRub100: 54.69, usdJpy: 151.33, usdRub: 82.76, eurRub: 88.61, date: '' }),
    au: { query: '', filters: {}, page: 1, listSize: 20, sort: LS.get('sort_au', ''), data: null, loading: false, error: '', options: null, suggest: [], showSuggest: false },
    st: { query: '', filters: { status: 'sold' }, page: 1, listSize: 50, sort: LS.get('sort_st', 'date:desc'), data: null, loading: false, error: '', options: null, suggest: [], showSuggest: false },
    fav: { list: 1, page: 1, data: null, loading: false, error: '', loadedList: 0 },
    detail: null, detailId: '', detailPrefix: '', detailLoading: false, detailError: '',
    calc: { params: null, result: null, loading: false, error: '' },
    autoCalc: false,
    draft: null, draftKind: 'au',
    saved: LS.get('saved', []), notes: LS.get('notes', {}), history: LS.get('history', []), compare: LS.get('compare', []),
    logs: LS.get('logs', []), verbose: LS.get('verbose', false),
    deferredPrompt: null,
    devTab: 'all', devQuery: '', devResult: '', devHealth: '', pinError: '',
    tapCount: 0, tapTimer: null, longPressTimer: null, longPressed: false,
  };
}

// ---------- темы ----------
function applyTheme(theme) {
  let resolved = theme || 'dark';
  if (resolved === 'system') resolved = (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', resolved);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', resolved === 'light' || resolved === 'ice' || resolved === 'classic' ? '#eef3fb' : resolved === 'neon' ? '#05010e' : '#070c1c');
}

// ---------- сеть: адрес ПК-релея берём из Supabase Edge Function (сайт Yuvan не пускает зарубежные IP облака) ----------
let RELAY_URL = '';
async function discoverRelay() {
  try {
    const r = await fetch(EDGE_BASE + '/api', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'relay_get' }),
    });
    const d = await r.json();
    RELAY_URL = (d && d.ok && d.url) ? String(d.url).replace(/\/+$/, '') : '';
  } catch (e) { /* оставляем прошлый адрес, если был */ }
  return RELAY_URL;
}
async function apiRaw(action, payload = {}, attempt = 0) {
  // Адрес туннеля периодически меняется (serveo перезапускает соединение) — несколько попыток с обновлением адреса.
  const maxAttempt = action === 'favorite' ? 1 : 4;
  if (!RELAY_URL) await discoverRelay();
  if (!RELAY_URL) {
    if (attempt < maxAttempt) {
      await new Promise((r) => setTimeout(r, 700 + attempt * 700));
      return apiRaw(action, payload, attempt + 1);
    }
    const err = new Error('Сервер Yuvan Web (ПК-релей) пока не найден. Включите ПК и запустите Yuvan Relay, затем нажмите «Найти сервер».');
    err.noRelay = true;
    throw err;
  }
  const cookie = LS.get('cookie', '');
  const started = performance.now();
  let res, data;
  try {
    const ctl = new AbortController();
    const tid = setTimeout(() => ctl.abort(), 25000);
    try {
      res = await fetch(RELAY_URL + '/api', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-yuvan-cookie': cookie },
        body: JSON.stringify({ action, ...payload }),
        signal: ctl.signal,
      });
      data = await res.json();
    } finally { clearTimeout(tid); }
  } catch (e) {
    if (attempt < maxAttempt) {
      await new Promise((r) => setTimeout(r, 500 + attempt * 700));
      await discoverRelay();
      return apiRaw(action, payload, attempt + 1);
    }
    log('ERR', 'API ' + action, e.message || 'сеть');
    const err = new Error('Сервер Yuvan Web недоступен: ПК выключен или релей не запущен. Включите ПК и нажмите «Повторить» (или «Найти сервер» на экране входа).');
    err.noRelay = true;
    throw err;
  }
  if (res.status >= 500 && attempt < maxAttempt) {
    await new Promise((r) => setTimeout(r, 500 + attempt * 700));
    await discoverRelay();
    return apiRaw(action, payload, attempt + 1);
  }
  const ms = Math.round(performance.now() - started);
  if (action !== 'login' && action !== 'rates') {
    log('API', action + (action === 'search' ? ` (${payload.section || 'japan'}, стр. ${payload.page || 1})` : ''), `${res.status} · ${ms} мс${data && data.cached ? ' · кэш' : ''}`);
  }
  if (res.status === 401 || (data && data.needLogin)) {
    if (action !== 'login') App.showLogin(data.message || 'Сессия Yuvan истекла — войдите снова');
    const err = new Error((data && data.message) || 'Нужен вход');
    err.needLogin = true; err.status = res.status;
    throw err;
  }
  if (!res.ok) throw new Error((data && (data.message || data.error)) || 'Ошибка сервера');
  const shape = apiShapeError(action, data);
  if (shape) {
    log('ERR', 'Структура ответа ' + action, shape);
    const err = new Error('Сайт изменился — данные могут быть неполными (' + shape + '). Попробуйте позже или обновите страницу.');
    err.structure = true;
    throw err;
  }
  return data;
}
async function api(action, payload = {}) { return apiRaw(action, payload); }
// Мягкая проверка структуры ответа: пустые/некорректные данные не показываем «молча».
function apiShapeError(action, data) {
  if (!data || typeof data !== 'object') return 'пустой ответ';
  if (action === 'search') {
    if (!data.navi || typeof data.navi !== 'object' || !Array.isArray(data.lots)) return 'нет списка лотов или навигации';
  } else if (action === 'lot') {
    if (!data.id || !data.calcForm || typeof data.calcForm !== 'object' || !Array.isArray(data.photos)) return 'неполная карточка лота';
  } else if (action === 'calc') {
    if (!Array.isArray(data.results) || data.results.length < 2 || !Array.isArray(data.results[0]) || !Array.isArray(data.results[1])) return 'неожиданный формат расчёта';
  } else if (action === 'rates') {
    if (typeof data.usdJpy !== 'number' || !(data.usdJpy > 0) || typeof data.jpyRub100 !== 'number') return 'курсы не найдены';
  } else if (action === 'favorite') {
    if (typeof data.ok !== 'boolean') return 'неожиданный ответ избранного';
  } else if (action === 'login') {
    if (!data.ok || !data.cookie) return data.message || 'сервер не выдал сессию';
  }
  return '';
}

// ---------- вход ----------
function renderLogin(msg) {
  if (!S) return;
  $('#app').classList.add('hidden');
  $('#overlay').classList.remove('open'); $('#overlay').innerHTML = '';
  const l = $('#login'); l.classList.remove('hidden');
  const savedUser = LS.get('user', '');
  l.innerHTML = `<div class="login-card glass">
    <div class="logo"><div class="logo-badge">Y</div><div><div class="logo-title">Yuvan</div><div class="logo-sub">японские аукционы · веб-версия ${VERSION}</div></div></div>
    <h2>Вход в личный клиент</h2>
    <p class="hint">Логин и пароль — от вашего аккаунта auc.yuvan-auto.ru. Пароль не сохраняется и не попадает в файлы.</p>
    <div class="hint" style="margin-top:6px">${RELAY_URL ? 'Сервер: <b>' + esc(RELAY_URL.replace(/^https:\/\//, '')) + '</b>' : 'Сервер на ПК пока не найден — включите ПК и запустите <b>Yuvan Relay</b>.'}
      <button class="btn small ghost" style="margin-left:6px" onclick="App.retryRelay()">Найти сервер</button></div>
    ${msg ? `<div class="error-box">${esc(msg)}</div>` : ''}
    <label class="field"><span>Логин Yuvan</span><input id="login-user" autocomplete="username" value="${esc(savedUser)}" placeholder="username" autocapitalize="none"></label>
    <label class="field"><span>Пароль Yuvan</span><input id="login-pass" type="password" autocomplete="current-password" placeholder="••••••••"></label>
    <button class="btn primary block" style="margin-top:16px" id="login-btn" onclick="App.doLogin()">Войти</button>
    <p class="hint" style="margin-top:12px">Веб-версия работает через защищённый релей на вашем ПК (сайт Yuvan доступен только с российского IP). Установить как приложение: меню браузера → «Установить приложение» / «На главный экран».</p>
    <div class="sign-role" style="margin-top:14px;text-align:center">Жилин Константин — Detail Systems</div>
  </div>`;
  const pass = $('#login-pass');
  if (pass) setTimeout(() => pass.focus(), 60);
  if (pass) pass.addEventListener('keydown', (e) => { if (e.key === 'Enter') App.doLogin(); });
  const usr = $('#login-user');
  if (usr) usr.addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#login-pass')?.focus(); });
}

// app_02_search.js
// ---------- умный поиск (порт core/smart_search.py) ----------
const RU_BRANDS = {
  'тойота': 'TOYOTA', 'ниссан': 'NISSAN', 'мазда': 'MAZDA', 'мицубиси': 'MITSUBISHI', 'митсубиси': 'MITSUBISHI',
  'хонда': 'HONDA', 'сузуки': 'SUZUKI', 'субару': 'SUBARU', 'исудзу': 'ISUZU', 'дайхатсу': 'DAIHATSU',
  'лексус': 'LEXUS', 'ауди': 'AUDI', 'бмв': 'BMW', 'мерседес': 'MERCEDES BENZ', 'мерс': 'MERCEDES BENZ',
  'фольксваген': 'VOLKSWAGEN', 'фольцваген': 'VOLKSWAGEN', 'порше': 'PORSCHE', 'форд': 'FORD', 'вольво': 'VOLVO',
  'ягуар': 'JAGUAR', 'ленд ровер': 'LAND ROVER', 'лэнд ровер': 'LAND ROVER', 'мини': 'MINI', 'тесла': 'TESLA',
  'шевроле': 'CHEVROLET', 'пежо': 'PEUGEOT', 'рено': 'RENAULT', 'ситроен': 'CITROEN', 'фиат': 'FIAT',
  'хендай': 'HYUNDAI', 'хундай': 'HYUNDAI', 'киа': 'KIA', 'опель': 'OPEL', 'додж': 'DODGE', 'джип': 'JEEP', 'инфинити': 'INFINITI',
};
const COLOR_RU = {
  'черный': 'black', 'чёрный': 'black', 'белый': 'white', 'серебристый': 'silver', 'серый': 'gray', 'красный': 'red',
  'синий': 'blue', 'голубой': 'light blue', 'зеленый': 'green', 'зелёный': 'green', 'желтый': 'yellow', 'жёлтый': 'yellow',
  'коричневый': 'brown', 'бежевый': 'beige', 'золотистый': 'gold', 'оранжевый': 'orange', 'фиолетовый': 'purple', 'бордовый': 'bordeaux',
};
const RU_MODELS = {
  'приус': 'PRIUS', 'камри': 'CAMRY', 'королла': 'COROLLA', 'форестер': 'FORESTER', 'лексус': 'LEXUS',
  'лэнд крузер': 'LAND CRUISER', 'лэндкрузер': 'LAND CRUISER', 'аккорд': 'ACCORD', 'цивик': 'CIVIC', 'фит': 'FIT',
  'везел': 'VEZEL', 'аква': 'AQUA', 'хайлюкс': 'HILUX', 'прадо': 'LAND CRUISER PRADO', 'серена': 'SERENA',
  'ноут': 'NOTE', 'джук': 'JUKE', 'икстрейл': 'X-TRAIL', 'мазда3': 'MAZDA3', 'мазда6': 'MAZDA6', 'демо': 'DEMIO',
  'скайлайн': 'SKYLINE', 'импреза': 'IMPREZA', 'легаси': 'LEGACY', 'аутбек': 'OUTBACK', 'леворг': 'LEVORG',
  'эскудо': 'ESCUDO', 'джимни': 'JIMNY', 'кариб': 'SPRINTER CARIB', 'виц': 'VITZ', 'ярва': 'YARIS', 'райз': 'RAIZE',
  'руми': 'ROOMY', 'танк': 'TANK', 'танто': 'TANTO', 'мув': 'MOVE', 'лаппин': 'ALTO LAPIN',
};
const DEFAULT_AUCTIONS = ['AUCNET', 'AUCNET Sakidori Satei', 'Aux Mobility', 'BAYAUC', 'CAA Chubu', 'CAA Gifu', 'CAA Tohoku', 'CAA Tokyo', 'HERO', 'Honda AA Hokkaido', 'Honda AA Sendai', 'Honda AA Tokyo', 'IAA Osaka', 'JU Aichi', 'JU Aomori', 'JU Fukuoka', 'JU Fukushima', 'JU Gunma', 'JU Hiroshima', 'JU Hokkaido', 'JU Ibaraki', 'JU Ishikawa', 'JU Kanagawa', 'JU Mie', 'JU Miyagi', 'JU Nagano', 'JU Niigata', 'JU Oita', 'JU Saitama', 'JU Shizuoka', 'JU Tochigi', 'JU Toyama', 'JU Yamaguchi', 'KCAA Fukuoka', 'KCAA Kyoto', 'KCAA Minami Kyushu', 'LAA Okayama', 'LAA Shikoku', 'LUM Fukuoka Nyusatsu', 'LUM Hokkaido Nyusatsu', 'LUM Kobe Nyusatsu', 'LUM Nagoya Nyusatsu', 'LUM Tokyo Nyusatsu', 'MIRIVE Aichi', 'MIRIVE Osaka', 'MIRIVE Saitama', 'NAA Fukuoka', 'NAA Nagoya', 'NAA Osaka', 'ORIX Atsugi Nyusatsu', 'ORIX Fukuoka Nyusatsu', 'ORIX Kobe Nyusatsu', 'ORIX Sendai Nyusatsu', 'SAA Sapporo', 'TAA Chubu', 'TAA Hiroshima', 'TAA Hokkaido', 'TAA Hyogo', 'TAA Kanto', 'TAA Kinki', 'TAA Kyushu', 'TAA Minami Kyushu', 'TAA Shikoku', 'TAA Tohoku', 'TAA Yokohama', 'USS Fukuoka', 'USS JAA', 'USS Kobe', 'USS Niigata', 'USS R-Nagoya', 'USS Sapporo', 'USS Tohoku', 'USS Yokohama', 'ZIP Osaka'];

function vcData() { return (typeof CAT !== 'undefined' && CAT && CAT.vc) ? CAT.vc : null; }
function vcNormKey(s) { return String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[\s\p{P}\p{S}]/gu, ''); }
const VC_MONTHS = [['январ',1],['феврал',2],['март',3],['апрел',4],['июн',6],['июл',7],['август',8],['сентябр',9],['октябр',10],['ноябр',11],['декабр',12],['january',1],['february',2],['march',3],['april',4],['may',5],['june',6],['july',7],['august',8],['september',9],['october',10],['november',11],['december',12]];
function vcMonthNum(tok) {
  const t = String(tok || '').toLowerCase().replace(/ё/g, 'е');
  if (t === 'май' || t === 'мая' || t === 'may') return 5;
  for (const [k, v] of VC_MONTHS) if (t.startsWith(k)) return v;
  return null;
}
function vcIsoDate(s) {
  const raw = String(s || '').trim();
  let m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(raw);
  if (m) return `${m[3]}-${String(m[2]).padStart(2,'0')}-${String(m[1]).padStart(2,'0')}`;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  return null;
}
function vcAddDays(iso, delta) {
  const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}
function vcTodayIso(todayIso) {
  if (todayIso) return todayIso;
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
let _vcBodyIndexRef = null, _vcBodyIndex = null;
function vcBodyIndex(vc) {
  if (_vcBodyIndexRef === vc && _vcBodyIndex) return _vcBodyIndex;
  const idx = {};
  for (const b of (vc.brands || [])) for (const mo of (b.models || [])) for (const g of (mo.generations || [])) {
    for (const code of (g.body_codes || [])) {
      const c = String(code).toUpperCase();
      (idx[c] = idx[c] || []).push({ brand: b.name, model: mo.name, gen: g });
    }
  }
  _vcBodyIndexRef = vc; _vcBodyIndex = idx;
  return idx;
}

function toNumber(s, mult) {
  s = String(s ?? '').replace(/[\s\u00a0]/g, '').replace(',', '.');
  if (s === '') return null;
  const x = Number(s);
  if (!isFinite(x)) return null;
  return mult ? x * mult : x;
}
function multValue(tok) {
  const t = String(tok || '').toLowerCase();
  if (['k', 'к', 'тыс', 'тысяч', 'тысячи'].includes(t)) return 1000;
  if (['m', 'м', 'млн', 'миллион', 'миллиона', 'миллионов'].includes(t)) return 1000000;
  return null;
}
function parseSmartQuery(query, rates, todayIso) {
  rates = rates || S.rates;
  const vc = vcData();
  const today = vcTodayIso(todayIso);
  const original = String(query || '').trim();
  const filters = {};
  const recognized = [];
  const candidates = [];
  const w = { s: original.toLowerCase().replace(/ё/g, 'е') };
  const cut = (a, b, field, label, value) => {
    recognized.push({ text: w.s.slice(a, b), field, label, value });
    w.s = w.s.slice(0, a) + ' '.repeat(b - a) + w.s.slice(b);
  };
  const find = (pattern) => {
    const m = new RegExp(pattern, 'i').exec(w.s);
    return m ? { g: (i) => m[i], start: m.index, end: m.index + m[0].length } : null;
  };
  const jpyCross = (rates.usdJpy ? rates.usdRub / rates.usdJpy : 0.546884);
  const parseMoney = (numS, multS, curS) => {
    const n = toNumber(numS, multValue(multS));
    if (n === null) return null;
    const cur = String(curS || '').toLowerCase();
    let jpy;
    if (['$', 'usd', 'доллар', 'долл', 'долларов', 'доллара'].includes(cur)) jpy = n * (rates.usdJpy || 151.33);
    else if (['руб', '₽', 'р', 'rub'].includes(cur)) jpy = n / jpyCross;
    else jpy = n;
    return Math.round(jpy);
  };

  // лот / № аукционного листа
  let q = find(String.raw`(?:(?:лот|lot|лист)\s*№?|bid\s*[:=]?|№\s*(?:лота|листа)?)\s*(\d{2,})`);
  if (q) { filters.bid = q.g(1); cut(q.start, q.end, 'bid', 'Лот №', q.g(1)); }

  // дата торгов (stDt1/stDt2, формат сайта YYYY-MM-DD)
  let dateDone = false;
  q = find(String.raw`(?<![\d.])(\d{1,2}\.\d{1,2}\.\d{4}|\d{4}-\d{2}-\d{2})\s*(?:[-–—]|по|до)\s*(\d{1,2}\.\d{1,2}\.\d{4}|\d{4}-\d{2}-\d{2})(?![\d.])`);
  if (q) {
    const d1 = vcIsoDate(q.g(1)), d2 = vcIsoDate(q.g(2));
    if (d1 && d2) {
      const a = d1 < d2 ? d1 : d2, b = d1 < d2 ? d2 : d1;
      filters.stDt1 = a; filters.stDt2 = b;
      cut(q.start, q.end, 'st_dt', 'Дата торгов', `${a}–${b}`);
      dateDone = true;
    }
  }
  if (!dateDone) {
    q = find(String.raw`(?<![а-яa-z])(январ[а-яё]*|феврал[а-яё]*|март[а-яё]*|апрел[а-яё]*|ма[йя]|июн[а-яё]*|июл[а-яё]*|август[а-яё]*|сентябр[а-яё]*|октябр[а-яё]*|ноябр[а-яё]*|декабр[а-яё]*|january|february|march|april|may|june|july|august|september|october|november|december)\s+((?:19|20)\d{2})(?![а-яa-z0-9])`);
    if (q) {
      const mon = vcMonthNum(q.g(1)), yr = parseInt(q.g(2), 10);
      if (mon) {
        const last = new Date(Date.UTC(yr, mon, 0)).getUTCDate();
        const d1 = `${yr}-${String(mon).padStart(2,'0')}-01`, d2 = `${yr}-${String(mon).padStart(2,'0')}-${String(last).padStart(2,'0')}`;
        filters.stDt1 = d1; filters.stDt2 = d2;
        cut(q.start, q.end, 'st_dt', 'Дата торгов', `${d1}–${d2}`);
        dateDone = true;
      }
    }
  }
  if (!dateDone) {
    q = find(String.raw`(?<![а-яa-z])(?:за\s+)?(неделю|7\s*дней|месяц|30\s*дней)(?![а-яa-z])`);
    if (q && /за/.test(q.g(0).toLowerCase())) {
      const days = /недел|7/.test(q.g(1).toLowerCase()) ? 6 : 29;
      const d1 = vcAddDays(today, -days), d2 = today;
      filters.stDt1 = d1; filters.stDt2 = d2;
      cut(q.start, q.end, 'st_dt', 'Дата торгов', `${d1}–${d2}`);
      dateDone = true;
    }
  }
  if (!dateDone) {
    q = find(String.raw`(?<![\d.])(\d{1,2}\.\d{1,2}\.\d{4})(?![\d.])`);
    if (q) {
      const d1 = vcIsoDate(q.g(1));
      if (d1) { filters.stDt1 = d1; filters.stDt2 = d1; cut(q.start, q.end, 'st_dt', 'Дата торгов', d1); }
    }
  }

  // годы
  q = find(String.raw`(?<!\d)((?:19|20)\d{2})\s*[-–—]\s*((?:19|20)\d{2})(?!\d)`);
  if (q) {
    const y1 = parseInt(q.g(1), 10), y2 = parseInt(q.g(2), 10);
    filters.yearMin = Math.min(y1, y2); filters.yearMax = Math.max(y1, y2);
    cut(q.start, q.end, 'year', 'Годы', `${filters.yearMin}–${filters.yearMax}`);
  }
  if (filters.yearMin === undefined) {
    q = find(String.raw`(?:от|с)\s*((?:19|20)\d{2})\s*(?:до|по|-|–|—)\s*((?:19|20)\d{2})`);
    if (q) {
      const y1 = parseInt(q.g(1), 10), y2 = parseInt(q.g(2), 10);
      filters.yearMin = Math.min(y1, y2); filters.yearMax = Math.max(y1, y2);
      cut(q.start, q.end, 'year', 'Годы', `${filters.yearMin}–${filters.yearMax}`);
    } else {
      q = find(String.raw`(?:до|не старше)\s*((?:19|20)\d{2})\s*(?:г\.?|года?)?`);
      if (q) { filters.yearMax = parseInt(q.g(1), 10); cut(q.start, q.end, 'year_max', 'Год до', filters.yearMax); }
      q = find(String.raw`(?:от|с|после|новее)\s*((?:19|20)\d{2})\s*(?:г\.?|года?)?`);
      if (q) { filters.yearMin = parseInt(q.g(1), 10); cut(q.start, q.end, 'year_min', 'Год от', filters.yearMin); }
      q = find(String.raw`(?<![\d.,])((?:19|20)\d{2})(?![\d])`);
      if (q && filters.yearMin === undefined && filters.yearMax === undefined) {
        const y = parseInt(q.g(1), 10);
        filters.yearMin = y; filters.yearMax = y;
        cut(q.start, q.end, 'year', 'Год', y);
      }
    }
  }

  // цена
  const CUR = String.raw`(¥|jpy|йен[аы]?|руб|₽|\$|usd|долл\w*)?`;
  q = find(String.raw`(?<![\d])([\d\s.,]+)\s*(тыс|к|млн|m|k)?\s*[¥$]?\s*[-–—]\s*([\d\s.,]+)\s*(тыс|к|млн|m|k)?\s*` + CUR);
  if (q) {
    const a = parseMoney(q.g(1), q.g(2) || q.g(4), q.g(5));
    const b = parseMoney(q.g(3), q.g(4) || q.g(2), q.g(5));
    if (a && b && Math.max(a, b) >= 50000) {
      filters.priceStartMinJpy = Math.min(a, b); filters.priceStartMaxJpy = Math.max(a, b);
      cut(q.start, q.end, 'price_start', 'Цена, ¥', `${filters.priceStartMinJpy}–${filters.priceStartMaxJpy}`);
    }
  }
  if (filters.priceStartMinJpy === undefined) {
    q = find(String.raw`(?:до|дешевле|не дороже|бюджет)\s*` + CUR + String.raw`\s*([\d\s.,]+)\s*(тыс|к|млн|m|k|тысяч)?\s*` + CUR);
    if (q) {
      const v = parseMoney(q.g(2), q.g(3), q.g(1) || q.g(4));
      if (v && v >= 10000) { filters.priceStartMaxJpy = v; cut(q.start, q.end, 'price_start_max', 'Цена до, ¥', v); }
    }
    q = find(String.raw`(?:от|дороже|не дешевле)\s*` + CUR + String.raw`\s*([\d\s.,]+)\s*(тыс|к|млн|m|k|тысяч)?\s*` + CUR);
    if (q) {
      const v = parseMoney(q.g(2), q.g(3), q.g(1) || q.g(4));
      if (v && v >= 10000) { filters.priceStartMinJpy = v; cut(q.start, q.end, 'price_start_min', 'Цена от, ¥', v); }
    }
  }

  // пробег
  q = find(String.raw`(?:пробег\w*|проб\.?)?\s*(?:до|не более|макс\.?|<=?)\s*([\d\s.,]+)\s*(тыс|к|т)?\s*(?:км)?`);
  if (q && /(?:пробег|км)/.test(w.s.slice(Math.max(0, q.start - 12), q.end + 4))) {
    const n = toNumber(q.g(1), multValue(q.g(2)) || 1);
    if (n && n >= 1000) { filters.probegMaxKm = Math.trunc(n); cut(q.start, q.end, 'probeg_max', 'Пробег до, км', filters.probegMaxKm); }
  }
  for (const [key, pat, label] of [
    ['probeg_max', String.raw`(?:пробег\w*|проб)\s*(?:до|не более)?\s*([\d\s.,]+)\s*(тыс|к|т)?\s*км`, 'Пробег до, км'],
    ['probeg_min', String.raw`(?:пробег\w*|проб)\s*(?:от|не менее)\s*([\d\s.,]+)\s*(тыс|к|т)?\s*км`, 'Пробег от, км'],
  ]) {
    if (filters[key] !== undefined) continue;
    q = find(pat);
    if (q) {
      const n = toNumber(q.g(1), multValue(q.g(2)) || 1);
      if (n && n >= 1000) { filters[key] = Math.trunc(n); cut(q.start, q.end, key, label, filters[key]); }
    }
  }

  // объём
  q = find(String.raw`(?:объем|объём|двигатель|двс)\s*(?:до|от|по)?\s*([\d.,]+)\s*(л|л\.|литр\w*|см3|куб)?`);
  if (q) {
    let v = toNumber(q.g(1));
    if (v !== null) {
      if (v < 100) v = v * 1000;
      v = Math.trunc(v);
      filters.engVMin = v; filters.engVMax = v;
      cut(q.start, q.end, 'eng_v', 'Объём, см³', v);
    }
  } else {
    q = find(String.raw`(?<![\d.,])([0-3][.,]\d)\s*(?:л|литр\w*)(?!\w)`);
    if (q) {
      const v = Math.round(toNumber(q.g(1)) * 1000);
      filters.engVMin = v; filters.engVMax = v;
      cut(q.start, q.end, 'eng_v', 'Объём, см³', v);
    } else {
      q = find(String.raw`(?:до|от)\s*(\d{3,4})\s*(?:см3|куб|сс)`);
      if (q) {
        const v = parseInt(q.g(1), 10);
        const key = /до/.test(q.g(0).toLowerCase()) ? 'engVMax' : 'engVMin';
        filters[key] = v;
        cut(q.start, q.end, key, 'Объём', v);
      }
    }
  }

  // оценка
  q = find(String.raw`(?:оценка|рейт|rate)\s*[:=]?\s*([0-9.]+|RA|R2|R|S|X|\*\*\*|\*)`);
  if (q) {
    filters.rate = /[A-Za-z*]/.test(q.g(1)) ? q.g(1).toUpperCase() : q.g(1);
    cut(q.start, q.end, 'rate', 'Оценка', filters.rate);
  }

  // КПП
  q = find(String.raw`(?<![a-zа-я])(акпп|автомат|automatic|at|мкпп|механика|механическая|mt|manual)(?![a-zа-я])`);
  if (q) {
    const raw = q.g(1).toLowerCase();
    const kpp = ['мкпп', 'механика', 'механическая', 'mt', 'manual'].includes(raw) ? 'MT' : 'AT';
    filters.kppAdd = kpp;
    cut(q.start, q.end, 'kpp_add', 'КПП', kpp);
  }

  // цвет
  for (const [ru, en] of Object.entries(COLOR_RU).sort((a, b) => b[0].length - a[0].length)) {
    if (!en) continue;
    q = find(String.raw`(?<![а-яa-z])` + escapeRe(ru) + String.raw`(?![а-яa-z])`);
    if (q) { filters.colour = en; cut(q.start, q.end, 'colour', 'Цвет', en); break; }
  }

  // аукционы (старые названия — как раньше; новые из VehicleCatalog — точным совпадением)
  const legacyAuc = [...new Set(DEFAULT_AUCTIONS)].sort((a, b) => b.length - a.length);
  const legacyAucLower = new Set(legacyAuc.map((a) => a.toLowerCase()));
  const liveAuc = [...new Set([...(vc ? (vc.auctions && vc.auctions.all) || [] : []), ...CAT.au])]
    .filter((a) => !legacyAucLower.has(a.toLowerCase())).sort((a, b) => b.length - a.length);
  const foundAuc = [];
  for (const a of liveAuc) {
    const pat = String.raw`(?<![\w])` + escapeRe(a.toLowerCase()).replace(/ /g, String.raw`\s+`) + String.raw`(?![\w])`;
    q = find(pat);
    if (q) { foundAuc.push(a); cut(q.start, q.end, 'auctions', 'Аукцион', a); }
  }
  for (const a of legacyAuc) {
    const pat = String.raw`(?<![\w])` + escapeRe(a.toLowerCase()).replace(/ /g, String.raw`\s+`) + String.raw`(?![\w])`;
    q = find(pat);
    if (q) { foundAuc.push(a); cut(q.start, q.end, 'auctions', 'Аукцион', a); }
  }
  if (!foundAuc.length) {
    q = find(String.raw`(?<![a-zа-я])(uss|taa|caa|ju|naa|kcaa|mirive|lum|zip|auncet)(?![a-zа-я])`);
    if (q) {
      const prefix = q.g(1).toUpperCase();
      const exp = legacyAuc.filter((a) => a.toUpperCase().startsWith(prefix + ' '));
      if (exp.length) {
        foundAuc.push(...exp);
        cut(q.start, q.end, 'auctions', 'Аукционы', exp.join(', '));
      }
    }
  }
  if (foundAuc.length) filters.auctions = [...new Set(foundAuc)].sort();

  // марки
  const brandNames = CAT.m.map((x) => x[1]);
  const brandUpper = brandNames.map((n) => String(n).toUpperCase());
  const brandPatterns = brandUpper.map((up, i) => [up.toLowerCase(), brandUpper[i]]);
  for (const [ru, en] of Object.entries(RU_BRANDS)) if (brandUpper.includes(en)) brandPatterns.push([ru, en]);
  brandPatterns.sort((a, b) => b[0].length - a[0].length);
  const legacyBrandAliases = new Set(brandPatterns.map((x) => x[0].toLowerCase()));
  const foundBrands = [];
  for (const [alias, canonical] of brandPatterns) {
    q = find(String.raw`(?<![a-zа-я0-9])` + escapeRe(alias) + String.raw`(?![a-zа-я0-9])`);
    if (q) {
      if (!foundBrands.includes(canonical)) foundBrands.push(canonical);
      cut(q.start, q.end, 'vendors', 'Марка', canonical);
      if (foundBrands.length >= 5) break;
    }
  }
  if (vc) {
    const extra = [];
    for (const b of (vc.brands || [])) {
      const canon = String(b.name).toUpperCase();
      if (!brandUpper.includes(canon)) continue;
      for (const al of (b.aliases || [])) {
        const alL = String(al).toLowerCase().trim();
        if (!alL || legacyBrandAliases.has(alL)) continue;
        extra.push([alL, canon]);
      }
    }
    const seen = new Set();
    extra.sort((a, b) => b[0].length - a[0].length);
    for (const [alias, canonical] of extra) {
      if (seen.has(alias)) continue; seen.add(alias);
      const pat = String.raw`(?<![\w\u3040-\u30ff\u4e00-\u9fff])` + escapeRe(alias).replace(/ /g, String.raw`\s+`) + String.raw`(?![\w\u3040-\u30ff\u4e00-\u9fff])`;
      q = find(pat);
      if (q) {
        if (!foundBrands.includes(canonical)) foundBrands.push(canonical);
        cut(q.start, q.end, 'vendors', 'Марка', canonical);
        if (foundBrands.length >= 5) break;
      }
    }
  }
  if (foundBrands.length) filters.vendors = foundBrands;

  // модели
  const modelNames = {};
  for (const [vid, name, cnt] of CAT.models) if (!modelNames[name.toUpperCase()]) modelNames[name.toUpperCase()] = name;
  let candidateModels = Object.entries(modelNames);
  if (foundBrands.length) {
    const vids = new Set(foundBrands.map((b) => NAME_TO_ID[String(b).toUpperCase()]).filter(Boolean));
    const vmodels = {};
    for (const [vid, name] of CAT.models) if (vids.has(vid)) vmodels[name.toUpperCase()] = name;
    candidateModels = Object.entries(vmodels).concat(candidateModels);
  }
  let matchedModel = false;
  for (const [up, display] of candidateModels.slice().sort((a, b) => b[0].length - a[0].length)) {
    if (up.length < 2) continue;
    const pat = String.raw`(?<![a-zа-я0-9])` + escapeRe(display.toLowerCase()).replace(/ /g, String.raw`\s+`) + String.raw`(?![a-zа-я0-9])`;
    q = find(pat);
    if (q) {
      filters.model = display.toUpperCase();
      cut(q.start, q.end, 'model', 'Модель', display);
      matchedModel = true;
      break;
    }
  }
  if (!matchedModel) {
    for (const [ru, en] of Object.entries(RU_MODELS).sort((a, b) => b[0].length - a[0].length)) {
      q = find(String.raw`(?<![а-яa-z0-9])` + escapeRe(ru) + String.raw`(?![а-яa-z0-9])`);
      if (q) { filters.model = en; cut(q.start, q.end, 'model', 'Модель', en); matchedModel = true; break; }
    }
  }
  if (!matchedModel && vc) {
    const brandFilter = new Set(foundBrands.map((b) => String(b).toUpperCase()));
    const aliasHits = new Map();
    for (const b of (vc.brands || [])) {
      const bname = String(b.name).toUpperCase();
      if (brandFilter.size && !brandFilter.has(bname)) continue;
      for (const mo of (b.models || [])) {
        const mname = String(mo.name).toUpperCase();
        const aliases = [...new Set([mname.toLowerCase(), ...(mo.aliases || []).map((x) => String(x).trim().toLowerCase())])];
        for (const al of aliases) {
          if (al.length < 2) continue;
          if (!/[а-яё\u3040-\u30ff\u4e00-\u9fff]/.test(al)) continue;
          const pat = String.raw`(?<![\w\u3040-\u30ff\u4e00-\u9fff])` + escapeRe(al).replace(/ /g, String.raw`\s+`) + String.raw`(?![\w\u3040-\u30ff\u4e00-\u9fff])`;
          q = find(pat);
          if (q) {
            const key = `${q.start}|${q.end}|${q.g(0)}`;
            if (!aliasHits.has(key)) aliasHits.set(key, { start: q.start, end: q.end, text: q.g(0), vals: new Map() });
            aliasHits.get(key).vals.set(bname + '|' + mname, [bname, mname]);
          }
        }
      }
    }
    if (aliasHits.size) {
      const hit = [...aliasHits.values()].sort((a, b) => (b.end - b.start) - (a.end - a.start))[0];
      const vals = [...hit.vals.values()].sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0));
      if (vals.length === 1) {
        filters.model = vals[0][1]; cut(hit.start, hit.end, 'model', 'Модель', vals[0][1]); matchedModel = true;
      } else {
        candidates.push({ field: 'model', text: hit.text.trim(), options: vals.map(([bn, mn]) => ({ value: mn, label: `${bn} ${mn}`, brand: bn, model: mn })) });
        cut(hit.start, hit.end, 'candidates', '', ''); recognized.pop();
      }
    }
  }

  // статус
  for (const [ru, en] of [['продан после', 'sold by nego'], ['не продан', 'not sold'], ['продан', 'sold'], ['снят с продажи', 'cancelled'], ['closed', 'closed( for bidding )']]) {
    q = find(String.raw`(?<![а-яa-z])` + escapeRe(ru) + String.raw`(?![а-яa-z])`);
    if (q) { filters.status = en; cut(q.start, q.end, 'status', 'Статус', en); break; }
  }
  // кузов
  q = find(String.raw`(?:кузов|код кузова)\s*[:=]?\s*([a-z0-9][a-z0-9-]{1,9})`);
  if (q) { filters.kuzov = q.g(1).toUpperCase(); cut(q.start, q.end, 'kuzov', 'Кузов', filters.kuzov); }

  const blank = (a, b) => { w.s = w.s.slice(0, a) + ' '.repeat(b - a) + w.s.slice(b); };
  const applyGenFilters = (gf) => {
    if (!gf) return;
    for (const k of ['kuzov', 'year_min', 'year_max']) {
      if (gf[k] === undefined || gf[k] === null) continue;
      const fk = k === 'year_min' ? 'yearMin' : k === 'year_max' ? 'yearMax' : k;
      if (filters[fk] !== undefined) continue;
      if ((k === 'year_min' || k === 'year_max') && (filters.yearMin != null || filters.yearMax != null)) continue;
      filters[fk] = gf[k];
    }
  };
  const genFiltersFor = (bn, mn, g, bodyCode) => {
    const out = { vendors: [String(bn).toUpperCase()], model: String(mn).toUpperCase() };
    const code = bodyCode ? String(bodyCode).toUpperCase() : '';
    if (code) out.kuzov = code;
    else if ((g.body_codes || []).length === 1) out.kuzov = String(g.body_codes[0]).toUpperCase();
    if (g.year_from != null) out.year_min = g.year_from;
    if (g.year_to != null) out.year_max = g.year_to;
    return out;
  };

  if (vc && filters.model) {
    // поколение по номеру
    q = find(String.raw`(?<![a-zа-я0-9])(\d)\s*(?:-?е|-?й|-?го)?\s*поколени[а-яё]*`);
    if (q) {
      const num = parseInt(q.g(1), 10);
      const vnames = (filters.vendors || []).map((v) => String(v).toUpperCase());
      const hits = [];
      for (const b of (vc.brands || [])) {
        if (vnames.length && !vnames.includes(String(b.name).toUpperCase())) continue;
        for (const mo of (b.models || [])) {
          if (String(mo.name).toUpperCase() !== String(filters.model).toUpperCase()) continue;
          for (const g of (mo.generations || [])) {
            if (new RegExp(`^\\s*${num}\\s*поколени`).test(String(g.info || ''))) hits.push([b.name, mo.name, g]);
          }
        }
      }
      if (hits.length === 1) {
        applyGenFilters(genFiltersFor(...hits[0]));
        cut(q.start, q.end, 'generation', 'Поколение', `${num} поколение`);
      } else if (hits.length > 1) {
        const codes = [...new Set(hits.map((h) => (h[2].body_codes || []).map((c) => String(c).toUpperCase()).sort().join(',')))];
        if (codes.length === 1 && codes[0]) {
          applyGenFilters(genFiltersFor(...hits[0]));
          cut(q.start, q.end, 'generation', 'Поколение', `${num} поколение`);
        } else {
          candidates.push({
            field: 'generation', text: q.g(0).trim(),
            options: hits.map(([bn, mn, g]) => ({
              value: g.name || '', label: `${bn} ${mn} ${g.name || ''} (${g.years || ''})`, brand: bn, model: mn,
              generation: g.name || '', years: g.years || '', body_codes: (g.body_codes || []).map((c) => String(c).toUpperCase()).join(','),
            })),
          });
          blank(q.start, q.end);
        }
      }
    }

    // код кузова / поколение
    const bodyIdx = vcBodyIndex(vc);
    for (const tm of [...w.s.matchAll(/(?<![a-zа-я0-9])([a-z][a-z0-9]{2,5})(?![a-zа-я0-9])/g)]) {
      const tok = tm[1].toUpperCase();
      let hits = bodyIdx[tok] ? bodyIdx[tok].slice() : null;
      if (!hits) continue;
      const vnames = (filters.vendors || []).map((v) => String(v).toUpperCase());
      if (vnames.length) hits = hits.filter((h) => vnames.includes(String(h.brand).toUpperCase()));
      if (filters.model) hits = hits.filter((h) => String(h.model).toUpperCase() === String(filters.model).toUpperCase());
      if (!hits.length) continue;
      const modelSetMap = new Map();
      for (const h of hits) modelSetMap.set(h.brand + '|' + h.model, [h.brand, h.model]);
      const modelSet = [...modelSetMap.values()].sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0));
      if (modelSet.length > 1) {
        candidates.push({
          field: 'generation', text: tm[0].trim(),
          options: modelSet.map(([bn, mn]) => ({ value: `${bn} ${mn} ${tok}`, label: `${bn} ${mn} ${tok}`, brand: bn, model: mn, code: tok })),
        });
        blank(tm.index, tm.index + tm[0].length);
        continue;
      }
      const [bname, mname] = modelSet[0];
      if (!(filters.vendors || []).length) filters.vendors = [bname];
      if (!filters.model) filters.model = mname;
      filters.kuzov = tok;
      cut(tm.index, tm.index + tm[0].length, 'generation', 'Поколение', tok);
      break;
    }
  }

  if (vc && filters.model && !filters.eqqp) {
    const vnames = (filters.vendors || []).map((v) => String(v).toUpperCase());
    const modelEntries = [];
    for (const b of (vc.brands || [])) {
      if (vnames.length && !vnames.includes(String(b.name).toUpperCase())) continue;
      for (const mo of (b.models || [])) if (String(mo.name).toUpperCase() === String(filters.model).toUpperCase()) modelEntries.push(mo);
    }
    const trimMap = new Map();
    for (const mo of modelEntries) for (const g of (mo.generations || [])) for (const t of (g.trims || [])) {
      const eq = t.eqqp || t.name || '';
      for (const al of [t.name || '', eq, ...(t.aliases || [])]) {
        const aln = String(al || '').trim().toLowerCase();
        if (vcNormKey(aln).length < 2) continue;
        if (!trimMap.has(aln)) trimMap.set(aln, new Map());
        trimMap.get(aln).set(`${t.name}|${eq}`, [t.name, eq]);
      }
    }
    const lowS = w.s.toLowerCase();
    for (const al of [...trimMap.keys()].sort((a, b) => b.length - a.length)) {
      if (!lowS.includes(al)) continue;
      const pat = String.raw`(?<![a-zа-я0-9])` + escapeRe(al).replace(/ /g, String.raw`\s+`) + String.raw`(?![a-zа-я0-9])`;
      q = find(pat);
      if (!q) continue;
      const vals = [...trimMap.get(al).values()].sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0));
      const eqs = [...new Set(vals.map((v) => v[1]))];
      if (vals.length === 1 || eqs.length === 1) {
        filters.eqqp = vals[0][1];
        cut(q.start, q.end, 'eqqp', 'Комплектация', eqs[0]);
        break;
      } else {
        candidates.push({
          field: 'eqqp', text: q.g(0).trim(),
          options: vals.map(([tn, eq]) => ({ value: eq, label: `${tn} (${eq})`, trim: tn, eqqp: eq })),
        });
        blank(q.start, q.end);
      }
    }
  }

  if (!Object.keys(filters).length && !recognized.length && /^\d{3,6}$/.test(original)) {
    const n = parseInt(original, 10);
    if (!(n >= 1900 && n <= 2099)) {
      filters.bid = original;
      recognized.push({ text: original, field: 'bid', label: 'Лот №', value: original });
      w.s = ' '.repeat(w.s.length);
    }
  }

  const unrecognized = w.s.trim().split(/[\s,;]+/).filter(Boolean);
  const confValues = {
    vendors: 0.95, model: 0.95, generation: 0.95, kuzov: 0.95, eqqp: 0.85, year: 1.0, year_min: 1.0, year_max: 1.0,
    colour: 1.0, price_start: 1.0, price_start_min: 1.0, price_start_max: 1.0, probeg_min: 1.0, probeg_max: 1.0,
    eng_v: 1.0, eng_v_min: 1.0, eng_v_max: 1.0, rate: 1.0, kpp_add: 1.0, auctions: 1.0, bid: 1.0, status: 1.0, st_dt: 1.0,
  };
  const confidence = {};
  for (const rec of recognized) {
    if (rec.field === 'candidates') continue;
    confidence[rec.field] = confValues[rec.field] !== undefined ? confValues[rec.field] : 0.9;
  }
  let overall = 0;
  if (Object.keys(confidence).length) {
    const pcts = Object.values(confidence).map((v) => Math.round(v * 100));
    let avgPct = Math.floor(pcts.reduce((a, b) => a + b, 0) / pcts.length);
    if (candidates.length) avgPct = Math.max(0, avgPct - 20);
    overall = avgPct / 100;
  }
  confidence.overall = overall;
  return { filters, recognized, unrecognized, candidates, confidence };
}

// ---------- помощник поиска (порт SearchAssist.kt) ----------
const POPULAR_QUERIES = ['Honda Fit до 1 млн ₽', 'Toyota Prius 2018-2022', 'Nissan Note автомат', 'кей-кар до 500 тыс ₽', 'дизель 4WD', 'Toyota Land Cruiser Prado', 'Suzuki Jimny', 'оценка 4.5'];
const QUICK_PRESETS = [
  { key: 'budget1', label: 'До 1 млн ₽' }, { key: 'budget2', label: 'До 2 млн ₽' }, { key: 'year2018', label: '2018+' },
  { key: 'year2015', label: '2015+' }, { key: 'mileage100', label: 'Пробег до 100 тыс' }, { key: 'rate45', label: 'Оценка 4.5' },
  { key: 'at', label: 'Автомат' }, { key: 'kei', label: 'Кей-кары ≤660 см³' },
];
const SA_RU_BRANDS = { 'тойота': 'TOYOTA', 'хонда': 'HONDA', 'ниссан': 'NISSAN', 'мазда': 'MAZDA', 'мицубиси': 'MITSUBISHI', 'мицубиши': 'MITSUBISHI', 'субару': 'SUBARU', 'сузуки': 'SUZUKI', 'исузу': 'ISUZU', 'дайхатсу': 'DAIHATSU', 'дайхацу': 'DAIHATSU', 'лексус': 'LEXUS', 'ауди': 'AUDI', 'бмв': 'BMW', 'мерседес': 'MERCEDES BENZ', 'фольксваген': 'VOLKSWAGEN', 'порше': 'PORSCHE', 'форд': 'FORD', 'вольво': 'VOLVO', 'хендай': 'HYUNDAI', 'хёндай': 'HYUNDAI', 'киа': 'KIA' };
const SA_RU_MODELS = { 'приус': 'PRIUS', 'камри': 'CAMRY', 'королла': 'COROLLA', 'форестер': 'FORESTER', 'аккорд': 'ACCORD', 'цивик': 'CIVIC', 'витц': 'VITZ', 'ярвис': 'YARIS', 'серена': 'SERENA', 'ноут': 'NOTE', 'скайлайн': 'SKYLINE', 'импреза': 'IMPREZA', 'легаси': 'LEGACY', 'джимни': 'JIMNY', 'лэнд крузер': 'LAND CRUISER', 'ланд крузер': 'LAND CRUISER' };
const POPULAR_BRANDS = ['TOYOTA', 'HONDA', 'NISSAN', 'SUZUKI', 'MAZDA', 'SUBARU', 'MITSUBISHI', 'DAIHATSU'];
const KIND_LABEL = { POPULAR: 'Популярное', BRAND: 'Марка', MODEL: 'Модель', YEAR: 'Год' };
function suggestQuery(query, limit = 8) {
  const q = String(query || '').trim().toLowerCase();
  const out = new Map();
  const add = (s) => { if (out.size < limit && ![...out.keys()].some((k) => k.toLowerCase() === s.insert.toLowerCase())) out.set(s.insert, s); };
  if (!q) { POPULAR_QUERIES.slice(0, limit).forEach((t) => add({ text: t, insert: t, kind: KIND_LABEL.POPULAR })); return [...out.values()]; }
  POPULAR_QUERIES.filter((t) => t.toLowerCase().includes(q)).forEach((t) => add({ text: t, insert: t, kind: KIND_LABEL.POPULAR }));
  for (const [ru, en] of Object.entries(SA_RU_BRANDS)) if (ru.startsWith(q)) add({ text: en, insert: en, kind: KIND_LABEL.BRAND });
  CAT.m.map((x) => x[1]).filter((n) => String(n).toLowerCase().includes(q))
    .sort((a, b) => (String(a).toLowerCase().startsWith(q) ? 0 : 1) - (String(b).toLowerCase().startsWith(q) ? 0 : 1))
    .slice(0, limit).forEach((n) => add({ text: n, insert: n, kind: KIND_LABEL.BRAND }));
  for (const [ru, en] of Object.entries(SA_RU_MODELS)) {
    if (ru.startsWith(q)) {
      const entry = CAT.models.find((m) => m[1].toUpperCase() === en);
      const brand = entry ? ID_TO_NAME[entry[0]] : null;
      const text = brand ? brand + ' ' + en : en;
      add({ text, insert: text, kind: KIND_LABEL.MODEL });
    }
  }
  CAT.models.filter((m) => String(m[1]).toLowerCase().includes(q) && m[1].length >= 2 && m[1] !== 'OTHER')
    .sort((a, b) => ((String(a[1]).toLowerCase().startsWith(q) ? 0 : 1) - (String(b[1]).toLowerCase().startsWith(q) ? 0 : 1)) || (b[2] - a[2]))
    .slice(0, limit).forEach((m) => {
      const brand = ID_TO_NAME[m[0]];
      const text = brand ? brand + ' ' + m[1] : m[1];
      add({ text, insert: text, kind: KIND_LABEL.MODEL });
    });
  if (/^\d{2,4}$/.test(q)) {
    const years = q.length >= 3 ? [q + '+', q + '-2024'] : ['2018+', '2020+', '2018-2022'];
    years.forEach((t) => add({ text: t, insert: t, kind: KIND_LABEL.YEAR }));
  }
  return [...out.values()];
}
function priceMaxJpy(rub, rates) {
  const rate = rates.jpyRub100 > 0 ? rates.jpyRub100 : 54.69;
  return Math.round(rub * 100 / rate);
}
function isPresetActive(key, f, stats) {
  const b = stats ? f.priceFinishMaxJpy : f.priceStartMaxJpy;
  switch (key) {
    case 'budget1': return b === priceMaxJpy(1000000, S.rates);
    case 'budget2': return b === priceMaxJpy(2000000, S.rates);
    case 'year2018': return f.yearMin === 2018;
    case 'year2015': return f.yearMin === 2015;
    case 'mileage100': return f.probegMaxKm === 100000;
    case 'rate45': return f.rate === '4.5';
    case 'at': return f.kppAdd === 'AT';
    case 'kei': return f.engVMax === 660;
    default: return false;
  }
}
function togglePreset(key, f, stats) {
  const on = isPresetActive(key, f, stats);
  const c = { ...f };
  if (stats) {
    if (key === 'budget1' || key === 'budget2') { if (on) delete c.priceFinishMaxJpy; else c.priceFinishMaxJpy = priceMaxJpy(key === 'budget1' ? 1000000 : 2000000, S.rates); }
  } else if (key === 'budget1' || key === 'budget2') {
    if (on) delete c.priceStartMaxJpy; else c.priceStartMaxJpy = priceMaxJpy(key === 'budget1' ? 1000000 : 2000000, S.rates);
  }
  if (key === 'year2018') { if (on) delete c.yearMin; else c.yearMin = 2018; }
  if (key === 'year2015') { if (on) delete c.yearMin; else c.yearMin = 2015; }
  if (key === 'mileage100') { if (on) delete c.probegMaxKm; else c.probegMaxKm = 100000; }
  if (key === 'rate45') { if (on) delete c.rate; else c.rate = '4.5'; }
  if (key === 'at') { if (on) delete c.kppAdd; else c.kppAdd = 'AT'; }
  if (key === 'kei') { if (on) delete c.engVMax; else c.engVMax = 660; }
  return cleanFilters({ ...c, page: 1 });
}
function brandModelsFor(brandName, limit = 6) {
  const id = NAME_TO_ID[String(brandName).toUpperCase()];
  if (!id) return [];
  const seen = new Set();
  return CAT.models.filter((m) => m[0] === id && m[1] !== 'OTHER').sort((a, b) => b[2] - a[2]).map((m) => m[1]).filter((n) => { if (seen.has(n)) return false; seen.add(n); return true; }).slice(0, limit);
}

// ---------- фильтры: чистка, чипсы ----------
const STR_KEYS = ['model', 'rate', 'kuzov', 'bid', 'kppAdd', 'colour', 'status', 'lhw', 'eqqp', 'stDt1', 'stDt2', 'sanction', 'isStat'];
const NUM_KEYS = ['yearMin', 'yearMax', 'probegMinKm', 'probegMaxKm', 'engVMin', 'engVMax', 'priceStartMinJpy', 'priceStartMaxJpy', 'priceFinishMinJpy', 'priceFinishMaxJpy'];
function cleanFilters(f) {
  const out = {};
  f = f || {};
  for (const k of STR_KEYS) if (f[k] !== undefined && f[k] !== null && String(f[k]).trim() !== '') out[k] = String(f[k]).trim();
  for (const k of NUM_KEYS) {
    if (f[k] !== undefined && f[k] !== null && f[k] !== '') { const n = Number(f[k]); if (isFinite(n)) out[k] = n; }
  }
  if (Array.isArray(f.vendors) && f.vendors.length) out.vendors = f.vendors.slice();
  if (Array.isArray(f.auctions) && f.auctions.length) out.auctions = f.auctions.slice();
  return out;
}
function activeCount(f) {
  let n = 0;
  if ((f.vendors || []).length) n++;
  if (f.model) n++;
  if ((f.auctions || []).length) n++;
  for (const k of ['rate', 'kuzov', 'bid', 'kppAdd', 'colour', 'status', 'lhw', 'eqqp', 'sanction']) if (f[k]) n++;
  if (f.yearMin != null || f.yearMax != null) n++;
  if (f.probegMinKm != null || f.probegMaxKm != null) n++;
  if (f.engVMin != null || f.engVMax != null) n++;
  if (f.priceStartMinJpy != null || f.priceStartMaxJpy != null) n++;
  if (f.priceFinishMinJpy != null || f.priceFinishMaxJpy != null) n++;
  if (f.stDt1 || f.stDt2) n++;
  return n;
}
function chipList(f, options) {
  const out = [];
  (f.vendors || []).forEach((v) => out.push({ key: 'vendor|' + v, label: v }));
  if (f.model) out.push({ key: 'model', label: 'Модель: ' + f.model });
  (f.auctions || []).forEach((a) => out.push({ key: 'auction|' + a, label: 'Аукцион: ' + a }));
  if (f.rate) out.push({ key: 'rate', label: 'Оценка: ' + f.rate });
  if (f.kuzov) out.push({ key: 'kuzov', label: 'Кузов: ' + f.kuzov });
  if (f.bid) out.push({ key: 'bid', label: 'Лот № ' + f.bid });
  if (f.kppAdd) out.push({ key: 'kpp_add', label: 'КПП: ' + labelKpp(f.kppAdd) });
  if (f.colour) out.push({ key: 'colour', label: 'Цвет: ' + labelColour(f.colour, options) });
  if (f.status) out.push({ key: 'status', label: 'Статус: ' + labelStatus(f.status, options) });
  if (f.yearMin != null || f.yearMax != null) {
    const l = f.yearMin != null && f.yearMax != null ? `${f.yearMin}–${f.yearMax}` : f.yearMin != null ? 'от ' + f.yearMin : 'до ' + f.yearMax;
    out.push({ key: 'year', label: 'Год: ' + l });
  }
  const rng = (min, max, unit) => (min != null && max != null ? fmtGrouped(min) + '–' + fmtGrouped(max) : min != null ? 'от ' + fmtGrouped(min) : 'до ' + fmtGrouped(max)) + ' ' + unit;
  if (f.probegMinKm != null || f.probegMaxKm != null) out.push({ key: 'probeg', label: 'Пробег: ' + rng(f.probegMinKm, f.probegMaxKm, 'км') });
  if (f.engVMin != null || f.engVMax != null) out.push({ key: 'eng_v', label: 'Объём: ' + rng(f.engVMin, f.engVMax, 'см³') });
  const jr = (min, max) => min != null && max != null ? `¥${fmtGrouped(min)}–¥${fmtGrouped(max)}` : min != null ? 'от ¥' + fmtGrouped(min) : 'до ¥' + fmtGrouped(max);
  if (f.priceStartMinJpy != null || f.priceStartMaxJpy != null) out.push({ key: 'price_start', label: 'Старт: ' + jr(f.priceStartMinJpy, f.priceStartMaxJpy) });
  if (f.priceFinishMinJpy != null || f.priceFinishMaxJpy != null) out.push({ key: 'price_finish', label: 'Продано: ' + jr(f.priceFinishMinJpy, f.priceFinishMaxJpy) });
  if (f.lhw) out.push({ key: 'lhw', label: 'Широкие строки: ' + f.lhw });
  if (f.eqqp) out.push({ key: 'eqqp', label: 'Комплектация: ' + f.eqqp });
  if (f.stDt1 || f.stDt2) out.push({ key: 'st_dt', label: 'Дата: ' + [f.stDt1, f.stDt2].filter(Boolean).join(' – ') });
  if (f.sanction) out.push({ key: 'sanction', label: 'Санкционный: ' + f.sanction });
  return out;
}
function removeChipKey(f, key) {
  const c = { ...f };
  if (key.startsWith('vendor|')) c.vendors = (c.vendors || []).filter((v) => v !== key.slice(7));
  else if (key.startsWith('auction|')) c.auctions = (c.auctions || []).filter((v) => v !== key.slice(8));
  else {
    const map = { model: 'model', rate: 'rate', kuzov: 'kuzov', bid: 'bid', kpp_add: 'kppAdd', colour: 'colour', status: 'status', lhw: 'lhw', eqqp: 'eqqp', sanction: 'sanction' };
    if (map[key]) delete c[map[key]];
    else if (key === 'year') { delete c.yearMin; delete c.yearMax; }
    else if (key === 'probeg') { delete c.probegMinKm; delete c.probegMaxKm; }
    else if (key === 'eng_v') { delete c.engVMin; delete c.engVMax; }
    else if (key === 'price_start') { delete c.priceStartMinJpy; delete c.priceStartMaxJpy; }
    else if (key === 'price_finish') { delete c.priceFinishMinJpy; delete c.priceFinishMaxJpy; }
    else if (key === 'st_dt') { delete c.stDt1; delete c.stDt2; }
  }
  return cleanFilters({ ...c, page: 1 });
}
function mergeParsed(cur, parsed) {
  const out = { ...cur };
  for (const k of ['vendors', 'auctions']) if (parsed[k] && parsed[k].length) out[k] = parsed[k];
  for (const k of ['model', 'rate', 'kuzov', 'bid', 'kppAdd', 'colour', 'status', 'yearMin', 'yearMax', 'probegMinKm', 'probegMaxKm', 'engVMin', 'engVMax', 'priceStartMinJpy', 'priceStartMaxJpy', 'priceFinishMinJpy', 'priceFinishMaxJpy', 'lhw', 'eqqp', 'stDt1', 'stDt2', 'sanction', 'isStat']) {
    if (parsed[k] !== undefined && parsed[k] !== null && parsed[k] !== '') out[k] = parsed[k];
  }
  out.page = 1;
  return cleanFilters(out);
}
function defaultSavedName(f, options) {
  if (!activeCount(f)) return 'Все лоты';
  return chipList(f, options).map((c) => c.label).join(' · ').slice(0, 80);
}

// app_03_views_list.js
// ---------- сводка статистики (порт StatsCalculator.kt) ----------
function summarize(lots, maxYear = 10, maxMod = 5) {
  const sold = (lots || []).filter((l) => l.sold && l.priceFinishJpy > 0);
  const prices = sold.map((l) => l.priceFinishJpy);
  const avgRound = (sum, cnt) => cnt <= 0 ? 0 : Math.floor((sum * 2 + cnt) / (2 * cnt));
  const bucket = (label, vals) => ({ label, count: vals.length, avgJpy: avgRound(vals.reduce((a, b) => a + b, 0), vals.length), minJpy: Math.min(...vals), maxJpy: Math.max(...vals) });
  const byYearRaw = new Map(), byModRaw = new Map();
  for (const l of sold) {
    const y = String(l.year || '').trim();
    if (y) { if (!byYearRaw.has(y)) byYearRaw.set(y, []); byYearRaw.get(y).push(l.priceFinishJpy); }
    const m = String(l.modelCode || '').trim() || '—';
    if (!byModRaw.has(m)) byModRaw.set(m, []);
    byModRaw.get(m).push(l.priceFinishJpy);
  }
  const byYear = [...byYearRaw.entries()].map(([k, v]) => bucket(k, v)).sort((a, b) => a.label < b.label ? -1 : a.label > b.label ? 1 : 0).slice(-Math.max(1, maxYear));
  const byModification = [...byModRaw.entries()].map(([k, v]) => bucket(k, v)).sort((a, b) => (b.count - a.count) || (a.label < b.label ? -1 : 1)).slice(0, Math.max(1, maxMod));
  return { loadedCount: (lots || []).length, soldCount: sold.length, avgJpy: avgRound(prices.reduce((a, b) => a + b, 0), prices.length), minJpy: prices.length ? Math.min(...prices) : 0, maxJpy: prices.length ? Math.max(...prices) : 0, byYear, byModification };
}

// ---------- каркас: верхняя панель, навигация ----------
function renderTopbar() {
  const t = $('#topbar');
  t.innerHTML = `<div class="brand" onclick="App.goTab('auctions')"><div class="logo-badge">Y</div><span>Yuvan</span></div>
    <div class="seg">
      <button id="seg-au" class="${S.tab === 'auctions' ? 'active' : ''}" onclick="App.goTab('auctions')">Аукционы</button>
      <button id="seg-st" class="${S.tab === 'st' ? 'active' : ''}" onclick="App.goTab('st')">Статистика</button>
    </div>
    <select class="cur-select" onchange="App.setCurrency(this.value)" title="Валюта">${CURRENCIES.map((c) => `<option value="${c}" ${S.currency === c ? 'selected' : ''}>${CUR_LABEL[c]}</option>`).join('')}</select>`;
}
function updateTopbar() {
  const a = $('#seg-au'), s = $('#seg-st');
  if (a) a.classList.toggle('active', S.tab === 'auctions');
  if (s) s.classList.toggle('active', S.tab === 'st');
}
function renderNav() {
  $('#navbar').innerHTML = NAV.map((n) => `<button class="nav-btn ${S.tab === n.id ? 'active' : ''}" data-tab="${n.id}" onclick="App.goTab('${n.id}')">${ICON[n.icon]}<span>${n.label}</span></button>`).join('');
}
function updateNav() {
  $$('#navbar .nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === S.tab));
  $('#navbar').classList.toggle('hidden', !!S.view);
}
function setCurrency(cur) {
  S.currency = cur; LS.set('currency', cur);
  log('UI', 'Валюта', cur);
  if (S.tab === 'profile') renderMain(); else if (S.view === 'detail') renderDetail(); else renderMain();
}

// ---------- главный рендер ----------
function render() {
  if (!S || !S.cookie) return;
  updateNav();
  if (S.view === 'detail') { renderDetail(); return; }
  if (S.view === 'dev') { renderDev(); return; }
  renderMain();
}
function renderMain() {
  updateNav();
  const v = $('#view');
  if (S.tab === 'favorites') { v.innerHTML = viewFavorites(); window.scrollTo(0, 0); return; }
  if (S.tab === 'profile') { v.innerHTML = viewProfile(); afterRenderProfile(); window.scrollTo(0, 0); return; }
  const kind = S.tab === 'st' ? 'st' : 'au';
  v.innerHTML = viewList(kind);
  window.scrollTo(0, 0);
}
function goTab(tab) {
  if (S.view === 'dev') { S.view = ''; }
  S.view = ''; S.detail = null;
  const changed = S.tab !== tab;
  S.tab = tab;
  updateTopbar(); updateNav();
  renderMain();
  if (tab === 'favorites') { loadFavorites(); return; }
  if (tab === 'auctions' && (!S.au.data || changed) && !S.au.loading && !S.au.data) loadList('au');
  if (tab === 'st' && !S.st.data && !S.st.loading) loadList('st');
}

// ---------- список лотов (аукционы / статистика) ----------
function sortOptions(stats) { return stats ? SORTS_ST : SORTS_AU; }
function viewList(kind) {
  const st = S[kind], isStats = kind === 'st';
  const d = st.data, lots = d && d.lots ? d.lots : [];
  const total = parseInt(d && d.navi ? d.navi.rows : 0, 10) || lots.length;
  const limit = parseInt(d && d.navi ? d.navi.limit_step : st.listSize, 10) || st.listSize;
  const pages = Math.max(1, Math.ceil(total / limit));
  const chips = chipList(st.filters, st.options);
  const presets = QUICK_PRESETS.map((p) => `<span class="chip ${isPresetActive(p.key, st.filters, isStats) ? 'active' : ''}" onclick="App.togglePresetAction('${kind}', '${p.key}')">${esc(p.label)}</span>`).join('');
  let brandHtml = '';
  if (!isStats) {
    const vendors = st.filters.vendors || [];
    const brandChips = `<span class="chip ${!vendors.length && !st.filters.model ? 'active' : ''}" onclick="App.clearBrands('au')">Все марки</span>` +
      POPULAR_BRANDS.map((b) => `<span class="chip ${vendors.includes(b) ? 'active' : ''}" onclick="App.toggleBrand('au', ${J(b)})">${esc(b)}</span>`).join('');
    const brand = vendors.length === 1 ? vendors[0] : null;
    const modelChips = brand ? brandModelsFor(brand).map((m) => `<span class="chip ${st.filters.model === m.toUpperCase() ? 'active' : ''}" onclick="App.toggleModel('au', ${J(m.toUpperCase())})">${esc(m)}</span>`).join('') : '';
    brandHtml = `<div class="chips mt">${brandChips}</div>${modelChips ? `<div class="chips mt">${modelChips}</div>` : ''}`;
  }
  const savedCount = S.saved.filter((x) => (x.section === 'stats') === isStats).length;
  return `
  <section class="glass hero">
    <div class="search-row">
      <input id="search-${kind}" class="search-input" placeholder="${isStats ? 'Например: Honda Fit 2018-2022' : 'Например: Honda Fit до 1 млн ₽'}" value="${esc(st.query)}"
        oninput="App.onQuery('${kind}', this.value)" onfocus="App.onFocusQuery('${kind}')" onblur="setTimeout(()=>App.hideSuggest('${kind}'),180)"
        onkeydown="if(event.key==='Enter'){this.blur();App.doSearch('${kind}');}" autocomplete="off" enterkeyhint="search">
      <button class="btn primary" onclick="App.doSearch('${kind}')">Найти</button>
    </div>
    <div id="suggest-${kind}"></div>
    <div class="chips mt">${presets}</div>
    <div class="chips mt"><span class="chip" onclick="App.openVehiclePicker('${kind}')">Подбор по каталогу: Марка → Модель → Поколение → Год → Комплектация</span></div>
    ${brandHtml}
  </section>
  <div class="toolbar">
    <button class="btn" onclick="App.openFilters('${kind}')">Фильтры (${activeCount(st.filters)})</button>
    <button class="btn" onclick="App.openSaved('${kind}')">Сохранённые (${savedCount})</button>
    ${S.compare.length ? `<button class="btn" onclick="App.openCompare()">Сравнение (${S.compare.length})</button>` : ''}
    ${(chips.length || st.query) ? `<button class="btn ghost small" onclick="App.resetAll('${kind}')">Сбросить всё</button>` : ''}
    <span class="spacer"></span>
    <select style="width:auto;padding:8px 10px;border-radius:12px;font-size:12.5px" title="Сортировка" onchange="App.setSort('${kind}', this.value)">
      ${sortOptions(isStats).map((o) => `<option value="${esc(o.v)}" ${st.sort === o.v ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}
    </select>
    ${isStats ? '' : `<select style="width:auto;padding:8px 10px;border-radius:12px;font-size:12.5px" title="Лотов на странице" onchange="App.setListSize('${kind}', this.value)">
      <option value="20" ${st.listSize === 20 ? 'selected' : ''}>20 / стр.</option><option value="50" ${st.listSize === 50 ? 'selected' : ''}>50 / стр.</option></select>`}
  </div>
  ${chips.length ? `<div class="chips">${chips.map((c) => `<span class="chip" onclick="App.removeChip('${kind}', ${J(c.key)})">${esc(c.label)} <span class="x">✕</span></span>`).join('')}</div>` : ''}
  <div class="counter">${st.loading && !d ? 'Загружаем…' : d ? `Найдено: ${fmtGrouped(total)} лотов · стр. ${st.page} из ${pages}` : ''}</div>
  ${st.error ? `<div class="glass panel error-box">${esc(st.error)} <button class="btn small" onclick="App.loadList('${kind}')">Повторить</button></div>` : ''}
  ${st.loading && !d ? '<div class="spinner"></div>' : ''}
  ${isStats && d ? viewStatsSummary(d, total) : ''}
  ${!st.loading && d && !lots.length && !st.error ? `<div class="glass empty"><div class="big">Ничего не найдено</div><div>Попробуйте изменить запрос или сбросить фильтры.</div>
      <div class="chips" style="justify-content:center;margin-top:12px"><button class="btn small" onclick="App.resetAll('${kind}')">Сбросить всё</button><button class="btn small" onclick="App.openFilters('${kind}')">Все фильтры</button></div></div>` : ''}
  ${lots.length ? `<div class="lot-grid">${lots.map((l) => lotCard(l, isStats, [((st.filters.vendors || [])[0] || ''), st.filters.model || ''].filter(Boolean).join(' '))).join('')}</div>` : ''}
  ${d && pages > 1 ? `<div class="pager"><button class="btn small" ${st.page <= 1 ? 'disabled' : ''} onclick="App.goPage('${kind}', ${st.page - 1})">← Назад</button>
      <span class="muted">Стр. ${st.page} из ${pages}</span>
      <button class="btn small" ${st.page >= pages ? 'disabled' : ''} onclick="App.goPage('${kind}', ${st.page + 1})">Вперёд →</button></div>` : ''}
  `;
}

function viewStatsSummary(d, total) {
  const lots = d.lots || [];
  const sum = summarize(lots);
  const cards = `<div class="summary-grid">
    <div class="glass stat-card"><div class="stat-val">${fmtMoney(sum.avgJpy)}</div><div class="stat-lbl">Средняя цена продажи</div></div>
    <div class="glass stat-card"><div class="stat-val">${fmtMoney(sum.minJpy)}</div><div class="stat-lbl">Минимум</div></div>
    <div class="glass stat-card"><div class="stat-val">${fmtMoney(sum.maxJpy)}</div><div class="stat-lbl">Максимум</div></div>
    <div class="glass stat-card"><div class="stat-val">${sum.soldCount} из ${sum.loadedCount}</div><div class="stat-lbl">Продано (в срезе)</div></div>
    <div class="glass stat-card"><div class="stat-val">${fmtGrouped(total)}</div><div class="stat-lbl">Всего в архиве по запросу</div></div>
  </div>`;
  const maxAvg = Math.max(1, ...sum.byYear.map((b) => b.avgJpy));
  const chart = sum.byYear.length ? `<div class="chart">${sum.byYear.map((b) => `<div class="bar-row"><span>${esc(b.label)}</span><div class="bar"><div class="bar-fill" style="width:${Math.max(3, Math.round(b.avgJpy * 100 / maxAvg))}%"></div></div><span class="bar-val">${fmtMoney(b.avgJpy)}</span></div>`).join('')}</div>` : '<div class="muted">В этом срезе нет проданных лотов — измените фильтры или откройте другую страницу.</div>';
  const mods = sum.byModification.length ? sum.byModification.map((b) => `<div class="mod-row"><div><b>${esc(b.label)}</b><div class="muted">${b.count} лот(ов) · ${fmtMoney(b.minJpy)} – ${fmtMoney(b.maxJpy)}</div></div><div style="text-align:right"><b>${fmtMoney(b.avgJpy)}</b><div class="muted">средняя</div></div></div>`).join('') : '<div class="muted">Нет данных по модификациям.</div>';
  return `${cards}
  <div class="detail-grid">
    <div class="glass panel"><h3>Средняя цена по годам</h3><div class="muted">Цены в ${S.currency} · лет в срезе: ${sum.byYear.length}</div>${chart}</div>
    <div class="glass panel"><h3>Сравнение модификаций</h3>${mods}</div>
  </div>`;
}

function lotCard(l, isStats, fallbackName) {
  const priceMain = isStats ? (l.priceFinishJpy || l.priceStartJpy) : (l.priceFinishJpy > 0 ? l.priceFinishJpy : l.priceStartJpy);
  const displayName = l.name || (fallbackName ? fallbackName : (l.modelCode || l.lotNo ? 'Лот № ' + l.lotNo : 'Лот ' + l.id));
  const inCompare = S.compare.some((c) => c.id === l.id);
  const tags = [l.grade, l.equip, l.kpp, '№ ' + l.lotNo].filter((x) => x && String(x).trim()).slice(0, 4).map((t) => `<span class="tag">${esc(t)}</span>`).join('');
  const subs = [];
  if (l.priceFinishJpy > 0 && !isStats) subs.push('ставка ' + fmtMoney(l.priceFinishJpy));
  if (l.averageJpy > 0) subs.push('средняя ' + fmtMoney(l.averageJpy));
  if (l.sold && l.priceFinishJpy > 0) subs.push('продано');
  return `<article class="glass lot-card" onclick="App.openLot(${J(l.id)}, ${J(l.urlPrefix)})">
    <div class="lot-img">
      <div class="noimg">нет фото</div>
      ${l.photo320 ? `<img loading="lazy" src="${esc(l.photo320)}" alt="" onerror="this.style.display='none'">` : ''}
      ${l.year ? `<span class="pill">${esc(l.year)}</span>` : ''}
      ${l.rate ? `<span class="pill rate">${esc(l.rate)}</span>` : ''}
    </div>
    <div class="lot-body">
      <div class="lot-title">${esc(displayName)}</div>
      <div class="lot-sub">${esc(l.auction)}${l.auctionDate ? ' · ' + esc(fmtDateTime(l.auctionDate, l.auctionTime)) : ''}</div>
      <div class="lot-sub">${esc(fmtMileage(l.mileageKm))} · ${esc(fmtEngine(l.volumeCc, l.powerHp))}</div>
      <div class="lot-tags">${tags}${l.status ? `<span class="tag">${esc(l.status)}</span>` : ''}</div>
      <div class="price-row"><span class="price">${priceMain > 0 ? fmtMoney(priceMain) : (isStats ? 'Нет цены' : 'Цена уточняется')}</span>${subs.length ? `<span class="price-sub">${esc(subs.join(' · '))}</span>` : ''}</div>
    </div>
    <div class="lot-actions">
      <button class="btn small" onclick="event.stopPropagation();App.calcForLot(${J(l.id)}, ${J(l.urlPrefix)})">Под ключ</button>
      <button class="btn small ghost" onclick="event.stopPropagation();App.toggleCompareById(${J(l.id)})">${inCompare ? '✓ В сравнении' : 'Сравнить'}</button>
    </div>
  </article>`;
}

async function loadList(kind) {
  const st = S[kind];
  if (st.loading) return;
  if (kind === 'au' && S.tab !== 'auctions' && S.view === '') { /* фоновая загрузка */ }
  st.loading = true; st.error = '';
  if (S.view === '' && ((kind === 'au' && S.tab === 'auctions') || (kind === 'st' && S.tab === 'st'))) renderMain();
  try {
    const res = await api('search', { section: kind === 'st' ? 'stats' : 'japan', filters: st.filters, page: st.page, listSize: st.listSize, sort: st.sort || null });
    st.data = res;
    if (res.options) st.options = res.options;
    debugLog('VM', 'Список ' + (kind === 'st' ? 'статистики' : 'аукционов'), `лотов ${(res.lots || []).length} · всего ${res.navi && res.navi.rows}`);
  } catch (e) {
    st.error = e.message || 'Ошибка загрузки';
    log('ERR', 'Список ' + kind, st.error);
  } finally {
    st.loading = false;
    if (S.view === '' && ((kind === 'au' && S.tab === 'auctions') || (kind === 'st' && S.tab === 'st'))) renderMain();
  }
}

// ---------- поиск и подсказки ----------
function suggestHtml(st) {
  return st.suggest && st.suggest.length && st.showSuggest
    ? `<div class="suggest">${st.suggest.map((s) => `<div class="suggest-item" onmousedown="App.pickSuggest('${S._kind || ''}', ${J(s.insert)})"><span>${esc(s.text)}</span><span class="suggest-kind">${esc(s.kind)}</span></div>`).join('')}</div>`
    : '';
}
function onQuery(kind, val) {
  const st = S[kind]; S._kind = kind;
  st.query = val; st.suggest = suggestQuery(val, 8); st.showSuggest = true;
  const box = $('#suggest-' + kind);
  if (box) box.innerHTML = suggestHtml(st);
}
function onFocusQuery(kind) {
  const st = S[kind]; S._kind = kind;
  st.suggest = suggestQuery(st.query, 8); st.showSuggest = true;
  const box = $('#suggest-' + kind);
  if (box) box.innerHTML = suggestHtml(st);
}
function hideSuggest(kind) {
  const st = S[kind]; st.showSuggest = false;
  const box = $('#suggest-' + kind);
  if (box) box.innerHTML = '';
}
function pickSuggest(kind, text) {
  const st = S[kind]; S._kind = kind;
  st.query = text; st.showSuggest = false;
  const box = $('#suggest-' + kind);
  if (box) box.innerHTML = '';
  const inp = $('#search-' + kind); if (inp) inp.value = text;
  doSearch(kind);
}
function doSearch(kind) {
  const st = S[kind]; const isStats = kind === 'st';
  const q = String(st.query || '').trim();
  let filters = { ...st.filters };
  if (q) {
    const parsed = parseSmartQuery(q, S.rates);
    const pf = { ...parsed.filters };
    if (isStats) {
      if (pf.priceStartMaxJpy !== undefined) { pf.priceFinishMaxJpy = pf.priceStartMaxJpy; delete pf.priceStartMaxJpy; }
      if (pf.priceStartMinJpy !== undefined) { pf.priceFinishMinJpy = pf.priceStartMinJpy; delete pf.priceStartMinJpy; }
    }
    filters = mergeParsed(filters, pf);
    if (parsed.unrecognized.length) {
      log('UI', 'Умный поиск', `«${q}» → фильтров ${activeCount(filters)} · не распознано: ${parsed.unrecognized.join(' ')}`);
      toast('Не распознано: ' + parsed.unrecognized.join(', '));
    } else {
      log('UI', 'Умный поиск', `«${q}» → фильтров ${activeCount(filters)}`);
    }
  }
  st.filters = filters; st.page = 1; st.showSuggest = false;
  loadList(kind);
}
function resetAll(kind) {
  S[kind].query = ''; S[kind].filters = kind === 'st' ? { status: 'sold' } : {}; S[kind].page = 1; S[kind].showSuggest = false;
  log('UI', 'Сброс фильтров', kind);
  loadList(kind);
}
function setSort(kind, val) { S[kind].sort = val; LS.set('sort_' + kind, val); S[kind].page = 1; loadList(kind); }
function setListSize(kind, val) { S[kind].listSize = parseInt(val, 10) === 50 ? 50 : 20; S[kind].page = 1; loadList(kind); }
function goPage(kind, page) { const st = S[kind]; st.page = Math.max(1, page); loadList(kind); }
function togglePresetAction(kind, key) {
  const isStats = kind === 'st';
  S[kind].filters = togglePreset(key, S[kind].filters, isStats);
  S[kind].page = 1;
  log('UI', 'Быстрая подборка', key);
  if (S.tab === kind || (kind === 'au' && S.tab === 'auctions') || (kind === 'st' && S.tab === 'st')) renderMain();
  loadList(kind);
}
function clearBrands(kind) { const f = { ...S[kind].filters }; delete f.vendors; delete f.model; S[kind].filters = f; S[kind].page = 1; renderMain(); loadList(kind); }
function toggleBrand(kind, brand) {
  const st = S[kind]; const f = { ...st.filters }; const list = f.vendors ? f.vendors.slice() : [];
  if (list.includes(brand)) { f.vendors = list.filter((v) => v !== brand); if (!f.vendors.length) delete f.vendors; delete f.model; }
  else { f.vendors = [brand]; delete f.model; }
  st.filters = cleanFilters(f); st.page = 1; log('UI', 'Марка', f.vendors ? f.vendors.join(', ') : 'все');
  renderMain(); loadList(kind);
}
function toggleModel(kind, model) {
  const st = S[kind]; const f = { ...st.filters };
  if (f.model === model) delete f.model; else f.model = model;
  st.filters = cleanFilters(f); st.page = 1;
  renderMain(); loadList(kind);
}
function removeChip(kind, key) {
  S[kind].filters = removeChipKey(S[kind].filters, key); S[kind].page = 1;
  renderMain(); loadList(kind);
}

// ---------- поиск лота по id (кэш, избранное, сравнение) ----------
function findLot(id) {
  const pools = [S.compare, S.history, S.au.data && S.au.data.lots, S.st.data && S.st.data.lots, S.fav.data && S.fav.data.lots];
  for (const p of pools) if (p) { const f = p.find((x) => x && x.id === id); if (f) return f; }
  return null;
}
function toggleCompareById(id) {
  const idx = S.compare.findIndex((x) => x.id === id);
  if (idx >= 0) { S.compare.splice(idx, 1); toast('Убрано из сравнения'); }
  else {
    if (S.compare.length >= 3) { toast('В сравнении уже 3 лота'); return; }
    const lot = findLot(id) || (S.detail && S.detail.id === id ? S.detail : null);
    if (!lot) { toast('Лот не найден'); return; }
    S.compare.push(lot); toast('Добавлено в сравнение');
  }
  LS.set('compare', S.compare);
  log('UI', 'Сравнение', `лотов ${S.compare.length}`);
  if (S.view === 'detail') renderDetail(); else if (S.tab === 'profile') renderMain(); else renderMain();
}
function openCompare() {
  if (!S.compare.length) { toast('Сравнение пустое'); return; }
  const lots = S.compare;
  const rows = [
    ['Лот', lots.map((l) => `<img src="${esc(l.photo320 || '')}" alt=""><div class="t" style="font-weight:700;margin-top:4px">${esc(l.name || l.title || l.id)}</div>`)],
    ['Год', lots.map((l) => esc(l.year || '—'))],
    ['Пробег', lots.map((l) => esc(fmtMileage(l.mileageKm)))],
    ['Двигатель', lots.map((l) => esc(fmtEngine(l.volumeCc, l.powerHp)))],
    ['КПП / грейд', lots.map((l) => esc([l.kpp, l.grade].filter(Boolean).join(' · ') || '—'))],
    ['Оценка', lots.map((l) => esc(l.rate || '—'))],
    ['Аукцион', lots.map((l) => esc(l.auction || '—'))],
    ['Старт', lots.map((l) => fmtMoney(l.priceStartJpy))],
    ['Финиш', lots.map((l) => fmtMoney(l.priceFinishJpy))],
    ['Средняя', lots.map((l) => fmtMoney(l.averageJpy))],
    ['Статус', lots.map((l) => esc(l.status || (l.sold ? 'продан' : '—')))],
  ];
  openOverlay(`<div class="sheet wide" onclick="event.stopPropagation()">
    <div class="sheet-head"><div class="sheet-title">Сравнение лотов (${lots.length} из 3)</div><button class="btn small ghost" onclick="App.closeOverlay()">✕</button></div>
    <div class="sheet-body"><div style="overflow-x:auto"><table class="compare-table"><tbody>
      ${rows.map(([k, cells]) => `<tr><th>${esc(k)}</th>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}
      <tr><th></th>${lots.map((l) => `<td><button class="btn small" onclick="App.compareRemove(${J(l.id)})">Убрать</button></td>`).join('')}</tr>
    </tbody></table></div></div>
    <div class="sheet-foot"><button class="btn ghost" onclick="App.compareClear()">Очистить сравнение</button><span class="spacer"></span><button class="btn" onclick="App.closeOverlay()">Закрыть</button></div>
  </div>`);
}
function compareRemove(id) { S.compare = S.compare.filter((x) => x.id !== id); LS.set('compare', S.compare); if (S.compare.length) openCompare(); else closeOverlay(); render(); }
function compareClear() { S.compare = []; LS.set('compare', S.compare); closeOverlay(); renderMain(); }

// ---------- оверлеи ----------
function openOverlay(html) {
  const o = $('#overlay'); o.innerHTML = `<div class="overlay-bg" onclick="App.closeOverlay()"></div>` + html; o.classList.add('open');
}
function closeOverlay() { const o = $('#overlay'); o.classList.remove('open'); o.innerHTML = ''; }

// ---------- фильтры (лист) ----------
function openFilters(kind) {
  const st = S[kind];
  S.draftKind = kind;
  S.draft = cleanFilters(st.filters || {});
  renderFiltersModal();
}
function renderFiltersModal() {
  const kind = S.draftKind, d = S.draft, st = S[kind];
  const o = st.options || {};
  // справочники раздела + недостающие значения из общего каталога (сайт в filter иногда отдаёт только выбранный статус)
  const mergePairs = (dyn, base) => {
    const out = (dyn || []).slice(); const seen = new Set(out.map((p) => p.value));
    for (const [label, value] of base) if (!seen.has(value)) { out.push({ label, value }); seen.add(value); }
    return out;
  };
  const rates = [...new Set([...(o.rates || []), ...CAT.ra])];
  const aucts = o.auctions || CAT.au;
  const colours = mergePairs(o.colours, CAT.co);
  const statuses = mergePairs(o.statuses, CAT.st);
  const kpps = mergePairs(o.kpp, CAT.kp);
  const selOpts = (arr, val, ph) => `<option value="">${ph}</option>` + arr.map((v) => `<option value="${esc(v)}" ${String(val || '') === String(v) ? 'selected' : ''}>${esc(v)}</option>`).join('');
  const pairOpts = (arr, val, ph) => `<option value="">${ph}</option>` + arr.map((p) => `<option value="${esc(p.value)}" ${String(val || '') === String(p.value) ? 'selected' : ''}>${esc(p.label)}</option>`).join('');
  const brandsSelected = d.vendors || [];
  const brandsHtml = CAT.m.map(([id, name]) => `<span class="chip ${brandsSelected.includes(name) ? 'active' : ''}" data-brand="${esc(name)}" onclick="App.draftToggleBrand(${J(name)}, this)">${esc(name)}</span>`).join('');
  const aucSelected = d.auctions || [];
  const aucHtml = aucts.map((a) => `<span class="chip ${aucSelected.includes(a) ? 'active' : ''}" data-auc="${esc(a)}" onclick="App.draftToggleAuction(${J(a)}, this)">${esc(a)}</span>`).join('');
  openOverlay(`<div class="sheet" onclick="event.stopPropagation()">
    <div class="sheet-head"><div class="sheet-title">Фильтры · ${kind === 'st' ? 'Статистика' : 'Аукционы'}</div><button class="btn small ghost" onclick="App.closeOverlay()">✕</button></div>
    <div class="sheet-body">
      <div class="section-title">Марка и модель</div>
      <input placeholder="Поиск марки…" oninput="App.domFilter('f-brands', this.value, 'brand')" autocomplete="off">
      <div class="chips-box" id="f-brands"><div class="chips">${brandsHtml}</div></div>
      <select id="f-model" onchange="App.draftSet('model', this.value)">${modelSelectOptions(d.model)}</select>
      <div class="section-title">Аукционы</div>
      <input placeholder="Поиск аукциона…" oninput="App.domFilter('f-auctions', this.value, 'auc')" autocomplete="off">
      <div class="chips-box" id="f-auctions"><div class="chips">${aucHtml}</div></div>
      <div class="section-title">Основные</div>
      <div class="grid2">
        <label class="field"><span>Оценка</span><select onchange="App.draftSet('rate', this.value)">${selOpts(rates, d.rate, 'Любая')}</select></label>
        <label class="field"><span>КПП</span><select onchange="App.draftSet('kppAdd', this.value)">${pairOpts(kpps, d.kppAdd, 'Любая')}</select></label>
        <label class="field"><span>Статус</span><select onchange="App.draftSet('status', this.value)">${pairOpts(statuses, d.status, 'Любой')}</select></label>
        <label class="field"><span>Цвет</span><select onchange="App.draftSet('colour', this.value)">${pairOpts(colours, d.colour, 'Любой')}</select></label>
        <label class="field"><span>Кузов (код)</span><input value="${esc(d.kuzov || '')}" placeholder="например DBA-NSP160" oninput="App.draftSet('kuzov', this.value)"></label>
        <label class="field"><span>№ аукционного листа</span><input value="${esc(d.bid || '')}" inputmode="numeric" placeholder="38111" oninput="App.draftSet('bid', this.value)"></label>
      </div>
      <div class="section-title">Диапазоны</div>
      <div class="grid2">
        <label class="field"><span>Год от</span><input type="number" inputmode="numeric" value="${d.yearMin ?? ''}" oninput="App.draftSet('yearMin', this.value, 'int')"></label>
        <label class="field"><span>Год до</span><input type="number" inputmode="numeric" value="${d.yearMax ?? ''}" oninput="App.draftSet('yearMax', this.value, 'int')"></label>
        <label class="field"><span>Пробег от, км</span><input type="number" inputmode="numeric" value="${d.probegMinKm ?? ''}" oninput="App.draftSet('probegMinKm', this.value, 'int')"></label>
        <label class="field"><span>Пробег до, км</span><input type="number" inputmode="numeric" value="${d.probegMaxKm ?? ''}" oninput="App.draftSet('probegMaxKm', this.value, 'int')"></label>
        <label class="field"><span>Объём от, см³</span><input type="number" inputmode="numeric" value="${d.engVMin ?? ''}" oninput="App.draftSet('engVMin', this.value, 'int')"></label>
        <label class="field"><span>Объём до, см³</span><input type="number" inputmode="numeric" value="${d.engVMax ?? ''}" oninput="App.draftSet('engVMax', this.value, 'int')"></label>
        <label class="field"><span>Старт от, ¥</span><input type="number" inputmode="numeric" value="${d.priceStartMinJpy ?? ''}" oninput="App.draftSet('priceStartMinJpy', this.value, 'int')"></label>
        <label class="field"><span>Старт до, ¥</span><input type="number" inputmode="numeric" value="${d.priceStartMaxJpy ?? ''}" oninput="App.draftSet('priceStartMaxJpy', this.value, 'int')"></label>
        <label class="field"><span>Продано от, ¥</span><input type="number" inputmode="numeric" value="${d.priceFinishMinJpy ?? ''}" oninput="App.draftSet('priceFinishMinJpy', this.value, 'int')"></label>
        <label class="field"><span>Продано до, ¥</span><input type="number" inputmode="numeric" value="${d.priceFinishMaxJpy ?? ''}" oninput="App.draftSet('priceFinishMaxJpy', this.value, 'int')"></label>
      </div>
      <div class="section-title">Дополнительно</div>
      <div class="grid2">
        <label class="field"><span>Широкие строки (lhw)</span><select onchange="App.draftSet('lhw', this.value)"><option value="">Любое</option><option value="0" ${d.lhw === '0' ? 'selected' : ''}>Нет</option><option value="1" ${d.lhw === '1' ? 'selected' : ''}>Да</option></select></label>
        <label class="field"><span>Санкционный (sanction)</span><select onchange="App.draftSet('sanction', this.value)"><option value="">Любое</option><option value="0" ${d.sanction === '0' ? 'selected' : ''}>Нет</option><option value="1" ${d.sanction === '1' ? 'selected' : ''}>Да</option></select></label>
        <label class="field"><span>Комплектация</span><input value="${esc(d.eqqp || '')}" placeholder="например RS, LX" oninput="App.draftSet('eqqp', this.value)"></label>
        <label class="field"><span>Дата торгов от</span><input value="${esc(d.stDt1 || '')}" placeholder="ГГГГ-ММ-ДД" oninput="App.draftSet('stDt1', this.value)"></label>
        <label class="field"><span>Дата торгов до</span><input value="${esc(d.stDt2 || '')}" placeholder="ГГГГ-ММ-ДД" oninput="App.draftSet('stDt2', this.value)"></label>
      </div>
    </div>
    <div class="sheet-foot"><button class="btn ghost" onclick="App.resetDraft()">Сбросить</button><span class="spacer"></span><button class="btn primary" onclick="App.applyFilters()">Применить</button></div>
  </div>`);
}
function modelSelectOptions(currentModel) {
  const d = S.draft || {};
  const vendors = d.vendors || [];
  let models;
  if (vendors.length) {
    const ids = new Set(vendors.map((v) => NAME_TO_ID[String(v).toUpperCase()]).filter(Boolean));
    models = CAT.models.filter((m) => ids.has(m[0]) && m[1] !== 'OTHER');
  } else models = CAT.models.filter((m) => m[1] !== 'OTHER');
  models = models.slice().sort((a, b) => b[2] - a[2]);
  const seen = new Set();
  let opts = '<option value="">Любая модель</option>';
  for (const m of models) {
    const name = String(m[1]).toUpperCase();
    if (seen.has(name)) continue; seen.add(name);
    opts += `<option value="${esc(name)}" ${currentModel === name ? 'selected' : ''}>${esc(m[1])} (${m[2]})</option>`;
  }
  if (currentModel && !seen.has(currentModel)) opts += `<option value="${esc(currentModel)}" selected>${esc(currentModel)}</option>`;
  return opts;
}
function draftSet(key, val, type) {
  if (!S.draft) return;
  if (val === '' || val === null || val === undefined) { delete S.draft[key]; return; }
  if (type === 'int') { const n = parseInt(val, 10); if (isNaN(n)) delete S.draft[key]; else S.draft[key] = n; }
  else S.draft[key] = String(val).trim() || undefined;
  if (S.draft[key] === undefined) delete S.draft[key];
}
function domFilter(boxId, q, attr) {
  q = String(q || '').toLowerCase();
  const box = $('#' + boxId); if (!box) return;
  $$('.chip', box).forEach((c) => {
    const text = String(c.dataset[attr] || '').toLowerCase();
    c.style.display = !q || text.includes(q) ? '' : 'none';
  });
}
function draftToggleBrand(name, el) {
  if (!S.draft) return;
  const list = S.draft.vendors ? S.draft.vendors.slice() : [];
  const i = list.indexOf(name);
  if (i >= 0) list.splice(i, 1); else list.push(name);
  if (list.length) S.draft.vendors = list; else delete S.draft.vendors;
  if (el) el.classList.toggle('active', list.includes(name));
  delete S.draft.model;
  const sel = $('#f-model'); if (sel) sel.innerHTML = modelSelectOptions('');
}
function draftToggleAuction(name, el) {
  if (!S.draft) return;
  const list = S.draft.auctions ? S.draft.auctions.slice() : [];
  const i = list.indexOf(name);
  if (i >= 0) list.splice(i, 1); else list.push(name);
  if (list.length) S.draft.auctions = list; else delete S.draft.auctions;
  if (el) el.classList.toggle('active', list.includes(name));
}
function applyFilters() {
  const kind = S.draftKind;
  S[kind].filters = cleanFilters(S.draft || {});
  S[kind].page = 1;
  S.draft = null;
  closeOverlay();
  log('UI', 'Фильтры применены', `групп ${activeCount(S[kind].filters)}`);
  renderMain();
  loadList(kind);
}
function resetDraft() {
  S.draft = S.draftKind === 'st' ? { status: 'sold' } : {};
  renderFiltersModal();
}

// ---------- подбор по каталогу (дром-стиль: марка → модель → поколение → год → комплектация) ----------
function openVehiclePicker(kind) {
  S.vp = { kind, brand: null, model: null, gen: null, q: '' };
  renderVehiclePicker();
}
function vpApply(f) {
  const kind = S.vp.kind;
  S[kind].filters = cleanFilters(mergeParsed(S[kind].filters || {}, f));
  S[kind].page = 1;
  closeOverlay();
  log('UI', 'Подбор по каталогу', `фильтров ${activeCount(S[kind].filters)}`);
  S.tab = kind === 'st' ? 'st' : 'auctions'; S.view = '';
  updateTopbar(); updateNav(); renderMain(); loadList(kind);
}
function vpPickBrand(name) { S.vp.brand = name; S.vp.model = null; S.vp.gen = null; S.vp.q = ''; renderVehiclePicker(); }
function vpPickModel(name) { S.vp.model = name; S.vp.gen = null; S.vp.q = ''; renderVehiclePicker(); }
function vpPickGen(i, code) {
  const vc = vcData(); if (!vc) return;
  const b = vc.brands.find((x) => x.name === S.vp.brand);
  const m = b && b.models.find((x) => x.name === S.vp.model);
  if (i < 0 && b && m) { vpApply({ vendors: [b.name.toUpperCase()], model: String(m.name).toUpperCase() }); return; }
  const g = m && m.generations[i]; if (!g) return;
  const f = { vendors: [b.name.toUpperCase()], model: String(m.name).toUpperCase() };
  if (code) f.kuzov = code; else if ((g.body_codes || []).length === 1) f.kuzov = String(g.body_codes[0]).toUpperCase();
  if (g.year_from != null) f.yearMin = g.year_from;
  if (g.year_to != null) f.yearMax = g.year_to;
  vpApply(f);
}
function vpPickTrim(i, ti, code) {
  const vc = vcData(); if (!vc) return;
  const b = vc.brands.find((x) => x.name === S.vp.brand);
  const m = b && b.models.find((x) => x.name === S.vp.model);
  const g = m && m.generations[i]; const t = g && g.trims[ti]; if (!g || !t) return;
  const f = { vendors: [b.name.toUpperCase()], model: String(m.name).toUpperCase(), eqqp: t.eqqp || t.name };
  if (code) f.kuzov = code; else if ((g.body_codes || []).length === 1) f.kuzov = String(g.body_codes[0]).toUpperCase();
  if (g.year_from != null) f.yearMin = g.year_from; if (g.year_to != null) f.yearMax = g.year_to;
  vpApply(f);
}
function vpSearch(val) {
  S.vp.q = String(val || '').trim().toLowerCase();
  const body = $('#vp-list');
  if (body) body.innerHTML = vpHtmlList();
}
function vpHtmlList() {
  const vc = vcData(); if (!vc) return '<div class="muted">Каталог не загружен</div>';
  const vp = S.vp, q = vp.q;
  const b = vp.brand ? vc.brands.find((x) => x.name === vp.brand) : null;
  const m = b && vp.model ? b.models.find((x) => x.name === vp.model) : null;
  if (!b) {
    const list = vc.brands.filter((x) => !q || x.name.toLowerCase().includes(q) || (x.aliases || []).some((a) => String(a).toLowerCase().includes(q)));
    return `<div class="chips">${list.map((x) => `<span class="chip" onclick="App.vpPickBrand(${J(x.name)})">${esc(x.name)} <span class="muted">${x.models.length}</span></span>`).join('')}</div>`;
  }
  if (!m) {
    const models = b.models.filter((x) => !q || x.name.toLowerCase().includes(q) || (x.aliases || []).some((a) => String(a).toLowerCase().includes(q)));
    return `<div class="chips"><span class="chip" onclick="App.vpPickBrand(${J(vp.brand)})">← ${esc(b.name)}</span></div>` +
      `<div class="chips mt">${models.map((x) => `<span class="chip" onclick="App.vpPickModel(${J(x.name)})">${esc(x.name)} <span class="muted">${x.count || ''}</span>${x.catalog_status !== 'loaded' ? ' <span class="muted">· не загружены</span>' : ''}</span>`).join('')}</div>`;
  }
  const head = `<div class="chips"><span class="chip" onclick="App.vpPickBrand(${J(vp.brand)})">← ${esc(b.name)}</span><span class="chip" onclick="App.vpPickModel(${J(vp.model)})">${esc(m.name)}</span></div>`;
  if (!(m.generations || []).length) {
    return head + `<div class="glass panel mt">Поколения и комплектации не загружены (${esc(m.catalog_note || 'нет данных drom.ru')}). Доступен выбор марки, модели и года.</div>` +
      `<div class="row mt"><button class="btn primary" onclick="App.vpPickGen(-1)">Применить марку и модель</button></div>`;
  }
  const genHtml = m.generations.map((g, i) => {
    const codes = (g.body_codes || []).map((c) => `<span class="chip" onclick="App.vpPickGen(${i}, ${J(c)})">${esc(c)}</span>`).join(' ');
    const trims = (g.trims || []).length
      ? `<div class="chips mt">${g.trims.map((t, ti) => `<span class="chip" onclick="App.vpPickTrim(${i}, ${ti})">${esc(t.name)}</span>`).join('')}</div>`
      : `<div class="muted">Комплектации не загружены</div>`;
    return `<div class="glass panel mt"><div><b>${esc(g.name)}</b></div><div class="muted">${esc(g.years || '')} · кузова: ${esc((g.body_codes || []).join(', ') || '—')}</div>
      <div class="chips mt"><span class="chip active" onclick="App.vpPickGen(${i})">Модель + годы</span>${codes}</div>${trims}</div>`;
  }).join('');
  return head + genHtml;
}
function renderVehiclePicker() {
  const kind = S.vp.kind;
  openOverlay(`<div class="sheet" onclick="event.stopPropagation()">
    <div class="sheet-head"><div class="sheet-title">Подбор по каталогу · ${kind === 'st' ? 'Статистика' : 'Аукционы'}</div><button class="btn small ghost" onclick="App.closeOverlay()">✕</button></div>
    <div class="sheet-body">
      <input id="vp-q" placeholder="Поиск марки или модели…" value="${esc(S.vp.q)}" oninput="App.vpSearch(this.value)" autocomplete="off">
      <div id="vp-list" class="mt">${vpHtmlList()}</div>
    </div>
    <div class="sheet-foot"><span class="muted">Все ${(vcData() && vcData().brands.length) || 0} марок и ${((vcData() && vcData().brands) || []).reduce((n, b) => n + b.models.length, 0)} моделей</span><span class="spacer"></span><button class="btn" onclick="App.closeOverlay()">Закрыть</button></div>
  </div>`);
}

// ---------- сохранённые поиски ----------
function openSaved(kind) {
  S.draftKind = kind;
  renderSavedModal(kind, defaultSavedName(S[kind].filters, S[kind].options));
}
function renderSavedModal(kind, nameDefault) {
  const section = kind === 'st' ? 'stats' : 'japan';
  const items = S.saved.filter((x) => x.section === section);
  const nameVal = nameDefault !== undefined ? nameDefault : '';
  openOverlay(`<div class="sheet" onclick="event.stopPropagation()">
    <div class="sheet-head"><div class="sheet-title">Сохранённые поиски · ${kind === 'st' ? 'Статистика' : 'Аукционы'}</div><button class="btn small ghost" onclick="App.closeOverlay()">✕</button></div>
    <div class="sheet-body">
      <div class="saved-item">
        <div class="section-title">Сохранить текущий поиск</div>
        <input id="saved-name" value="${esc(nameVal)}" placeholder="Название поиска">
        <button class="btn primary small" onclick="App.saveCurrentSearch('${kind}')">Сохранить текущий</button>
      </div>
      ${items.length ? items.map((it) => {
        const idx = S.saved.indexOf(it);
        const labels = chipList(it.filters || {}, null).map((c) => c.label);
        return `<div class="saved-item">
          <div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><b>${esc(it.name)}</b>${it.newCount > 0 ? `<span class="chip active" style="padding:3px 8px;font-size:11px">Новых: ${it.newCount}</span>` : ''}</div>
          <div class="muted">${esc(labels.length ? labels.join(' · ') : 'Все лоты')}</div>
          <div class="row">
            <button class="btn small primary" onclick="App.applySaved(${idx})">Применить</button>
            <button class="btn small" onclick="App.checkSaved(${idx})">Проверить новые лоты</button>
            <button class="btn small ghost danger" onclick="App.deleteSaved(${idx})">Удалить</button>
          </div>
        </div>`;
      }).join('') : '<div class="muted" style="text-align:center;padding:8px">Сохранённых поисков пока нет.</div>'}
    </div>
    <div class="sheet-foot"><span class="spacer"></span><button class="btn" onclick="App.closeOverlay()">Закрыть</button></div>
  </div>`);
}
function saveCurrentSearch(kind) {
  const nameInp = $('#saved-name');
  const name = (nameInp && nameInp.value.trim()) || defaultSavedName(S[kind].filters, S[kind].options);
  const st = S[kind];
  const ids = st.data && st.data.lots ? st.data.lots.slice(0, 20).map((l) => l.id) : [];
  const item = { id: Date.now() + '' + Math.floor(Math.random() * 1000), name, section: kind === 'st' ? 'stats' : 'japan', filters: cleanFilters(st.filters || {}), ids, total: parseInt(st.data && st.data.navi ? st.data.navi.rows : 0, 10) || 0, newCount: 0 };
  S.saved.unshift(item); LS.set('saved', S.saved);
  toast('Поиск сохранён');
  log('UI', 'Сохранённый поиск', name);
  renderSavedModal(kind, '');
  if (S.tab !== 'profile') renderMain();
}
function applySaved(idx) {
  const it = S.saved[idx]; if (!it) return;
  const kind = it.section === 'stats' ? 'st' : 'au';
  S[kind].filters = cleanFilters(it.filters || {}); S[kind].query = ''; S[kind].page = 1;
  closeOverlay();
  S.tab = kind === 'st' ? 'st' : 'auctions'; S.view = '';
  updateTopbar(); updateNav(); renderMain(); loadList(kind);
}
async function checkSaved(idx) {
  const it = S.saved[idx]; if (!it) return;
  toast('Проверяем новые лоты…');
  try {
    const res = await api('search', { section: it.section, filters: it.filters || {}, page: 1, listSize: 20 });
    const ids = (res.lots || []).map((l) => l.id);
    const base = it.ids || [];
    const fresh = ids.filter((id) => !base.includes(id)).length;
    it.newCount = fresh;
    if (fresh > 0) { it.ids = ids; it.total = parseInt(res.navi && res.navi.rows, 10) || it.total; }
    else it.ids = [...new Set([...base, ...ids])];
    LS.set('saved', S.saved);
    toast(fresh > 0 ? `Новых лотов: ${fresh}` : 'Новых лотов нет');
    log('UI', 'Проверка новых лотов', `${it.name} → ${fresh}`);
    renderSavedModal(it.section === 'stats' ? 'st' : 'au', '');
    if (S.tab !== 'profile') renderMain();
  } catch (e) { toast(e.message || 'Ошибка проверки'); }
}
function deleteSaved(idx) {
  const it = S.saved[idx]; if (!it) return;
  S.saved.splice(idx, 1); LS.set('saved', S.saved);
  renderSavedModal(it.section === 'stats' ? 'st' : 'au', '');
  if (S.tab !== 'profile') renderMain();
}

// ---------- избранное ----------
function viewFavorites() {
  const f = S.fav;
  const letters = 'ABCDEFGH'.split('');
  const tabs = letters.map((L, i) => `<span class="chip ${f.list === i + 1 ? 'active' : ''}" onclick="App.setFavList(${i + 1})">${L}</span>`).join('');
  const lots = f.data && f.data.lots ? f.data.lots : [];
  const total = parseInt(f.data && f.data.navi ? f.data.navi.rows : 0, 10) || lots.length;
  const pages = Math.max(1, Math.ceil(total / 20));
  return `<div class="toolbar"><b style="font-size:16px">Избранное (списки сайта)</b><span class="spacer"></span><button class="btn small" onclick="App.loadFavorites()">Обновить</button></div>
  <div class="chips">${tabs}</div>
  <div class="muted">Список ${letters[f.list - 1]} · ${fmtGrouped(total)} лотов · стр. ${f.page} из ${pages}</div>
  ${f.error ? `<div class="glass panel error-box">${esc(f.error)} <button class="btn small" onclick="App.loadFavorites()">Повторить</button></div>` : ''}
  ${f.loading && !f.data ? '<div class="spinner"></div>' : ''}
  ${!f.loading && f.data && !lots.length ? '<div class="glass empty"><div class="big">Список пуст</div><div>Добавляйте лоты в списки A–H из карточки лота.</div></div>' : ''}
  ${lots.length ? `<div class="lot-grid">${lots.map((l) => `<div style="display:flex;flex-direction:column">${lotCard(l, false)}<button class="btn small ghost" style="margin:-6px 12px 10px" onclick="App.removeFavorite(${J(l.id)}, ${J(l.urlPrefix)})">Убрать из списка ${letters[f.list - 1]}</button></div>`).join('')}</div>` : ''}
  ${f.data && pages > 1 ? `<div class="pager"><button class="btn small" ${f.page <= 1 ? 'disabled' : ''} onclick="App.favPage(${f.page - 1})">← Назад</button><span class="muted">Стр. ${f.page} из ${pages}</span><button class="btn small" ${f.page >= pages ? 'disabled' : ''} onclick="App.favPage(${f.page + 1})">Вперёд →</button></div>` : ''}`;
}
async function loadFavorites() {
  const f = S.fav;
  if (f.loading) return;
  f.loading = true; f.error = '';
  if (S.tab === 'favorites' && S.view === '') renderMain();
  try {
    const res = await api('search', { section: 'japan', filters: { isStat: String(f.list) }, page: f.page, listSize: 20 });
    f.data = res; f.loadedList = f.list;
    debugLog('VM', 'Избранное', `список ${f.list} · лотов ${(res.lots || []).length} · всего ${res.navi && res.navi.rows}`);
  } catch (e) { f.error = e.message || 'Ошибка загрузки'; log('ERR', 'Избранное', f.error); }
  finally { f.loading = false; if (S.tab === 'favorites' && S.view === '') renderMain(); }
}
function setFavList(n) { const f = S.fav; f.list = n; f.page = 1; f.data = null; f.loadedList = 0; renderMain(); loadFavorites(); }
function favPage(p) { S.fav.page = Math.max(1, p); loadFavorites(); }
async function removeFavorite(id, prefix) {
  if (S.favBusy) return;
  S.favBusy = true;
  try {
    const res = await api('favorite', { prefix: prefix || 'aj', list: S.fav.list, lotId: id, add: false });
    if (res.ok) {
      const letter = 'ABCDEFGH'[S.fav.list - 1];
      if (S.fav.data && S.fav.data.lots) {
        S.fav.data.lots = S.fav.data.lots.filter((l) => l.id !== id);
        const rows = parseInt(S.fav.data.navi && S.fav.data.navi.rows, 10) || 0;
        if (S.fav.data.navi) S.fav.data.navi.rows = String(Math.max(0, rows - 1));
      }
      toast(`Лот убран из списка ${letter}`);
      log('UI', 'Избранное', `убрать лот ${id} из ${letter}`);
      if (!S.fav.data || !S.fav.data.lots || !S.fav.data.lots.length) loadFavorites(); else renderMain();
    } else toast('Не удалось убрать лот из списка');
  } catch (e) { toast(e.message || 'Ошибка'); }
  finally { S.favBusy = false; }
}

// app_04_detail.js
// ---------- карточка лота ----------
function lotDisplayName(lot, src) {
  src = src || {};
  if (src.name) return src.name;
  const cf = lot.calcForm || {};
  const fromForm = [cf.manuf_name, cf.model_name].filter(Boolean).join(' ').trim();
  if (fromForm) return fromForm;
  const t = String(lot.title || '').trim();
  if (t && !/yuvan-auto/i.test(t)) return t.slice(0, 90);
  return 'Лот № ' + (lot.id || '');
}
function addHistory(lot) {
  const src = findLot(lot.id) || {};
  const item = {
    id: lot.id, prefix: lot.prefix || src.urlPrefix || 'aj',
    name: lotDisplayName(lot, src),
    priceStartJpy: src.priceStartJpy || 0, priceFinishJpy: src.priceFinishJpy || 0, averageJpy: src.averageJpy || 0,
    year: src.year || (lot.calcForm && lot.calcForm.year) || '', mileageKm: src.mileageKm || 0,
    photo320: src.photo320 || (lot.photos && lot.photos[0]) || '', auction: src.auction || '', savedAt: Date.now(),
  };
  S.history = [item, ...S.history.filter((x) => x.id !== lot.id)].slice(0, 20);
  LS.set('history', S.history);
}
async function openLot(id, prefix) {
  S.view = 'detail'; S.detail = null; S.detailId = id; S.detailPrefix = prefix || 'aj';
  S.detailLoading = true; S.detailError = '';
  S.calc = { params: null, result: null, loading: false, error: '' };
  log('UI', 'Открыть лот', id);
  window.scrollTo(0, 0);
  render();
  try {
    const lot = await api('lot', { id, prefix: prefix || 'aj' });
    S.detail = lot; S.detailLoading = false;
    S.calc.params = calcParamsFromLot(lot, findLot(lot.id));
    addHistory(lot);
    const auto = S.autoCalc; S.autoCalc = false;
    render();
    if (auto) setTimeout(() => { runCalc(true); }, 60);
  } catch (e) {
    S.detailLoading = false; S.detailError = e.message || 'Не удалось загрузить лот';
    if (!e.needLogin) log('ERR', 'Карточка лота', S.detailError);
    render();
  }
}
function closeDetail() { S.view = ''; S.detail = null; S.autoCalc = false; render(); }
function calcForLot(id, prefix) { S.autoCalc = true; openLot(id, prefix); }

function calcParamsFromLot(lot, cached) {
  const cf = lot.calcForm || {}; const checked = lot.calcChecked || [];
  cached = cached || findLot(lot.id) || {};
  const num = (v) => { const n = parseInt(v, 10); return isNaN(n) ? null : n; };
  let price = num(cf.price2);
  if (price === null || price < 100) price = cached.priceFinishJpy || cached.priceStartJpy || cached.averageJpy || 0;
  let year = num(cf.year); if (year === null || year < 1900) year = num(cached.year);
  let fuel = num(cf.fuel); if (![1, 2, 3, 4, 5].includes(fuel)) fuel = 2;
  let volume = num(cf.VOLUME); if (!(volume > 0)) volume = fuel === 3 ? 0 : (num(cached.volumeCc) || 0);
  let power = num(cf.PS); if (!(power > 0)) power = num(cached.powerHp) || 0;
  const powerEl = num(cf.PS_el) || 0;
  return {
    price2: price ? String(price) : '', year: year ? String(year) : '', volume: volume > 0 ? String(volume) : '',
    power: power > 0 ? String(power) : '', powerEl: powerEl > 0 ? String(powerEl) : '', fuel,
    isProhChecked: checked.includes('is_proh'), isSecond: num(cf.is_second) === 1,
    town: num(cf.town) || 0, auc: num(cf.auc) || 0,
  };
}
function calcInput(key, val, type) {
  if (!S.calc.params) return;
  S.calc.params[key] = type === 'int' ? parseInt(val, 10) || 0 : val;
  if (key === 'fuel' && Number(val) === 3) { /* объём для электро не обязателен */ }
}
function calcCheck(key, checked) { if (S.calc.params) S.calc.params[key] = !!checked; }
async function runCalc(scroll) {
  const p = S.calc.params; if (!p) return;
  const price2 = parseInt(String(p.price2 || '').replace(/\D/g, ''), 10);
  const year = parseInt(p.year, 10);
  const fuel = parseInt(p.fuel, 10) || 2;
  const volume = parseInt(p.volume, 10) || 0;
  const power = parseInt(p.power, 10) || 0;
  const powerEl = parseInt(p.powerEl, 10) || 0;
  let error = '';
  if (!price2 || price2 < 100) error = 'Укажите цену лота в йенах (не меньше 100 ¥)';
  else if (!year || year < 1900) error = 'Укажите год выпуска (например, 2020)';
  else if (fuel !== 3 && volume < 1) error = 'Укажите объём двигателя, см³';
  else if (fuel !== 3 && power < 1) error = 'Укажите мощность двигателя, л.с.';
  else if (fuel === 3 && powerEl < 1) error = 'Укажите мощность электромотора, л.с.';
  if (error) { S.calc.error = error; S.calc.result = null; renderDetail(); return; }
  S.calc.loading = true; S.calc.error = '';
  renderDetail();
  try {
    const res = await api('calc', { price2, year, volume: fuel === 3 ? 0 : volume, pw: power, pw_el: powerEl, fuel, is_proh: p.isProhChecked ? 0 : 1, is_second: p.isSecond ? 1 : 0, DVS30: 1, town: p.town || 0, auc: p.auc || 0 });
    S.calc.result = res.results || [];
    S.calc.loading = false;
    log('UI', 'Калькулятор', `${price2} ¥ · ${year} · ${volume} см³ · топливо ${fuel} → ${S.calc.result.length ? '$' + S.calc.result[0][0] : 'нет'}`);
    renderDetail();
    if (scroll) { const el = $('#calc-panel'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  } catch (e) {
    S.calc.loading = false; S.calc.error = e.message || 'Не удалось рассчитать';
    log('ERR', 'Калькулятор', S.calc.error);
    renderDetail();
  }
}
async function toggleFavorite(listIdx) {
  const lot = S.detail; if (!lot) return;
  const letter = 'ABCDEFGH'[listIdx - 1];
  const cur = !!(lot.favoriteFlags && lot.favoriteFlags[letter]);
  try {
    const res = await api('favorite', { prefix: lot.prefix, list: listIdx, lotId: lot.id, add: !cur });
    if (res.ok) {
      lot.favoriteFlags = lot.favoriteFlags || {};
      lot.favoriteFlags[letter] = !cur;
      toast(!cur ? `Добавлено в список ${letter}` : `Убрано из списка ${letter}`);
      log('UI', 'Избранное', `${!cur ? 'добавить' : 'убрать'} · список ${letter}`);
      S.fav.data = null;
      renderDetail();
    } else toast('Не удалось изменить избранное');
  } catch (e) { toast(e.message || 'Ошибка'); }
}
function saveNote(id, val) {
  const text = String(val || '').trim();
  if (text) S.notes[id] = text; else delete S.notes[id];
  LS.set('notes', S.notes);
  toast('Заметка сохранена');
  debugLog('UI', 'Заметка', id);
}
function onGalleryScroll(el) {
  const n = el.children.length || 1;
  const i = Math.min(n - 1, Math.max(0, Math.round(el.scrollLeft / Math.max(1, el.clientWidth))));
  const c = $('#g-count'); if (c) c.textContent = `${i + 1} / ${n}`;
  $$('.thumbs img').forEach((im, k) => im.classList.toggle('active', k === i));
}
function galleryTo(i) {
  const tr = $('#g-track'); if (!tr) return;
  tr.scrollTo({ left: i * tr.clientWidth, behavior: 'smooth' });
}
function spec(k, v) { return `<div class="spec"><div class="spec-k">${esc(k)}</div><div class="spec-v">${v === '' || v === null || v === undefined ? '—' : esc(v)}</div></div>`; }
function modelStatsHtml(lot) {
  const ms = lot.modelStats;
  if (!ms) return `<div class="glass panel"><h3>Статистика модели</h3><div class="muted">Для этого лота статистика модели на сайте недоступна.</div></div>`;
  const maxAvg = Math.max(1, ...(ms.byYear || []).map((b) => b.avgJpy));
  const bars = (ms.byYear || []).slice(-10).map((b) => `<div class="bar-row"><span>${esc(b.year)}</span><div class="bar"><div class="bar-fill" style="width:${Math.max(3, Math.round(b.avgJpy * 100 / maxAvg))}%"></div></div><span class="bar-val">${fmtMoney(b.avgJpy)}</span></div>`).join('');
  return `<div class="glass panel"><h3>Статистика модели</h3>
    <div style="font-weight:750">${esc(ms.name || lot.name || '')}</div>
    <div class="muted" style="margin-top:2px">Продаж: ${fmtGrouped(ms.totalCount)} · средняя ${fmtMoney(ms.avgJpy)}</div>
    <div class="summary-grid" style="margin-top:10px">
      <div class="stat-card" style="padding:10px"><div class="stat-val" style="font-size:15px">${fmtMoney(ms.avgJpy)}</div><div class="stat-lbl">средняя</div></div>
      <div class="stat-card" style="padding:10px"><div class="stat-val" style="font-size:15px">${fmtMoney(ms.minJpy)}</div><div class="stat-lbl">минимум</div></div>
      <div class="stat-card" style="padding:10px"><div class="stat-val" style="font-size:15px">${fmtMoney(ms.maxJpy)}</div><div class="stat-lbl">максимум</div></div>
    </div>
    ${bars ? `<div class="chart" style="margin-top:12px">${bars}</div>` : ''}
  </div>`;
}
function benefitHtml(lot) {
  const ms = lot.modelStats; if (!ms) return '';
  const lotYear = String(lot.year || (lot.calcForm && lot.calcForm.year) || '');
  const yearRow = (ms.byYear || []).find((b) => String(b.year) === lotYear);
  const avg = (yearRow && yearRow.avgJpy) || ms.avgJpy;
  const price = (lot.sold && lot.priceFinishJpy > 0) ? lot.priceFinishJpy : (lot.priceStartJpy || lot.priceFinishJpy || 0);
  if (!avg || !price) return '';
  const pct = (price - avg) / avg * 100;
  const verdict = Math.abs(pct) < 0.5 ? 'примерно на уровне средней' : pct < 0 ? `ниже средней на ${Math.abs(pct).toFixed(1)}%` : `выше средней на ${pct.toFixed(1)}%`;
  const color = Math.abs(pct) < 0.5 ? 'var(--warn)' : pct < 0 ? 'var(--good)' : 'var(--danger)';
  return `<div class="glass panel"><h3>Оценка выгоды</h3>
    <div style="font-size:16px;font-weight:800;color:${color}">${esc(verdict)}</div>
    <div class="muted" style="margin-top:4px">Средняя ${yearRow ? 'за ' + esc(lotYear) + ' год' : 'по модели'}: <b>${fmtMoney(avg)}</b> · цена лота: ${fmtMoney(price)}</div>
    ${lot.sold ? '' : '<div class="muted" style="margin-top:4px">Для активного лота сравнение по стартовой цене.</div>'}
  </div>`;
}
function calcResultHtml() {
  const c = S.calc;
  if (c.error) return `<div class="error-box" style="margin-top:10px">${esc(c.error)}</div>`;
  if (!c.loading && !c.result) return '';
  if (c.loading) return `<div class="spinner"></div>`;
  if (!Array.isArray(c.result) || !c.result.length) return '<div class="muted" style="margin-top:10px">Сайт не вернул результат.</div>';
  return c.result.map((item, i) => {
    if (!Array.isArray(item)) return '';
    const usd = item[0], html = String(item[1] || '');
    return `<div class="glass result-card"><div class="result-head"><span>${i === 0 ? 'Юридическое лицо' : 'Физическое лицо'}</span><span>$${fmtGrouped(usd)}</span></div><div class="calc-html">${html}</div></div>`;
  }).join('');
}

function renderDetail() {
  updateNav();
  const v = $('#view');
  const head = `<div class="detail-head"><button class="btn small" onclick="App.closeDetail()">← Назад</button><span class="muted">Карточка лота</span><span class="spacer"></span></div>`;
  if (S.detailLoading) { v.innerHTML = `${head}<div class="spinner"></div><div class="muted" style="text-align:center">Загружаем карточку лота…</div>`; return; }
  if (S.detailError || !S.detail) {
    v.innerHTML = `${head}<div class="glass panel error-box">${esc(S.detailError || 'Лот не найден')} <button class="btn small" onclick="App.openLot(${J(S.detailId)}, ${J(S.detailPrefix)})">Повторить</button></div>`;
    return;
  }
  const lot = S.detail;
  const photos = lot.photos && lot.photos.length ? lot.photos : [];
  const gallery = photos.length
    ? `<div class="gallery"><div class="gallery-track" id="g-track" onscroll="App.onGalleryScroll(this)">${photos.map((p) => `<img src="${esc(p)}" alt="" loading="lazy">`).join('')}</div><div class="gallery-count" id="g-count">1 / ${photos.length}</div></div>
       ${photos.length > 1 ? `<div class="thumbs">${photos.map((p, i) => `<img src="${esc(p)}" class="${i === 0 ? 'active' : ''}" onclick="App.galleryTo(${i})" alt="">`).join('')}</div>` : ''}`
    : '<div class="glass empty">Фото недоступны</div>';
  const favOn = lot.favoriteFlags || {};
  const favBtns = 'ABCDEFGH'.split('').map((L, i) => `<button class="fav-btn ${favOn[L] ? 'on' : ''}" title="Список ${L}" onclick="App.toggleFavorite(${i + 1})">${L}</button>`).join('');
  const lotYear = lot.calcForm && lot.calcForm.year ? lot.calcForm.year : '';
  const specs = [
    ['Год', lotYear], ['Пробег', lot.mileageKm ? fmtMileage(lot.mileageKm) : ''], ['Двигатель', fmtEngine(lot.volumeCc, lot.powerHp)],
    ['КПП', lot.kpp], ['Код кузова', lot.modelCode], ['Грейд', lot.grade], ['Комплектация', lot.equip], ['Привод', lot.drive],
    ['Оценка', lot.rate], ['Цвет', lot.color], ['Лот №', lot.lotNo], ['ID', lot.id],
  ].map(([k, val]) => spec(k, val || '')).join('');
  const note = S.notes[lot.id] || '';
  const p = S.calc.params || {};
  const calcBlock = `<div class="glass panel" id="calc-panel"><h3>Стоимость под ключ</h3>
    <div class="muted">Расчёт выполняется калькулятором сайта auc.yuvan-auto.ru — 1-в-1 с /calc. Данные подставлены из лота, их можно изменить.</div>
    <div class="calc-params">
      <label class="field"><span>Цена лота, ¥</span><input inputmode="numeric" value="${esc(p.price2 ?? '')}" oninput="App.calcInput('price2', this.value)"></label>
      <label class="field"><span>Год выпуска</span><input inputmode="numeric" value="${esc(p.year ?? '')}" oninput="App.calcInput('year', this.value)"></label>
      <label class="field"><span>Объём, см³</span><input inputmode="numeric" value="${esc(p.volume ?? '')}" oninput="App.calcInput('volume', this.value)"></label>
      <label class="field"><span>Мощность, л.с.</span><input inputmode="numeric" value="${esc(p.power ?? '')}" oninput="App.calcInput('power', this.value)"></label>
      <label class="field"><span>Электромотор, л.с.</span><input inputmode="numeric" value="${esc(p.powerEl ?? '')}" placeholder="0" oninput="App.calcInput('powerEl', this.value)"></label>
      <label class="field"><span>Топливо</span><select onchange="App.calcInput('fuel', this.value, 'int')">${FUEL_OPTIONS.map(([val, lbl]) => `<option value="${val}" ${Number(p.fuel) === val ? 'selected' : ''}>${lbl}</option>`).join('')}</select></label>
    </div>
    <div style="display:flex;gap:14px;flex-wrap:wrap;margin-top:10px">
      <label class="check-item"><input type="checkbox" ${p.isProhChecked ? 'checked' : ''} onchange="App.calcCheck('isProhChecked', this.checked)"> Льготный возраст (is_proh=0)</label>
      <label class="check-item"><input type="checkbox" ${p.isSecond ? 'checked' : ''} onchange="App.calcCheck('isSecond', this.checked)"> Второй автомобиль (is_second=1)</label>
    </div>
    <div style="margin-top:12px"><button class="btn primary" ${S.calc.loading ? 'disabled' : ''} onclick="App.runCalc(true)">${S.calc.loading ? 'Считаем…' : 'Рассчитать'}</button></div>
    ${calcResultHtml()}
  </div>`;
  const compareIn = S.compare.some((x) => x.id === lot.id);
  v.innerHTML = `${head}
  <div class="detail-grid">
    <div style="display:flex;flex-direction:column;gap:14px">
      ${gallery}
      <div class="glass panel">
        <div class="title-lg">${esc(lotDisplayName(lot, findLot(lot.id)))}</div>
        <div class="sub-lg">${esc((findLot(lot.id) || {}).auction || '')}${(findLot(lot.id) || {}).auctionDate ? ' · ' + esc(fmtDateTime(findLot(lot.id).auctionDate, findLot(lot.id).auctionTime)) : ''}</div>
        <div class="specs">${specs}</div>
        <div style="margin-top:12px"><a class="btn small" href="${esc(lot.url || ('https://auc.yuvan-auto.ru/' + lot.prefix + '-' + lot.id + '.htm'))}" target="_blank" rel="noopener">Открыть на сайте ↗</a></div>
      </div>
      <div class="glass panel"><h3>Моя заметка</h3>
        <textarea class="note-area" placeholder="Например: проверить лист, запросить фото порогов…" onchange="App.saveNote(${J(lot.id)}, this.value)">${esc(note)}</textarea>
        <div class="muted" style="margin-top:4px">Хранится только в этом браузере · сохраняется при уходе из поля.</div>
      </div>
    </div>
    <div style="display:flex;flex-direction:column;gap:14px">
      <div class="glass panel">
        <h3>Избранное (списки сайта A–H)</h3>
        <div class="fav-row">${favBtns}</div>
        ${lot.sheetUrl ? `<div style="margin-top:12px"><button class="btn small" onclick="App.openSheetModal()">Аукционный лист</button></div>` : ''}
        <div style="margin-top:12px"><button class="btn small" onclick="App.toggleCompareById(${J(lot.id)})">${compareIn ? '✓ В сравнении' : 'Добавить в сравнение'}</button></div>
      </div>
      ${benefitHtml(lot)}
      ${modelStatsHtml(lot)}
    </div>
  </div>
  ${calcBlock}`;
}
function openSheetModal() {
  const lot = S.detail;
  if (!lot || !lot.sheetUrl) return;
  openOverlay(`<div class="sheet wide" onclick="event.stopPropagation()">
    <div class="sheet-head"><div class="sheet-title">Аукционный лист · лот ${esc(lot.id)}</div><button class="btn small ghost" onclick="App.closeOverlay()">✕</button></div>
    <div class="sheet-body"><img src="${esc(lot.sheetUrl)}" alt="Аукционный лист" style="width:100%;border-radius:16px;background:#fff"></div>
    <div class="sheet-foot"><a class="btn small" href="${esc(lot.sheetUrl)}" target="_blank" rel="noopener">Открыть оригинал</a><span class="spacer"></span><button class="btn" onclick="App.closeOverlay()">Закрыть</button></div>
  </div>`);
}

// app_05_profile_dev.js
// ---------- профиль ----------
function viewProfile() {
  const themes = THEMES.map((t) => `<button class="theme-card ${S.theme === t.id ? 'active' : ''}" onclick="App.setTheme('${t.id}')">
    <div class="theme-prev" style="background:${t.bg}"><i class="g1" style="background:${t.g1}"></i><i class="g2" style="background:${t.g2}"></i></div>
    <div class="theme-name"><span>${esc(t.name)}</span>${S.theme === t.id ? '<span>✓</span>' : ''}</div></button>`).join('');
  const hist = S.history.slice(0, 8);
  const histHtml = hist.length ? hist.map((h) => `<div class="hist-item" onclick="App.openLot(${J(h.id)}, ${J(h.prefix || 'aj')})">
      ${h.photo320 ? `<img src="${esc(h.photo320)}" alt="" loading="lazy">` : '<div style="width:64px;height:48px;border-radius:10px;background:var(--chip);flex:none"></div>'}
      <div style="min-width:0"><div class="t">${esc(h.name || ('Лот ' + h.id))}</div><div class="s">${esc([h.year, h.mileageKm ? fmtMileage(h.mileageKm) : '', h.priceFinishJpy ? fmtMoney(h.priceFinishJpy) : (h.priceStartJpy ? fmtMoney(h.priceStartJpy) : '')].filter(Boolean).join(' · '))}</div></div>
    </div>`).join('') : '<div class="muted">Вы ещё не открывали лоты.</div>';
  const install = S.deferredPrompt ? `<div class="glass install-banner"><span>Установить Yuvan как приложение на это устройство?</span><span class="spacer"></span><button class="btn primary small" onclick="App.installPwa()">Установить</button></div>` : '';
  const notesCount = Object.keys(S.notes || {}).length;
  return `
  ${install}
  <section class="glass panel">
    <h3>Аккаунт Yuvan</h3>
    <div class="muted">Вход выполнен${LS.get('user', '') ? ' · логин <b>' + esc(LS.get('user', '')) + '</b>' : ''} · сессия в этом браузере</div>
    <div style="margin-top:10px"><button class="btn small" onclick="App.logout()">Выйти</button></div>
  </section>
  <section class="glass panel">
    <h3>Валюта цен</h3>
    <div class="chips">${CURRENCIES.map((c) => `<span class="chip ${S.currency === c ? 'active' : ''}" onclick="App.setCurrency('${c}')">${CUR_LABEL[c]}</span>`).join('')}</div>
    <div class="muted" style="margin-top:8px">Курсы с сайта: ${S.rates && S.rates.date ? esc(S.rates.date) : 'по умолчанию'} · 100 ¥ = ${S.rates ? S.rates.jpyRub100 : '—'} ₽</div>
  </section>
  <section class="glass panel">
    <h3>Тема оформления</h3>
    <div class="theme-grid">${themes}</div>
  </section>
  <section class="glass panel">
    <div style="display:flex;align-items:center;gap:8px"><h3 style="margin:0">История просмотров</h3><span class="spacer"></span>${hist.length ? '<button class="btn small ghost" onclick="App.clearHistory()">Очистить</button>' : ''}</div>
    <div style="display:flex;flex-direction:column;gap:6px;margin-top:10px">${histHtml}</div>
  </section>
  <section class="glass panel">
    <h3>Сравнение и заметки</h3>
    <div class="toolbar">
      <button class="btn small" onclick="App.openCompare()">Сравнение (${S.compare.length})</button>
      <button class="btn small ghost" onclick="App.openSaved('au')">Сохранённые поиски (${S.saved.length})</button>
      <span class="tag">Заметок: ${notesCount}</span>
    </div>
  </section>
  <section class="signature">
    <div class="sign-name">Жилин Константин</div>
    <div class="sign-role">Detail Systems · разработчик приложения</div>
  </section>
  <section class="glass about-card" id="about-card">
    <div style="display:flex;justify-content:space-between;gap:10px;align-items:center"><b>О приложении</b><span class="muted">Yuvan Web ${VERSION}</span></div>
    <div class="muted" style="margin-top:4px">PWA · Liquid Glass · умный поиск, фильтры, статистика продаж, калькулятор, избранное A–H</div>
  </section>
  <div class="muted" style="text-align:center">Данные — auc.yuvan-auto.ru · прокси Supabase Edge Function</div>`;
}
function afterRenderProfile() {
  const card = $('#about-card'); if (!card) return;
  card.addEventListener('pointerdown', () => {
    S.longPressed = false;
    S.longPressTimer = setTimeout(() => {
      S.longPressed = true;
      toast('Спасибо, что пользуетесь Yuvan! · Жилин Константин — Detail Systems', 3200);
    }, 700);
  });
  const end = () => {
    if (S.longPressTimer) { clearTimeout(S.longPressTimer); S.longPressTimer = null; }
    if (S.longPressed) { S.longPressed = false; return; }
    S.tapCount = (S.tapCount || 0) + 1;
    if (S.tapTimer) clearTimeout(S.tapTimer);
    if (S.tapCount >= 7) { S.tapCount = 0; openPinModal(); return; }
    S.tapTimer = setTimeout(() => { S.tapCount = 0; }, 3000);
  };
  card.addEventListener('pointerup', end);
  card.addEventListener('pointercancel', () => { if (S.longPressTimer) clearTimeout(S.longPressTimer); S.longPressed = false; });
}
function logout() {
  LS.del('cookie'); S.cookie = '';
  S.view = ''; S.detail = null;
  log('UI', 'Выход', 'выполнен');
  renderLogin('Вы вышли из аккаунта');
}
function setTheme(id) {
  S.theme = id; LS.set('theme', id); applyTheme(id);
  log('UI', 'Тема', id);
  renderMain();
}
async function installPwa() {
  if (!S.deferredPrompt) return;
  try { S.deferredPrompt.prompt(); await S.deferredPrompt.userChoice; } catch (e) {}
  S.deferredPrompt = null; renderMain();
}
function clearHistory() { S.history = []; LS.set('history', S.history); renderMain(); }

// ---------- скрытое меню разработчика ----------
function openPinModal() {
  S.pinError = '';
  openOverlay(`<div class="sheet narrow" onclick="event.stopPropagation()">
    <div class="sheet-head"><div class="sheet-title">Скрытое меню разработчика</div><button class="btn small ghost" onclick="App.closeOverlay()">✕</button></div>
    <div class="sheet-body">
      <div class="muted">Введите PIN-код.</div>
      <input id="pin-input" type="password" inputmode="numeric" maxlength="8" placeholder="••••" onkeydown="if(event.key==='Enter')App.submitPin()">
      <div id="pin-error" class="error-box ${S.pinError ? '' : 'hidden'}">${esc(S.pinError)}</div>
    </div>
    <div class="sheet-foot"><span class="spacer"></span><button class="btn primary" onclick="App.submitPin()">Войти</button></div>
  </div>`);
  setTimeout(() => $('#pin-input')?.focus(), 60);
}
function submitPin() {
  const val = ($('#pin-input')?.value || '').trim();
  if (val !== PIN) {
    S.pinError = 'Неверный PIN-код';
    const el = $('#pin-error'); if (el) { el.textContent = S.pinError; el.classList.remove('hidden'); }
    const inp = $('#pin-input'); if (inp) { inp.value = ''; inp.focus(); }
    return;
  }
  S.pinError = ''; closeOverlay();
  S.view = 'dev'; S.devResult = '';
  log('UI', 'Скрытое меню', 'вход по PIN');
  updateNav();
  window.scrollTo(0, 0);
  renderDev();
}
function devSetTab(tab) { S.devTab = tab; renderDevLogs(); $$('#dev-tabs .chip').forEach((c) => c.classList.toggle('active', c.dataset.t === tab)); }
function devFilterLogs(q) { S.devQuery = q; renderDevLogs(); }
function filteredLogs() {
  const q = String(S.devQuery || '').toLowerCase();
  return S.logs.filter((l) => {
    if (S.devTab !== 'all' && !l.includes('[' + S.devTab + ']')) return false;
    if (q && !String(l).toLowerCase().includes(q)) return false;
    return true;
  });
}
function logHtml(lines) {
  return lines.map((l) => {
    let s = esc(l);
    for (const tag of ['API', 'ERR', 'UI', 'VM']) s = s.replace('[' + tag + ']', `<span class="log-${tag}">[${tag}]</span>`);
    return s;
  }).join('\n');
}
function renderDevLogs() {
  const el = $('#dev-log'); if (!el) return;
  const lines = filteredLogs();
  el.innerHTML = lines.length ? logHtml(lines) : '<span class="muted">Записей нет.</span>';
  el.scrollTop = el.scrollHeight;
  const cnt = $('#dev-log-count'); if (cnt) cnt.textContent = `${lines.length} из ${S.logs.length}`;
}
async function devCopyLogs() {
  try { await navigator.clipboard.writeText(filteredLogs().join('\n')); toast('Журнал скопирован'); } catch (e) { toast('Не удалось скопировать'); }
}
function devClearLogs() {
  S.logs = []; LS.set('logs', S.logs); renderDevLogs(); toast('Журнал очищен');
}
function setVerbose(on) { S.verbose = !!on; LS.set('verbose', S.verbose); log('UI', 'Подробное логирование', S.verbose ? 'вкл' : 'выкл'); }
async function devTestLoader() {
  toast('Проверяем загрузку лотов…');
  try {
    const res = await api('search', { section: 'japan', filters: {}, page: 1, listSize: 20 });
    S.devResult = `Запрос прошёл: лотов ${(res.lots || []).length} · всего ${res.navi && res.navi.rows}`;
    toast(S.devResult);
  } catch (e) { S.devResult = 'Ошибка: ' + (e.message || e); toast(S.devResult); }
  if (S.view === 'dev') renderDev();
}
async function devCheckRelay() {
  try {
    if (!RELAY_URL) await discoverRelay();
    if (!RELAY_URL) { S.devHealth = 'Релей не найден — включите ПК и запустите Yuvan Relay'; log('ERR', 'Проверка релея', S.devHealth); }
    else {
      const r = await fetch(RELAY_URL + '/api/health', { cache: 'no-store' });
      const d = await r.json();
      const secs = d.sections || {};
      const js = d.journal_summary || {};
      S.devHealth = `Релей v${d.version || '?'} · ` + Object.keys(secs).map((k) => `${k}: ${(secs[k] || {}).state || '—'}`).join(' · ') +
        ` · запросов ${js.total ?? 0}, ошибок ${js.failed ?? 0}`;
      log('API', 'Проверка релея', S.devHealth);
    }
  } catch (e) {
    S.devHealth = 'Релей недоступен: ' + (e.message || e);
    log('ERR', 'Проверка релея', S.devHealth);
  }
  toast('Проверка релея завершена');
  if (S.view === 'dev') renderDev();
}
async function devClearCache() {
  try {
    S.au.options = null; S.st.options = null;
    if (window.caches) { const keys = await caches.keys(); await Promise.all(keys.map((k) => caches.delete(k))); }
    const r = await api('rates'); if (r && r.usdJpy) { S.rates = r; LS.set('rates', r); }
    log('UI', 'Очистка кэша', 'выполнена');
    toast('Кэш очищен, курсы обновлены');
  } catch (e) { toast('Ошибка очистки кэша'); }
  if (S.view === 'dev') renderDev();
}
function renderDev() {
  updateNav();
  const v = $('#view');
  const lines = filteredLogs();
  const standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  const sw = !!(navigator.serviceWorker && navigator.serviceWorker.controller);
  v.innerHTML = `
  <div class="detail-head"><button class="btn small" onclick="App.closeDev()">← Назад</button><span class="muted">Меню разработчика</span></div>
  <section class="glass panel">
    <h3>Диагностика</h3>
    <div class="specs">
      ${spec('Версия', 'Yuvan Web ' + VERSION)}
      ${spec('Платформа', navigator.userAgentData && navigator.userAgentData.platform ? navigator.userAgentData.platform : (navigator.platform || '—'))}
      ${spec('Режим', standalone ? 'приложение (PWA)' : 'браузер')}
      ${spec('Тема', S.theme)}
      ${spec('Валюта', S.currency)}
      ${spec('Сессия Yuvan', S.cookie ? 'есть cookie' : 'нет')}
      ${spec('Курсы', S.rates && S.rates.date ? S.rates.date : '—')}
      ${spec('Service Worker', sw ? 'активен' : 'нет (или offline-кэш недоступен)')}
      ${spec('Сохранённых поисков', String(S.saved.length))}
      ${spec('История / заметки / сравнение', `${S.history.length} / ${Object.keys(S.notes || {}).length} / ${S.compare.length}`)}
      ${spec('Журнал', `${S.logs.length} строк`)}
      ${spec('Релей', RELAY_URL ? RELAY_URL.replace(/^https:\/\//, '') : 'не найден')}
    </div>
    <div class="chips mt">
      <button class="btn small" onclick="App.devTestLoader()">Тест запроса loader</button>
      <button class="btn small" onclick="App.devCheckRelay()">Проверить релей</button>
      <button class="btn small" onclick="App.devClearCache()">Очистить кэш</button>
      <button class="btn small ghost danger" onclick="App.devClearLogs()">Очистить логи</button>
    </div>
    ${S.devResult ? `<div class="muted" style="margin-top:8px">${esc(S.devResult)}</div>` : ''}
    ${S.devHealth ? `<div class="muted" style="margin-top:6px">${esc(S.devHealth)}</div>` : ''}
    <label class="check-item" style="margin-top:10px"><input type="checkbox" ${S.verbose ? 'checked' : ''} onchange="App.setVerbose(this.checked)"> Подробное логирование</label>
  </section>
  <section class="glass panel">
    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><h3 style="margin:0">Журнал</h3><span class="spacer"></span><span class="muted" id="dev-log-count">${lines.length} из ${S.logs.length}</span></div>
    <div class="chips mt" id="dev-tabs">
      ${[['all', 'Все'], ['API', 'API'], ['UI', 'UI'], ['VM', 'VM'], ['ERR', 'ERR']].map(([t, l]) => `<span class="chip ${S.devTab === t ? 'active' : ''}" data-t="${t}" onclick="App.devSetTab('${t}')">${l}</span>`).join('')}
    </div>
    <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">
      <input style="flex:1;min-width:150px" placeholder="Поиск по журналу…" value="${esc(S.devQuery)}" oninput="App.devFilterLogs(this.value)">
      <button class="btn small" onclick="App.devCopyLogs()">Скопировать</button>
      <button class="btn small" onclick="App.renderDevLogs()">Обновить</button>
    </div>
    <div class="dev-log" id="dev-log" style="margin-top:8px"></div>
  </section>
  <div class="muted" style="text-align:center">Разработка: Жилин Константин — Detail Systems</div>`;
  renderDevLogs();
}
function closeDev() { S.view = ''; renderMain(); }

// app_06_init.js
// ---------- тост ----------
let toastTimer = null;
function toast(msg, ms = 2400) {
  const el = $('#toast'); if (!el) return;
  el.textContent = msg; el.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

async function bootApp() {
  S.cookie = LS.get('cookie', '');
  $('#login').classList.add('hidden');
  $('#app').classList.remove('hidden');
  renderTopbar(); renderNav();
  S.tab = 'auctions'; S.view = '';
  updateNav();
  renderMain();
  loadList('au');
  api('rates').then((r) => {
    if (r && r.usdJpy) {
      S.rates = r; LS.set('rates', r);
      debugLog('API', 'Курсы /calc', `${r.date} · ${r.jpyRub100} ₽ / 100 ¥ · $${r.usdRub}`);
      if (S.tab === 'profile' && S.view === '') renderMain();
      else if (S.view === 'detail' && S.detail) renderDetail();
      else if (S.view === '') renderMain();
    }
  }).catch((e) => {
    log('ERR', 'Курсы /calc', e.message || String(e));
    toast('Курсы не загружены: ' + (e.message || 'ошибка связи'));
  });
}

const App = {
  init: async function () {
    S = freshState();
    applyTheme(S.theme);
    try { CAT = await (await fetch('./catalog.json')).json(); initCatalog(); await loadVehicleCatalog(); } catch (e) { console.error('catalog', e); }
    await discoverRelay();
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault(); S.deferredPrompt = e;
      if (S.tab === 'profile' && S.view === '' && S.cookie) renderMain();
    });
    window.addEventListener('appinstalled', () => {
      S.deferredPrompt = null; toast('Приложение установлено'); if (S.tab === 'profile') renderMain();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && $('#overlay').classList.contains('open')) closeOverlay();
    });
    if (window.matchMedia) {
      const mq = matchMedia('(prefers-color-scheme: dark)');
      const onChange = () => { if (S.theme === 'system') applyTheme('system'); };
      if (mq.addEventListener) mq.addEventListener('change', onChange);
    }
    if (S.cookie) await bootApp(); else renderLogin(RELAY_URL ? '' : 'Сервер Yuvan Web (ПК-релей) пока не найден. Включите ПК и запустите Yuvan Relay, затем нажмите «Найти сервер».');
    window.App.retryRelay = App.retryRelay;
  },
  retryRelay: async function () {
    toast('Ищем сервер…');
    const url = await discoverRelay();
    renderLogin(url ? 'Сервер найден — введите логин и пароль' : 'Сервер не найден. Включите ПК и запустите Yuvan Relay (или ярлык «Yuvan Relay»).');
  },
  doLogin: async function () {
    const btn = $('#login-btn'); if (!btn || btn.disabled) return;
    const user = String(($('#login-user')?.value || LS.get('user', ''))).trim();
    const pass = $('#login-pass')?.value || '';
    if (!user) { renderLogin('Укажите логин Yuvan'); return; }
    if (!pass) { renderLogin('Укажите пароль Yuvan'); return; }
    btn.disabled = true; btn.textContent = 'Входим…';
    try {
      const payload = { username: user, password: pass };
      const r = await apiRaw('login', payload);
      if (!r.ok || !r.cookie) throw new Error(r.message || 'Не удалось войти');
      LS.set('cookie', r.cookie); S.cookie = r.cookie;
      if (user) LS.set('user', user);
      log('UI', 'Вход', 'выполнен · сессия Yuvan получена');
      S.au.data = null; S.st.data = null; S.fav.data = null; S.fav.loadedList = 0;
      S.view = ''; S.tab = 'auctions'; S.detail = null;
      await bootApp();
    } catch (e) {
      renderLogin(e.message || 'Ошибка входа');
    }
  },
  showLogin: function (msg) {
    if (!S) return;
    LS.del('cookie'); S.cookie = '';
    S.view = ''; S.detail = null;
    S.calc = { params: null, result: null, loading: false, error: '' };
    closeOverlay();
    log('UI', 'Сессия истекла', 'требуется повторный вход');
    renderLogin(msg || 'Войдите снова');
  },
  goTab, setCurrency, loadList, onQuery, onFocusQuery, hideSuggest, pickSuggest, doSearch, resetAll, setSort, setListSize, goPage,
  togglePresetAction, clearBrands, toggleBrand, toggleModel, removeChip,
  openLot, closeDetail, calcForLot, toggleCompareById, openCompare, compareRemove, compareClear, closeOverlay,
  openFilters, applyFilters, resetDraft, draftToggleBrand, draftToggleAuction, draftSet, domFilter,
  openVehiclePicker, vpPickBrand, vpPickModel, vpPickGen, vpPickTrim, vpSearch,
  openSaved, saveCurrentSearch, applySaved, checkSaved, deleteSaved,
  setFavList, loadFavorites, favPage, removeFavorite, toggleFavorite, saveNote,
  onGalleryScroll, galleryTo, openSheetModal, calcInput, calcCheck, runCalc,
  setTheme, logout, installPwa, clearHistory,
  openPinModal, submitPin, devSetTab, devFilterLogs, devCopyLogs, devClearLogs, setVerbose, devTestLoader, devCheckRelay, devClearCache, renderDevLogs, closeDev,
  renderMain,
};
window.App = App;
App.init();
