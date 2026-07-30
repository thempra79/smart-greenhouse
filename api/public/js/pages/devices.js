const DevicesPage = {
  _filters: {},
  _pendingFilters: null,

  async render(container) {
    if (this._pendingFilters) {
      this._filters = { ...this._pendingFilters };
      this._pendingFilters = null;
    }
    container.innerHTML = Components.loading();

    try {
      const data = await API.filterDevices(this._filters);
      const stats = await API.devices().then((r) => r.stats);

      container.innerHTML = `
        <div class="grid grid-4 mb-2">
          ${Components.statCard('Всего', stats.total, { icon: '📡', color: 'blue' })}
          ${Components.statCard('Online', stats.online, { icon: '✅', color: 'green' })}
          ${Components.statCard('Offline', stats.offline, { icon: '🔴', color: 'red', valueClass: stats.offline > 0 ? 'status-critical' : '' })}
          ${Components.statCard('Датчиков', stats.sensors, { icon: '📊', color: 'blue' })}
        </div>
        ${Filters.barHTML('devices-filter-bar',
          Filters.input('q', 'Поиск по ID, названию...', this._filters.q) +
          Filters.select('type', 'Тип', [
            { value: 'sensor', label: '📡 Датчик' },
            { value: 'actuator', label: '⚙️ Актуатор' },
          ], this._filters.type) +
          Filters.select('status', 'Статус', [
            { value: 'online', label: '✅ Online' },
            { value: 'offline', label: '🔴 Offline' },
          ], this._filters.status) +
          `<span class="filter-count">Найдено: ${data.total}</span>`
        )}
        <div class="card table-wrap">
          <table>
            <thead><tr><th>ID</th><th>Тип</th><th>Зона</th><th>Название</th><th>Статус</th><th>Последний сигнал</th></tr></thead>
            <tbody>${data.devices.map((d) => `<tr>
              <td><code>${d.id}</code></td>
              <td>${d.type === 'sensor' ? '📡' : '⚙️'} ${d.type}</td>
              <td>${d.zoneId}</td>
              <td>${d.label}</td>
              <td class="${d.status === 'online' ? 'device-online' : 'device-offline'}">${d.status}</td>
              <td style="font-family:var(--mono);font-size:0.78rem">${Components.formatTime(d.lastSeen)}</td>
            </tr>`).join('') || '<tr><td colspan="6"><div class="empty-state">Нет устройств по фильтру</div></td></tr>'}</tbody>
          </table>
        </div>
      `;

      Filters.bind('devices-filter-bar', (f) => {
        this._filters = f;
        this.render(container);
      });
    } catch (err) {
      container.innerHTML = `<div class="empty-state">${err.message}</div>`;
    }
  },
};
