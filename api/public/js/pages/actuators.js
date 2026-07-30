const ActuatorsPage = {
  _filters: { zone: '' },

  async render(container) {
    ManualControl.setRefresh('actuators');
    container.innerHTML = Components.loading();

    try {
      const [data, log, zonesData] = await Promise.all([
        API.actuators(),
        API.actuatorLog(),
        API.zones(),
      ]);

      const zones = zonesData.zones || [];
      let actuators = data.actuators;
      if (this._filters.zone) {
        actuators = actuators.filter((a) => a.zoneId === this._filters.zone);
      }

      const grouped = {};
      for (const a of actuators) {
        if (!grouped[a.zoneId]) grouped[a.zoneId] = [];
        grouped[a.zoneId].push(a);
      }

      const manualCount = data.actuators.filter((a) => a.mode === 'manual').length;

      let html = `
        <div class="hero-banner" style="margin-bottom:1.5rem">
          <div>
            <div class="hero-title">⚙️ Устройства теплицы</div>
            <div class="hero-subtitle">Полив, вентиляция, освещение — управление актуаторами (не путать с ✋ ручным режимом грядки в разделе «Грядки»)</div>
          </div>
        </div>

        <div class="card mb-2">
          <div class="card-header"><h3><span class="card-icon card-icon-yellow">⚡</span> Быстрые команды</h3></div>
          ${ManualControl.quickPanelHTML()}
          <p class="control-hint">Команды применяются ко всем зонам и переводят устройства в ручной режим</p>
        </div>

        ${Filters.barHTML('actuators-filter-bar',
          Filters.select('zone', 'Зона', zones.map((z) => ({ value: z.id, label: z.name })), this._filters.zone) +
          `<span class="filter-count">Показано: ${actuators.length}</span>`
        )}

        <div class="grid grid-2">`;

      for (const [zoneId, zoneActuators] of Object.entries(grouped)) {
        const zoneName = zones.find((z) => z.id === zoneId)?.name || zoneId;
        html += `<div class="card">
          <div class="card-header flex-between">
            <h3>🌱 ${zoneName}</h3>
            ${ManualControl.quickPanelHTML(zoneId)}
          </div>`;
        for (const a of zoneActuators) {
          html += Components.actuatorPanel(a);
        }
        html += '</div>';
      }

      if (!Object.keys(grouped).length) {
        html += '<div class="empty-state" style="grid-column:1/-1"><div class="empty-state-icon">🔍</div>Нет актуаторов по фильтру</div>';
      }

      html += `</div>
        <div class="section-title">Журнал команд</div>
        <div class="card table-wrap"><table>
          <thead><tr><th>Время</th><th>Зона</th><th>Устройство</th><th>Действие</th><th>Режим</th></tr></thead>
          <tbody>${log.commands.map((c) => `<tr>
            <td style="font-family:var(--mono);font-size:0.8rem">${Components.formatTime(c.timestamp)}</td>
            <td>${c.zoneId}</td>
            <td>${Components.actuatorIcon(c.type)} ${c.type}</td>
            <td><span class="badge badge-green">${Components.actuatorStateLabel(c.state)}</span></td>
            <td><span class="badge badge-${c.mode === 'manual' ? 'yellow' : 'blue'}">${c.mode === 'manual' ? '✋ Ручной' : '🤖 Авто'}</span></td>
          </tr>`).join('') || '<tr><td colspan="5">Пока нет команд</td></tr>'}</tbody>
        </table></div>`;

      container.innerHTML = html;

      Filters.bind('actuators-filter-bar', (f) => {
        this._filters = f;
        this.render(container);
      });
    } catch (err) {
      container.innerHTML = `<div class="empty-state">${err.message}</div>`;
    }
  },
};
