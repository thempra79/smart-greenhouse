const AlertsPage = {
  _filters: {},
  _pendingFilters: null,

  async render(container) {
    if (this._pendingFilters) {
      this._filters = { ...this._pendingFilters };
      this._pendingFilters = null;
    }
    container.innerHTML = Components.loading();

    try {
      const [data, stats] = await Promise.all([
        API.filterAlerts(this._filters),
        API.alertStats(),
      ]);

      container.innerHTML = `
        <div class="grid grid-3 mb-2">
          ${Components.statCard('Всего', stats.total, { icon: '📋', color: 'blue' })}
          ${Components.statCard('Критические', stats.critical, { icon: '🚨', color: 'red', valueClass: stats.critical > 0 ? 'status-critical' : '' })}
          ${Components.statCard('Предупреждения', stats.warning, { icon: '⚠️', color: 'yellow' })}
        </div>
        ${Filters.barHTML('alerts-filter-bar',
          Filters.input('q', 'Поиск по сообщению, зоне...', this._filters.q) +
          Filters.select('severity', 'Уровень', [
            { value: 'critical', label: '🔴 Критично' },
            { value: 'warning', label: '⚠️ Предупреждение' },
          ], this._filters.severity) +
          Filters.select('acknowledged', 'Статус', [
            { value: 'false', label: '⏳ Не подтверждены' },
            { value: 'true', label: '✅ Подтверждены' },
          ], this._filters.acknowledged) +
          `<span class="filter-count">Показано: ${data.alerts.length} из ${data.total}</span>`
        )}
        <div class="card table-wrap">
          <table>
            <thead><tr><th>Время</th><th>Зона</th><th>Метрика</th><th>Значение</th><th>Уровень</th><th>Сообщение</th><th></th></tr></thead>
            <tbody id="alerts-tbody"></tbody>
          </table>
        </div>
      `;

      document.getElementById('alerts-tbody').innerHTML = data.alerts.length
        ? data.alerts.map((a) => `<tr>
            <td style="font-family:var(--mono);font-size:0.78rem">${Components.formatTime(a.timestamp)}</td>
            <td>${a.zone}</td>
            <td>${Components.metricIcon(a.metric)} ${Components.metricLabel(a.metric)}</td>
            <td style="font-family:var(--mono)">${a.value}</td>
            <td><span class="badge badge-${a.severity === 'critical' ? 'red' : 'yellow'}">${a.severity}</span></td>
            <td>${a.message}</td>
            <td>${a.acknowledged ? '✅' : `<button class="btn btn-sm btn-outline" onclick="AlertsPage.ack('${a.id}')">OK</button>`}</td>
          </tr>`).join('')
        : '<tr><td colspan="7"><div class="empty-state"><div class="empty-state-icon">✅</div>Нет алертов по фильтру</div></td></tr>';

      Filters.bind('alerts-filter-bar', (f) => {
        this._filters = f;
        this.render(container);
      });
    } catch (err) {
      container.innerHTML = `<div class="empty-state">${err.message}</div>`;
    }
  },

  async ack(id) {
    await API.acknowledgeAlert(id);
    Components.toast('Алерт подтверждён', 'info');
    App.navigate('alerts');
  },
};
