const StatisticsPage = {
  chart: null,

  async render(container) {
    container.innerHTML = '<div class="loading">Загрузка статистики...</div>';

    try {
      const [stats, comparison] = await Promise.all([
        API.statistics('-24h'),
        API.compareMetric('temperature', '-24h'),
      ]);

      container.innerHTML = `
        <div class="card mb-2"><h3>Сравнение температуры по зонам (24ч)</h3>
          <div class="chart-container"><canvas id="stats-chart"></canvas></div>
        </div>
        <div class="section-title">Статистика по зонам</div>
        <div id="stats-zones"></div>
      `;

      const labels = stats.zones.map((z) => z.zoneName);
      const avgs = stats.zones.map((z) => z.stats?.temperature?.avg || 0);
      if (this.chart) this.chart.destroy();
      const ctx = document.getElementById('stats-chart');
      this.chart = new Chart(ctx, {
        type: 'bar',
        data: {
          labels,
          datasets: [{
            label: 'Средняя °C',
            data: avgs,
            backgroundColor: ['#22c55e','#38bdf8','#eab308','#f97316','#ef4444','#a78bfa'],
          }],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { labels: { color: '#7d8fa3' } } },
          scales: {
            x: { ticks: { color: '#7d8fa3' }, grid: { color: '#2a3544' } },
            y: { ticks: { color: '#7d8fa3' }, grid: { color: '#2a3544' } },
          },
        },
      });

      const zonesEl = document.getElementById('stats-zones');
      zonesEl.innerHTML = stats.zones.map((z) => {
        const rows = Object.entries(z.stats || {}).filter(([, v]) => v).map(([metric, s]) =>
          `<tr><td>${Components.metricLabel(metric)}</td><td>${s.min ?? '—'}</td><td>${s.max ?? '—'}</td><td>${s.avg ?? '—'}</td><td>${s.count}</td></tr>`
        ).join('');
        return `<div class="card mb-1"><h3>${z.zoneName}</h3><table><thead><tr><th>Метрика</th><th>Min</th><th>Max</th><th>Avg</th><th>Точек</th></tr></thead><tbody>${rows}</tbody></table></div>`;
      }).join('');
    } catch (err) {
      container.innerHTML = `<div class="empty-state">Ошибка: ${err.message}</div>`;
    }
  },
};
