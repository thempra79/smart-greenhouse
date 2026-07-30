const Components = {
  cropEmoji(crop) {
    const map = {
      tomatoes: '🍅', cucumbers: '🥒', greens: '🥬', peppers: '🌶️',
      strawberry: '🍓', microgreens: '🌿',
    };
    return map[crop] || '🌱';
  },

  metricIcon(metric) {
    const map = {
      temperature: '🌡️', humidity: '💧', light: '☀️', soil_moisture: '🪴',
      co2: '💨', ph: '⚗️', water_level: '🚰',
    };
    return map[metric] || '📊';
  },

  statusClass(status) {
    if (status === 'critical' || status === 'red') return 'status-critical';
    if (status === 'warning' || status === 'yellow') return 'status-warning';
    return 'status-ok';
  },

  statusBadge(status) {
    const map = {
      ok: ['green', 'Норма'],
      warning: ['yellow', 'Внимание'],
      critical: ['red', 'Критично'],
    };
    const [cls, label] = map[status] || ['green', status];
    return `<span class="badge badge-${cls}">${label}</span>`;
  },

  metricLabel(metric) {
    const labels = {
      temperature: 'Температура', humidity: 'Влажность', light: 'Освещённость',
      soil_moisture: 'Почва', co2: 'CO₂', ph: 'pH', water_level: 'Вода',
    };
    return labels[metric] || metric;
  },

  formatTime(iso) {
    return new Date(iso).toLocaleString('ru-RU');
  },

  statCard(label, value, opts = {}) {
    const { icon = '📊', color = 'green', valueClass = '' } = typeof opts === 'string'
      ? { valueClass: opts }
      : opts;
    return `<div class="card stat-card stat-${color}">
      <div class="stat-icon">${icon}</div>
      <div class="stat-label">${label}</div>
      <div class="stat-value ${valueClass}">${value}</div>
    </div>`;
  },

  zoneCard(zone) {
    const metrics = zone.metrics || {};
    const entries = Object.entries(metrics);
    const control = zone.control || { mode: 'auto', health: 100, alive: true };

    const metricsHtml = entries.length
      ? entries.slice(0, 4).map(([k, m]) =>
          `<div class="metric-item">
            <div class="metric-label">${this.metricIcon(k)} ${this.metricLabel(k)}</div>
            <div class="metric-value ${this.statusClass(m.status)}">${m.value}<small style="font-size:0.7em;color:var(--muted)"> ${m.unit || ''}</small></div>
          </div>`
        ).join('')
      : '<div class="empty-state" style="padding:1rem"><span class="empty-state-icon">📡</span><br>Ожидание данных...</div>';

    const healthHtml = (control.mode === 'abandoned' || !control.alive || control.health < 100)
      ? `<div class="zone-card-health">${this.healthBarHTML(control.health, control.alive)}</div>`
      : '';

    return `<div class="card zone-card status-${zone.status}" onclick="App.navigate('zones','${zone.id}')">
      <div class="zone-header">
        <div>
          <div class="zone-name">${this.cropEmoji(zone.crop)} ${zone.name}</div>
          <div class="zone-crop">${zone.crop} <span class="zone-area">${zone.area} м²</span></div>
        </div>
        <div class="zone-header-badges">${this.controlModeBadge(control)} ${this.statusBadge(zone.status)}</div>
      </div>
      ${healthHtml}
      <div class="metrics-grid">${metricsHtml}</div>
    </div>`;
  },

  alertItem(alert) {
    return `<div class="alert-item severity-${alert.severity}">
      <div class="alert-message">${alert.message}</div>
      <div class="alert-time">${this.formatTime(alert.timestamp)} · ${alert.zone}</div>
    </div>`;
  },

  actuatorIcon(type) {
    const map = {
      irrigation: '💧', ventilation: '🌀', grow_lights: '💡',
      heater: '🔥', co2_injector: '💨', shade_screen: '🪟',
    };
    return map[type] || '⚙️';
  },

  actuatorStateLabel(state) {
    const map = { on: 'Вкл', off: 'Выкл', open: 'Открыто', closed: 'Закрыто', auto: 'Авто' };
    return map[state] || state;
  },

  actuatorPanel(a) {
    const activeStates = ['on', 'closed'];
    const isActive = activeStates.includes(a.state);
    return `<div class="actuator-card" data-zone="${a.zoneId}" data-type="${a.type}">
      <div class="flex-between">
        <div>
          <strong>${this.actuatorIcon(a.type)} ${a.label}</strong>
          <div class="actuator-meta">${a.description || ''}</div>
        </div>
        <span class="badge badge-${isActive ? 'green' : 'blue'}">${this.actuatorStateLabel(a.state)}</span>
      </div>
      <div class="actuator-mode-row">
        <span class="actuator-mode-label">Режим:</span>
        <button type="button" class="mode-btn ${a.mode === 'manual' ? 'active manual' : ''}"
          onclick="ManualControl.setMode('${a.zoneId}','${a.type}','manual')">🔒 Локально</button>
        <button type="button" class="mode-btn ${a.mode === 'auto' ? 'active auto' : ''}"
          onclick="ManualControl.setMode('${a.zoneId}','${a.type}','auto')">🤖 Авто</button>
        ${a.mode === 'manual' ? '<span class="mode-hint">Автоматика не перезапишет устройство</span>' : ''}
      </div>
      <div class="actuator-controls">
        ${a.states.map((s) => `<button type="button" class="btn btn-sm ${a.state === s ? 'active' : 'btn-outline'}"
          onclick="ManualControl.setState('${a.zoneId}','${a.type}','${s}')">${this.actuatorStateLabel(s)}</button>`).join('')}
      </div>
    </div>`;
  },

  thresholdEditorHTML(thresholds, prefix = 'th') {
    const metrics = Object.keys(thresholds);
    const header = `<div class="threshold-legend">
      <span class="legend-item legend-critical">🔴 Критично</span>
      <span class="legend-item legend-warning">⚠️ Внимание</span>
      <span class="legend-item legend-ok">✅ Оптимум</span>
    </div>
    <div class="threshold-grid threshold-grid-head">
      <div>Метрика</div><div>Крит. мин</div><div>Оптим. мин</div><div>Оптим. макс</div><div>Крит. макс</div>
    </div>`;

    const rows = metrics.map((metric) => {
      const t = thresholds[metric] || {};
      const unit = this.metricUnit(metric);
      return `<div class="threshold-grid threshold-row">
        <div class="threshold-metric">${this.metricIcon(metric)} ${this.metricLabel(metric)} <small>${unit}</small></div>
        <input type="number" step="any" id="${prefix}-${metric}-criticalLow" value="${t.criticalLow ?? ''}" class="threshold-input threshold-critical" placeholder="мин">
        <input type="number" step="any" id="${prefix}-${metric}-min" value="${t.min ?? ''}" class="threshold-input threshold-ok" placeholder="мин">
        <input type="number" step="any" id="${prefix}-${metric}-max" value="${t.max ?? ''}" class="threshold-input threshold-ok" placeholder="макс">
        <input type="number" step="any" id="${prefix}-${metric}-criticalHigh" value="${t.criticalHigh ?? ''}" class="threshold-input threshold-critical" placeholder="макс">
      </div>`;
    }).join('');

    return header + rows;
  },

  collectThresholds(thresholdKeys, prefix = 'th') {
    const thresholds = {};
    for (const metric of thresholdKeys) {
      thresholds[metric] = {
        criticalLow: Number(document.getElementById(`${prefix}-${metric}-criticalLow`).value),
        min: Number(document.getElementById(`${prefix}-${metric}-min`).value),
        max: Number(document.getElementById(`${prefix}-${metric}-max`).value),
        criticalHigh: Number(document.getElementById(`${prefix}-${metric}-criticalHigh`).value),
      };
    }
    return thresholds;
  },

  manualParamsEditorHTML(values, prefix = 'mp', enabled = false) {
    const metrics = Object.keys(values);
    const rows = metrics.map((metric) =>
      `<div class="manual-param-row">
        <label>${this.metricIcon(metric)} ${this.metricLabel(metric)}</label>
        <input type="number" step="any" id="${prefix}-${metric}" value="${values[metric]}" class="threshold-input">
        <span class="manual-param-unit">${this.metricUnit(metric)}</span>
      </div>`
    ).join('');

    return `<div class="manual-mode-block ${enabled ? 'manual-active' : ''}">
      <div class="manual-mode-toggle">
        <label class="mode-switch">
          <input type="checkbox" id="${prefix}-enabled" ${enabled ? 'checked' : ''}>
          <span>✋ Ручной режим — фиксированные показания датчиков</span>
        </label>
        <span class="mode-switch-hint">Вместо симуляции на грядке всегда будут заданные вами значения</span>
      </div>
      <div id="${prefix}-fields" class="manual-params-grid" style="${enabled ? '' : 'opacity:0.45;pointer-events:none'}">
        ${rows}
      </div>
    </div>`;
  },

  bindManualParamsToggle(prefix = 'mp') {
    const cb = document.getElementById(`${prefix}-enabled`);
    const fields = document.getElementById(`${prefix}-fields`);
    if (!cb || !fields) return;
    cb.onchange = () => {
      fields.style.opacity = cb.checked ? '1' : '0.45';
      fields.style.pointerEvents = cb.checked ? 'auto' : 'none';
      fields.closest('.manual-mode-block')?.classList.toggle('manual-active', cb.checked);
    };
  },

  collectManualParams(metricKeys, prefix = 'mp') {
    const values = {};
    for (const metric of metricKeys) {
      values[metric] = Number(document.getElementById(`${prefix}-${metric}`).value);
    }
    return values;
  },

  controlModeBadge(control) {
    const c = control || { mode: 'auto', health: 100, alive: true };
    if (!c.alive) return '<span class="badge badge-red">💀 Погибла</span>';
    const map = {
      auto: { cls: 'blue', text: '🤖 Авто' },
      manual: { cls: 'yellow', text: '✋ Ручной' },
      abandoned: { cls: 'red', text: '💀 Без контроля' },
    };
    const m = map[c.mode] || map.auto;
    return `<span class="badge badge-${m.cls}">${m.text}</span>`;
  },

  healthBarHTML(health, alive = true) {
    const h = Math.max(0, Math.min(100, health ?? 100));
    const cls = !alive || h <= 0 ? 'dead' : h < 40 ? 'critical' : h < 70 ? 'low' : 'ok';
    const label = !alive || h <= 0 ? 'Погибла' : h < 40 ? 'Критично' : h < 70 ? 'Угнетена' : 'Здорова';
    return `<div class="health-bar-wrap">
      <div class="health-bar-label"><span>Здоровье грядки</span><span class="health-bar-value">${h}% · ${label}</span></div>
      <div class="health-bar"><div class="health-bar-fill health-${cls}" style="width:${h}%"></div></div>
    </div>`;
  },

  zoneControlSelectorHTML(selectedMode, prefix = 'zc') {
    const modes = [
      { id: 'auto', icon: '🤖', label: 'Авто', hint: 'Система сама регулирует полив, вентиляцию и условия' },
      { id: 'manual', icon: '✋', label: 'Ручной', hint: 'Вы задаёте все параметры и управляете устройствами' },
      { id: 'abandoned', icon: '💀', label: 'Без контроля', hint: 'Никто не следит — грядка постепенно погибает' },
    ];
    return `<div class="zone-mode-grid">${modes.map((m) => `
      <label class="zone-mode-card ${selectedMode === m.id ? `active mode-${m.id}` : ''}">
        <input type="radio" name="${prefix}-mode" value="${m.id}" ${selectedMode === m.id ? 'checked' : ''}>
        <div class="zone-mode-icon">${m.icon}</div>
        <div class="zone-mode-title">${m.label}</div>
        <div class="zone-mode-hint">${m.hint}</div>
      </label>`).join('')}</div>`;
  },

  manualParamsFieldsHTML(values, prefix = 'mp') {
    const metrics = Object.keys(values);
    const rows = metrics.map((metric) =>
      `<div class="manual-param-row">
        <label>${this.metricIcon(metric)} ${this.metricLabel(metric)}</label>
        <input type="number" step="any" id="${prefix}-${metric}" value="${values[metric]}" class="threshold-input">
        <span class="manual-param-unit">${this.metricUnit(metric)}</span>
      </div>`
    ).join('');
    return `<div class="manual-params-grid">${rows}</div>`;
  },

  bindZoneControlSelector(prefix, onChange) {
    const radios = document.querySelectorAll(`input[name="${prefix}-mode"]`);
    radios.forEach((radio) => {
      radio.onchange = () => {
        radios.forEach((r) => {
          r.closest('.zone-mode-card')?.classList.remove('active', 'mode-auto', 'mode-manual', 'mode-abandoned');
        });
        const card = radio.closest('.zone-mode-card');
        card?.classList.add('active', `mode-${radio.value}`);
        onChange?.(radio.value);
      };
    });
  },

  metricUnit(metric) {
    const units = {
      temperature: '°C', humidity: '%', light: 'lux', soil_moisture: '%',
      co2: 'ppm', ph: 'pH', water_level: '%',
    };
    return units[metric] || '';
  },

  loading(text = 'Загрузка...') {
    return `<div class="loading"><div class="spinner"></div><span>${text}</span></div>`;
  },

  createChart(canvasId, labels, datasets, type = 'line') {
    const ctx = document.getElementById(canvasId);
    if (!ctx) return null;

    const defaultDataset = {
      borderWidth: 2,
      pointRadius: 0,
      pointHoverRadius: 4,
      tension: 0.35,
    };

    return new Chart(ctx, {
      type,
      data: {
        labels,
        datasets: datasets.map((d) => ({ ...defaultDataset, ...d })),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { intersect: false, mode: 'index' },
        plugins: {
          legend: { labels: { color: '#8fa3b8', font: { family: 'DM Sans' } } },
        },
        scales: {
          x: {
            ticks: { color: '#8fa3b8', maxTicksLimit: 8, font: { size: 11 } },
            grid: { color: 'rgba(255,255,255,0.04)' },
          },
          y: {
            ticks: { color: '#8fa3b8', font: { family: 'JetBrains Mono', size: 11 } },
            grid: { color: 'rgba(255,255,255,0.04)' },
          },
        },
      },
    });
  },

  toast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateX(100%)';
      setTimeout(() => el.remove(), 300);
    }, 4000);
  },
};
