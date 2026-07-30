const GlobalSearch = {
  overlay: null,
  input: null,
  debounceTimer: null,
  selectedIndex: 0,
  lastResults: [],

  init() {
    this.createUI();
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        this.open();
      }
      if (e.key === 'Escape') this.close();
    });
    document.getElementById('search-trigger')?.addEventListener('click', () => this.open());
  },

  createUI() {
    const el = document.createElement('div');
    el.id = 'search-overlay';
    el.className = 'search-overlay hidden';
    el.innerHTML = `
      <div class="search-modal">
        <div class="search-input-wrap">
          <span class="search-icon">🔍</span>
          <input type="text" id="global-search-input" placeholder="Поиск зон, устройств, алертов, страниц..." autocomplete="off">
          <kbd class="search-kbd">Esc</kbd>
        </div>
        <div class="search-filters" id="search-filters"></div>
        <div class="search-results" id="search-results">
          <div class="search-hint">Введите запрос или выберите быстрый фильтр</div>
        </div>
        <div class="search-footer">
          <span>↑↓ навигация</span>
          <span>Enter — открыть</span>
          <span>Ctrl+K — поиск</span>
        </div>
      </div>
    `;
    document.body.appendChild(el);
    this.overlay = el;
    this.input = document.getElementById('global-search-input');

    this.input.addEventListener('input', () => {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = setTimeout(() => this.runSearch(this.input.value), 200);
    });

    this.input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); this.moveSelection(1); }
      if (e.key === 'ArrowUp') { e.preventDefault(); this.moveSelection(-1); }
      if (e.key === 'Enter') { e.preventDefault(); this.selectCurrent(); }
    });

    el.addEventListener('click', (e) => {
      if (e.target === el) this.close();
    });

    this.renderQuickFilters();
  },

  renderQuickFilters() {
    const filters = [
      { label: '🔴 Критичные зоны', action: () => { this.close(); App.navigate('zones'); setTimeout(() => Filters.applyZoneFilters({ status: 'critical' }), 300); } },
      { label: '🚨 Алерты', action: () => { this.close(); App.navigate('alerts'); } },
      { label: '📡 Offline устройства', action: () => { this.close(); App.navigate('devices'); setTimeout(() => Filters.applyDeviceFilters({ status: 'offline' }), 300); } },
      { label: '🎬 Сценарии', action: () => { this.close(); App.navigate('scenarios'); } },
      { label: '➕ Новая грядка', action: () => { this.close(); App.navigate('zones-manage'); } },
    ];
    document.getElementById('search-filters').innerHTML = filters.map((f, i) =>
      `<button type="button" class="search-filter-chip" data-idx="${i}">${f.label}</button>`
    ).join('');
    document.getElementById('search-filters').querySelectorAll('.search-filter-chip').forEach((btn, i) => {
      btn.onclick = filters[i].action;
    });
  },

  open() {
    this.overlay.classList.remove('hidden');
    this.input.value = '';
    this.selectedIndex = 0;
    this.lastResults = [];
    this.renderResults([], '');
    setTimeout(() => this.input.focus(), 50);
  },

  close() {
    this.overlay.classList.add('hidden');
  },

  async runSearch(q) {
    if (!q.trim()) {
      this.lastResults = [];
      this.renderResults([], q);
      return;
    }
    try {
      const data = await API.search(q);
      this.lastResults = data.results;
      this.selectedIndex = 0;
      this.renderResults(data.results, q, data.counts);
    } catch {
      document.getElementById('search-results').innerHTML = '<div class="search-hint">Ошибка поиска</div>';
    }
  },

  renderResults(results, q, counts) {
    const el = document.getElementById('search-results');
    if (!q.trim()) {
      el.innerHTML = '<div class="search-hint">Быстрые фильтры выше · или начните вводить</div>';
      return;
    }
    if (!results.length) {
      el.innerHTML = `<div class="search-hint">Ничего не найдено по «${q}»</div>`;
      return;
    }

    const grouped = {};
    for (const r of results) {
      if (!grouped[r.category]) grouped[r.category] = [];
      grouped[r.category].push(r);
    }

    const categoryLabels = {
      navigation: 'Страницы', zones: 'Зоны', devices: 'Устройства', alerts: 'Алерты',
      automation: 'Автоматизация', scenarios: 'Сценарии', actuators: 'Актуаторы', metrics: 'Метрики',
    };

    let html = '';
    let idx = 0;
    for (const [cat, items] of Object.entries(grouped)) {
      html += `<div class="search-group"><div class="search-group-title">${categoryLabels[cat] || cat} (${counts?.[cat] || items.length})</div>`;
      for (const item of items) {
        html += `<div class="search-result ${idx === this.selectedIndex ? 'selected' : ''}" data-idx="${idx}">
          <span class="search-result-icon">${item.icon || '•'}</span>
          <div><div class="search-result-title">${this.highlight(item.title, q)}</div>
          <div class="search-result-sub">${item.subtitle || ''}</div></div>
        </div>`;
        idx++;
      }
      html += '</div>';
    }
    el.innerHTML = html;

    el.querySelectorAll('.search-result').forEach((row) => {
      row.addEventListener('click', () => {
        this.selectedIndex = Number(row.dataset.idx);
        this.selectCurrent();
      });
    });
  },

  highlight(text, q) {
    if (!q) return text;
    const re = new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
    return String(text).replace(re, '<mark>$1</mark>');
  },

  moveSelection(dir) {
    if (!this.lastResults.length) return;
    this.selectedIndex = (this.selectedIndex + dir + this.lastResults.length) % this.lastResults.length;
    this.renderResults(this.lastResults, this.input.value);
    document.querySelector('.search-result.selected')?.scrollIntoView({ block: 'nearest' });
  },

  selectCurrent() {
    const item = this.lastResults[this.selectedIndex];
    if (!item) return;
    this.close();
    if (item.page) App.navigate(item.page, item.param || null);
  },
};

const Filters = {
  barHTML(id, fields) {
    return `<div class="filter-bar" id="${id}">${fields}</div>`;
  },

  select(name, label, options, value = '') {
    const opts = `<option value="">${label}: все</option>` +
      options.map((o) => `<option value="${o.value}" ${o.value === value ? 'selected' : ''}>${o.label}</option>`).join('');
    return `<div class="filter-item"><select name="${name}" class="filter-select">${opts}</select></div>`;
  },

  input(name, placeholder, value = '') {
    return `<div class="filter-item filter-search"><span>🔍</span><input name="${name}" class="filter-input" placeholder="${placeholder}" value="${value || ''}"></div>`;
  },

  bind(barId, onChange) {
    const bar = document.getElementById(barId);
    if (!bar) return;
    const handler = () => {
      const data = {};
      bar.querySelectorAll('select, input').forEach((el) => { data[el.name] = el.value; });
      onChange(data);
    };
    bar.querySelectorAll('select').forEach((el) => el.addEventListener('change', handler));
    let t;
    bar.querySelectorAll('input').forEach((el) => {
      el.addEventListener('input', () => { clearTimeout(t); t = setTimeout(handler, 300); });
    });
  },

  applyZoneFilters(filters) {
    if (typeof ZonesPage !== 'undefined') ZonesPage._pendingFilters = filters;
    App.navigate('zones');
  },

  applyDeviceFilters(filters) {
    if (typeof DevicesPage !== 'undefined') DevicesPage._pendingFilters = filters;
    App.navigate('devices');
  },

  applyAlertFilters(filters) {
    if (typeof AlertsPage !== 'undefined') AlertsPage._pendingFilters = filters;
    App.navigate('alerts');
  },
};
