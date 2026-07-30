const DashboardPage = {
  chart: null,
  renderTimeout: null,

  async render(container) {
    ManualControl.setRefresh('dashboard');
    container.innerHTML = Components.loading('Загрузка дашборда...');

    try {
      const [overview, alertStats, devices] = await Promise.all([
        API.overview(),
        API.alertStats(),
        API.devices().catch(() => ({ stats: { online: 0, total: 0 } })),
      ]);

      container.innerHTML = `
        <div class="hero-banner">
          <div>
            <div class="hero-title">🌿 Умная теплица</div>
            <div class="hero-subtitle">Мониторинг ${overview.totalZones} зон на ${overview.totalArea} м². Данные обновляются в реальном времени через MQTT и WebSocket.</div>
          </div>
          <div class="hero-stats">
            <div class="hero-stat">
              <div class="hero-stat-value">${overview.statusCounts.ok}</div>
              <div class="hero-stat-label">В норме</div>
            </div>
            <div class="hero-stat">
              <div class="hero-stat-value" style="color:var(--yellow)">${overview.statusCounts.warning}</div>
              <div class="hero-stat-label">Внимание</div>
            </div>
            <div class="hero-stat">
              <div class="hero-stat-value" style="color:var(--red)">${overview.statusCounts.critical}</div>
              <div class="hero-stat-label">Критично</div>
            </div>
          </div>
        </div>

        <div class="grid grid-4 mb-2">
          ${Components.statCard('Зон выращивания', overview.totalZones, { icon: '🌱', color: 'green' })}
          ${Components.statCard('Общая площадь', overview.totalArea + ' м²', { icon: '📐', color: 'blue' })}
          ${Components.statCard('Устройств online', devices.stats.online + '/' + devices.stats.total, { icon: '📡', color: 'blue' })}
          ${Components.statCard('Алертов', alertStats.critical + alertStats.warning, { icon: '🔔', color: alertStats.critical > 0 ? 'red' : 'yellow', valueClass: alertStats.critical > 0 ? 'status-critical' : '' })}
        </div>

        <div class="section-title">Зоны теплицы</div>
        <div class="grid grid-3 mb-2" id="dash-zones"></div>

        <div class="card mb-2">
          <div class="card-header">
            <h3><span class="card-icon card-icon-yellow">⚡</span> Быстрое управление устройствами</h3>
            <a href="#actuators" class="btn btn-sm btn-outline" onclick="event.preventDefault();App.navigate('actuators')">Все актуаторы →</a>
          </div>
          ${ManualControl.quickPanelHTML()}
          <p class="control-hint">Полив, вентиляция и стоп для всех зон. Это управление <em>устройствами</em>, не показаниями датчиков.</p>
        </div>

        <div class="grid grid-2">
          <div class="card">
            <div class="card-header">
              <h3><span class="card-icon card-icon-green">🌡️</span> Температура — Томаты</h3>
              <span class="badge badge-green">Live</span>
            </div>
            <div class="chart-container"><canvas id="dash-chart"></canvas></div>
          </div>
          <div class="card">
            <div class="card-header">
              <h3><span class="card-icon card-icon-red">🔔</span> Последние алерты</h3>
              <a href="#alerts" class="btn btn-sm btn-outline" onclick="event.preventDefault();App.navigate('alerts')">Все →</a>
            </div>
            <div id="dash-alerts" class="alerts-feed"></div>
          </div>
        </div>
      `;

      document.getElementById('dash-zones').innerHTML =
        overview.zones.map((z) => Components.zoneCard(z)).join('');

      const alerts = await API.alerts(8);
      const alertsEl = document.getElementById('dash-alerts');
      alertsEl.innerHTML = alerts.alerts.length
        ? alerts.alerts.map((a) => Components.alertItem(a)).join('')
        : '<div class="empty-state"><div class="empty-state-icon">✅</div>Всё в норме — алертов нет</div>';

      const history = await API.zoneHistory('zone-a', 'temperature', '-1h');
      const labels = history.history.map((h) =>
        new Date(h.time).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
      );
      const values = history.history.map((h) => h.value);

      if (this.chart) this.chart.destroy();
      this.chart = Components.createChart('dash-chart', labels, [{
        label: '°C',
        data: values,
        borderColor: '#34d399',
        backgroundColor: 'rgba(52, 211, 153, 0.08)',
        fill: true,
      }]);
    } catch (err) {
      container.innerHTML = `<div class="empty-state"><div class="empty-state-icon">⚠️</div>Ошибка: ${err.message}</div>`;
    }
  },

  onReading() {
    clearTimeout(this.renderTimeout);
    this.renderTimeout = setTimeout(() => {
      if (App.currentPage === 'dashboard') {
        const container = document.getElementById('app-page');
        if (container) this.updateLive(container);
      }
    }, 2000);
  },

  async updateLive(container) {
    try {
      const overview = await API.overview();
      const zonesEl = document.getElementById('dash-zones');
      if (zonesEl) zonesEl.innerHTML = overview.zones.map((z) => Components.zoneCard(z)).join('');
    } catch { /* ignore */ }
  },
};
