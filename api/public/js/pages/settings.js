const SettingsPage = {
  _metrics: [],

  async render(container) {
    container.innerHTML = Components.loading();

    try {
      const data = await API.thresholds();
      this._metrics = Object.keys(data.thresholds);

      container.innerHTML = `
        <div class="hero-banner mb-2">
          <div>
            <div class="hero-title">🔧 Глобальные пороги</div>
            <div class="hero-subtitle">Значения по умолчанию для всех грядок. Индивидуальные пороги — в разделе «Грядки» → 🎯</div>
          </div>
        </div>

        <div class="card">
          <p class="control-hint mb-1">
            <strong>✅ Оптимум</strong> — между «Оптим. мин» и «Оптим. макс» (зелёный статус)<br>
            <strong>⚠️ Внимание</strong> — между критическим и оптимальным порогом<br>
            <strong>🔴 Критично</strong> — ниже «Крит. мин» или выше «Крит. макс»
          </p>
          <form id="thresholds-form">
            ${Components.thresholdEditorHTML(data.thresholds, 'global-th')}
            <div style="display:flex;gap:0.5rem;margin-top:1.25rem">
              <button type="submit" class="btn">Сохранить для всех</button>
              <button type="button" class="btn btn-outline" onclick="SettingsPage.reset()">Сбросить по умолчанию</button>
            </div>
          </form>
        </div>
      `;

      document.getElementById('thresholds-form').onsubmit = async (e) => {
        e.preventDefault();
        const thresholds = Components.collectThresholds(this._metrics, 'global-th');
        await API.setThresholds(thresholds);
        Components.toast('Глобальные пороги сохранены', 'info');
        App.navigate('settings');
      };
    } catch (err) {
      container.innerHTML = `<div class="empty-state">${err.message}</div>`;
    }
  },

  async reset() {
    if (!confirm('Сбросить глобальные пороги к заводским значениям?')) return;
    await API.resetThresholds();
    Components.toast('Пороги сброшены', 'info');
    App.navigate('settings');
  },
};
