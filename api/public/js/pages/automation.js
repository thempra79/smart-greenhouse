const AutomationPage = {
  async render(container) {
    container.innerHTML = '<div class="loading">Загрузка правил...</div>';

    try {
      const [rules, history] = await Promise.all([API.automation(), API.automationHistory()]);

      let html = '<div class="section-title">Правила автоматизации</div>';
      for (const rule of rules.rules) {
        html += `<div class="card rule-card ${rule.enabled ? '' : 'disabled'} mb-1">
          <div class="flex-between">
            <div><strong>${rule.name}</strong><br><small style="color:var(--muted)">Если ${rule.condition.metric} ${rule.condition.operator} ${rule.condition.value} → ${rule.action.actuator}: ${rule.action.state}</small></div>
            <button class="btn btn-sm ${rule.enabled ? 'btn-danger' : 'btn'}" onclick="AutomationPage.toggle('${rule.id}')">${rule.enabled ? 'Выключить' : 'Включить'}</button>
          </div>
        </div>`;
      }

      html += `<div class="section-title">История срабатываний</div><div class="card"><table>
        <thead><tr><th>Время</th><th>Правило</th><th>Зона</th><th>Метрика</th><th>Значение</th><th>Действие</th></tr></thead>
        <tbody>${history.history.map((h) => `<tr><td>${Components.formatTime(h.timestamp)}</td><td>${h.ruleName}</td><td>${h.zoneId}</td><td>${h.metric}</td><td>${h.value}</td><td>${h.action.actuator}→${h.action.state}</td></tr>`).join('') || '<tr><td colspan="6">Пока нет срабатываний</td></tr>'}</tbody>
      </table></div>`;

      container.innerHTML = html;
    } catch (err) {
      container.innerHTML = `<div class="empty-state">Ошибка: ${err.message}</div>`;
    }
  },

  async toggle(id) {
    await API.toggleRule(id);
    App.navigate('automation');
  },
};
