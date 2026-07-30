const SystemPage = {
  async render(container) {
    container.innerHTML = '<div class="loading">Загрузка...</div>';

    try {
      const [info, health] = await Promise.all([API.systemInfo(), API.health()]);

      const mem = info.memory;
      const memMb = (bytes) => (bytes / 1024 / 1024).toFixed(1) + ' MB';

      container.innerHTML = `
        <div class="grid grid-2 mb-2">
          <div class="card"><h3>Приложение</h3>
            <table>
              <tr><td>Название</td><td>${info.app}</td></tr>
              <tr><td>Версия</td><td>${info.version}</td></tr>
              <tr><td>Node.js</td><td>${info.node}</td></tr>
              <tr><td>Uptime</td><td>${Math.floor(info.uptime / 60)} мин</td></tr>
              <tr><td>RSS память</td><td>${memMb(mem.rss)}</td></tr>
              <tr><td>Heap</td><td>${memMb(mem.heapUsed)} / ${memMb(mem.heapTotal)}</td></tr>
            </table>
          </div>
          <div class="card"><h3>Сервисы</h3>
            <table>
              <tr><td>Статус</td><td class="${health.status === 'healthy' ? 'status-ok' : 'status-warning'}">${health.status}</td></tr>
              <tr><td>MQTT</td><td class="${health.services.mqtt ? 'status-ok' : 'status-critical'}">${health.services.mqtt ? 'OK' : 'OFF'}</td></tr>
              <tr><td>InfluxDB</td><td class="${health.services.influxdb ? 'status-ok' : 'status-critical'}">${health.services.influxdb ? 'OK' : 'OFF'}</td></tr>
              <tr><td>Redis</td><td class="${health.services.redis ? 'status-ok' : 'status-critical'}">${health.services.redis ? 'OK' : 'OFF'}</td></tr>
              <tr><td>WebSocket клиентов</td><td>${info.services.websocketClients}</td></tr>
            </table>
          </div>
        </div>
        <div class="card"><h3>Алерты (память)</h3>
          <p>Всего: ${info.alerts.total} | Критических: ${info.alerts.critical} | Предупреждений: ${info.alerts.warning}</p>
        </div>
      `;
    } catch (err) {
      container.innerHTML = `<div class="empty-state">Ошибка: ${err.message}</div>`;
    }
  },
};
