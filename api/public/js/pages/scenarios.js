const ScenariosPage = {
  async render(container) {
    container.innerHTML = Components.loading();

    try {
      const [scenarios, active, zonesData] = await Promise.all([
        API.scenarios(), API.activeScenarios(), API.zones(),
      ]);

      const zoneOptions = `<option value="*">Все зоны</option>` +
        zonesData.zones.map((z) => `<option value="${z.id}">${z.name}</option>`).join('');

      container.innerHTML = `
        <div class="hero-banner mb-2">
          <div>
            <div class="hero-title">🎬 Демо-сценарии</div>
            <div class="hero-subtitle">Запускайте ситуации «слишком жарко», «засуха», «заморозки» — система отреагирует алертами и автоматизацией. Идеально для защиты проекта.</div>
          </div>
          ${active.active?.length ? `<button class="btn btn-danger" onclick="ScenariosPage.stopAll()">⏹ Остановить все</button>` : ''}
        </div>

        ${active.active?.length ? `<div class="card mb-2" style="border-left:3px solid var(--yellow)">
          <h3>🔴 Активные сценарии</h3>
          ${active.active.map((a) => `<div class="alert-item"><strong>${a.scenarioId}</strong> → ${a.zoneId} (осталось ~${a.remainingSec} сек)</div>`).join('')}
        </div>` : ''}

        <div class="grid grid-2" id="scenarios-grid"></div>
      `;

      document.getElementById('scenarios-grid').innerHTML = scenarios.scenarios.map((s) => `
        <div class="card">
          <div class="flex-between mb-1">
            <h3>${s.icon} ${s.name}</h3>
            <span class="badge badge-blue">${s.durationSec} сек</span>
          </div>
          <p style="color:var(--muted);font-size:0.85rem;margin-bottom:1rem">${s.description}</p>
          <div class="form-group">
            <label>Зона</label>
            <select id="scenario-zone-${s.id}">${zoneOptions}</select>
          </div>
          <button class="btn btn-sm" onclick="ScenariosPage.trigger('${s.id}')">▶ Запустить</button>
        </div>
      `).join('');
    } catch (err) {
      container.innerHTML = `<div class="empty-state">${err.message}</div>`;
    }
  },

  async trigger(id) {
    const select = document.getElementById(`scenario-zone-${id}`);
    const zoneId = select?.value || '*';
    try {
      await API.triggerScenario(id, zoneId);
      Components.toast(`Сценарий «${id}» запущен`, 'warning');
      App.navigate('scenarios');
    } catch (err) {
      Components.toast(err.message, 'critical');
    }
  },

  async stopAll() {
    await API.stopScenarios();
    Components.toast('Все сценарии остановлены', 'info');
    App.navigate('scenarios');
  },
};
