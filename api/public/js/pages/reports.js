const ReportsPage = {
  async render(container) {
    container.innerHTML = '<div class="loading">Генерация отчёта...</div>';

    try {
      const report = await API.dailyReport();

      container.innerHTML = `
        <div class="grid grid-4 mb-2">
          ${Components.statCard('Дата', report.date)}
          ${Components.statCard('Алертов', report.summary.totalAlerts)}
          ${Components.statCard('Критических', report.summary.criticalAlerts, report.summary.criticalAlerts > 0 ? 'status-critical' : '')}
          ${Components.statCard('Автоматизаций', report.summary.automationRuns)}
        </div>
        <div class="section-title">Отчёт по зонам</div>
        <div id="report-zones"></div>
        <div class="mt-1"><button class="btn btn-blue" onclick="ReportsPage.loadWeekly()">Загрузить недельный отчёт</button></div>
        <div id="weekly-report" class="mt-1"></div>
      `;

      const zonesEl = document.getElementById('report-zones');
      zonesEl.innerHTML = report.zones.map((z) => {
        const temp = z.stats?.temperature;
        return `<div class="card mb-1"><h3>${z.zoneName} (${z.crop})</h3>
          <p>Площадь: ${z.area} м² | Температура: min ${temp?.min ?? '—'}, max ${temp?.max ?? '—'}, avg ${temp?.avg ?? '—'}</p>
          <p>Актуаторы: ${z.actuators.map((a) => `${a.label}: ${a.state}`).join(', ')}</p>
        </div>`;
      }).join('');
    } catch (err) {
      container.innerHTML = `<div class="empty-state">Ошибка: ${err.message}</div>`;
    }
  },

  async loadWeekly() {
    const el = document.getElementById('weekly-report');
    el.innerHTML = '<div class="loading">Загрузка...</div>';
    const report = await API.weeklyReport();
    el.innerHTML = `<div class="card"><h3>Недельный отчёт: ${report.period}</h3>
      <p>Всего алертов: ${report.totals.alerts} | Критических: ${report.totals.criticalAlerts} | Автоматизаций: ${report.totals.automationRuns}</p>
      <table><thead><tr><th>Дата</th><th>Алерты</th><th>Критические</th><th>Автоматизация</th></tr></thead>
      <tbody>${report.days.map((d) => `<tr><td>${d.date}</td><td>${d.summary.totalAlerts}</td><td>${d.summary.criticalAlerts}</td><td>${d.summary.automationRuns}</td></tr>`).join('')}</tbody></table>
    </div>`;
  },
};
