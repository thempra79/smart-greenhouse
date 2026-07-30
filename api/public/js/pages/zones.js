const ZonesPage = {
  chart: null,
  selectedZone: null,
  _filters: {},
  _pendingFilters: null,

  async render(container, zoneId) {
    this.selectedZone = zoneId;
    if (this._pendingFilters) {
      this._filters = { ...this._pendingFilters };
      this._pendingFilters = null;
    }
    container.innerHTML = Components.loading();

    try {
      if (zoneId) {
        await this.renderDetail(container, zoneId);
      } else {
        await this.renderList(container);
      }
    } catch (err) {
      container.innerHTML = `<div class="empty-state"><div class="empty-state-icon">⚠️</div>${err.message}</div>`;
    }
  },

  async renderList(container) {
    const [data, crops] = await Promise.all([
      API.filterZones(this._filters),
      API.crops(),
    ]);

    container.innerHTML = `
      <div class="hero-banner" style="margin-bottom:1.5rem">
        <div>
          <div class="hero-title">🌱 Зоны выращивания</div>
          <div class="hero-subtitle">Фильтруйте по статусу, культуре или ищите по названию</div>
        </div>
      </div>
      ${Filters.barHTML('zones-filter-bar',
        Filters.input('q', 'Поиск по названию, культуре...', this._filters.q) +
        Filters.select('status', 'Статус', [
          { value: 'ok', label: '✅ Норма' },
          { value: 'warning', label: '⚠️ Внимание' },
          { value: 'critical', label: '🔴 Критично' },
        ], this._filters.status) +
        Filters.select('crop', 'Культура', crops.crops.map((c) => ({ value: c.id, label: c.label })), this._filters.crop) +
        Filters.select('sort', 'Сортировка', [
          { value: 'name', label: 'По названию' },
          { value: 'area', label: 'По площади' },
          { value: 'status', label: 'По статусу' },
        ], this._filters.sort || 'name') +
        `<span class="filter-count">Найдено: ${data.total}</span>`
      )}
      <div class="grid grid-3" id="zones-grid"></div>
    `;

    document.getElementById('zones-grid').innerHTML = data.zones.length
      ? data.zones.map((z) => Components.zoneCard(z)).join('')
      : '<div class="empty-state" style="grid-column:1/-1"><div class="empty-state-icon">🔍</div>Нет зон по фильтру</div>';

    Filters.bind('zones-filter-bar', (f) => {
      this._filters = f;
      this.renderList(container);
    });
  },

  async renderDetail(container, zoneId) {
    ManualControl.setRefresh('zones', zoneId);
    const zone = await API.zone(zoneId);
    const actuators = await API.zoneActuators(zoneId);

    container.innerHTML = `
      <button class="btn btn-outline mb-2" onclick="App.navigate('zones')">← Все зоны</button>

      <div class="card mb-2" style="border-left:3px solid var(--accent)">
        <div class="flex-between">
          <div>
            <h2 style="font-size:1.5rem;margin-bottom:0.5rem">${Components.cropEmoji(zone.crop)} ${zone.name}</h2>
            <p style="color:var(--muted)">${zone.description}</p>
          </div>
          ${Components.statusBadge(zone.status)}
          ${Components.controlModeBadge(zone.control)}
        </div>
        ${zone.control?.mode === 'abandoned' || !zone.control?.alive ? Components.healthBarHTML(zone.control?.health, zone.control?.alive) : ''}
        <div class="grid grid-4 mt-1" style="margin-top:1.25rem">
          <div class="metric-item"><div class="metric-label">Культура</div><div class="metric-value" style="font-size:0.95rem">${zone.crop}</div></div>
          <div class="metric-item"><div class="metric-label">Площадь</div><div class="metric-value" style="font-size:0.95rem">${zone.area} м²</div></div>
          <div class="metric-item"><div class="metric-label">Посадка</div><div class="metric-value" style="font-size:0.95rem">${zone.plantingDate}</div></div>
          <div class="metric-item"><div class="metric-label">Урожай</div><div class="metric-value" style="font-size:0.95rem">${zone.harvestExpected}</div></div>
        </div>
      </div>

      <div class="grid grid-2 mb-2">
        <div class="card">
          <div class="card-header"><h3><span class="card-icon card-icon-green">📡</span> Датчики</h3></div>
          <div class="metrics-grid" id="zone-metrics"></div>
        </div>
        <div class="card">
          <div class="card-header">
            <h3><span class="card-icon card-icon-blue">⚙️</span> Устройства</h3>
          </div>
          <div class="mb-1">${ManualControl.quickPanelHTML(zoneId)}</div>
          <div id="zone-actuators"></div>
        </div>
      </div>

      <div class="card mb-2" id="zone-control-wrap">
        <div class="card-header flex-between">
          <h3><span class="card-icon card-icon-yellow">⚙️</span> Режим грядки</h3>
          <button class="btn btn-sm btn-outline" onclick="App.navigate('zones-manage');setTimeout(()=>ZonesManagePage.editControl('${zoneId}'),400)">Настроить</button>
        </div>
        <div id="zone-control-panel"></div>
      </div>

      <div class="card mb-2">
        <div class="card-header">
          <h3><span class="card-icon card-icon-yellow">🎯</span> Пороги этой зоны</h3>
          <button class="btn btn-sm btn-outline" onclick="App.navigate('zones-manage');setTimeout(()=>ZonesManagePage.editThresholds('${zoneId}'),400)">Настроить</button>
        </div>
        <div class="metrics-grid" id="zone-thresholds"></div>
      </div>

      <div class="card">
        <div class="chart-container"><canvas id="zone-chart"></canvas></div>
      </div>
    `;

    document.getElementById('zone-metrics').innerHTML = Object.entries(zone.metrics || {}).map(([k, m]) =>
      `<div class="metric-item">
        <div class="metric-label">${Components.metricIcon(k)} ${Components.metricLabel(k)}</div>
        <div class="metric-value ${Components.statusClass(m.status)}">${m.value} ${m.unit}</div>
      </div>`
    ).join('') || '<div class="empty-state">Нет данных</div>';

    document.getElementById('zone-actuators').innerHTML = actuators.actuators.map((a) =>
      Components.actuatorPanel(a)
    ).join('');

    const control = zone.control || { mode: 'auto', health: 100, alive: true, values: {} };
    const modeHints = {
      auto: '🤖 Автоматический режим — система сама регулирует условия и включает устройства по правилам.',
      manual: '✋ Ручной режим — показания зафиксированы, вы управляете устройствами сами.',
      abandoned: '💀 Без контроля — грядка деградирует, здоровье падает каждые 5 секунд.',
    };
    let controlPanel = `<p class="control-hint mb-1">${modeHints[control.mode] || modeHints.auto}</p>`;
    if (control.mode === 'abandoned' || !control.alive) {
      controlPanel += Components.healthBarHTML(control.health, control.alive);
    }
    if (control.mode === 'manual') {
      controlPanel += `<div class="metrics-grid mt-1">${Object.entries(control.values || {}).map(([k, v]) =>
        `<div class="metric-item"><div class="metric-label">${Components.metricLabel(k)}</div>
         <div class="metric-value" style="font-family:var(--mono)">${v} ${Components.metricUnit(k)}</div></div>`
      ).join('')}</div>`;
    }
    if (!control.alive) {
      controlPanel += '<p class="control-warning mt-1"><strong>Грядка погибла.</strong> Переключите режим на «Авто» или «Ручной», чтобы восстановить.</p>';
    }
    document.getElementById('zone-control-panel').innerHTML = controlPanel;

    document.getElementById('zone-thresholds').innerHTML = Object.entries(zone.thresholds || {}).map(([k, t]) =>
      `<div class="metric-item">
        <div class="metric-label">${Components.metricLabel(k)}</div>
        <div class="metric-value" style="font-size:0.78rem;font-family:var(--mono)">
          <span style="color:var(--red)">${t.criticalLow}</span> ·
          <span style="color:var(--accent-bright)">${t.min}–${t.max}</span> ·
          <span style="color:var(--red)">${t.criticalHigh}</span>
        </div>
      </div>`
    ).join('');

    const history = await API.zoneHistory(zoneId, 'temperature', '-24h');
    const labels = history.history.map((h) => new Date(h.time).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }));
    if (this.chart) this.chart.destroy();
    this.chart = Components.createChart('zone-chart', labels, [{
      label: '°C', data: history.history.map((h) => h.value),
      borderColor: '#38bdf8', backgroundColor: 'rgba(56,189,248,0.08)', fill: true,
    }]);
  },

};
