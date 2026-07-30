const ZonesManagePage = {
  _crops: [],
  _zones: [],
  _defaultThresholds: {},
  _metrics: [],

  async render(container) {
    container.innerHTML = Components.loading();

    try {
      const [zonesData, cropsData, metricsData, globalTh] = await Promise.all([
        API.zones(),
        API.crops(),
        API.metrics(),
        API.thresholds(),
      ]);

      this._crops = cropsData.crops;
      this._zones = zonesData.zones;
      this._metrics = metricsData.metrics.map((m) => m.id);
      this._defaultThresholds = globalTh.thresholds;

      container.innerHTML = `
        <div class="hero-banner mb-2">
          <div>
            <div class="hero-title">➕ Управление грядками</div>
            <div class="hero-subtitle">Создайте грядку, задайте пороги и выберите режим: <strong>авто</strong>, <strong>ручной</strong> или <strong>без контроля</strong></div>
          </div>
          <button class="btn" onclick="ZonesManagePage.showForm()">+ Новая грядка</button>
        </div>

        <div id="zone-form-wrap" class="card mb-2" style="display:none"></div>
        <div id="threshold-form-wrap" class="card mb-2" style="display:none"></div>
        <div id="control-form-wrap" class="card mb-2" style="display:none"></div>

        <div class="section-title">Все грядки (${zonesData.zones.length})</div>
        <div id="zones-table"></div>
      `;

      this.renderTable(zonesData.zones);
    } catch (err) {
      container.innerHTML = `<div class="empty-state">${err.message}</div>`;
    }
  },

  renderTable(zones) {
    const el = document.getElementById('zones-table');
    el.innerHTML = `<div class="card table-wrap"><table>
      <thead><tr><th>Грядка</th><th>Культура</th><th>Режим</th><th>Площадь</th><th>Статус</th><th>Действия</th></tr></thead>
      <tbody>${zones.map((z) => `<tr>
        <td><strong>${Components.cropEmoji(z.crop)} ${z.name}</strong><br><small style="color:var(--muted)">${z.id}</small></td>
        <td>${z.crop}</td>
        <td>${Components.controlModeBadge(z.control || (z.manual?.enabled ? { mode: 'manual' } : { mode: 'auto' }))}</td>
        <td>${z.area} м²</td>
        <td>${Components.statusBadge(z.status)}</td>
        <td class="table-actions">
          <button class="btn btn-sm btn-outline" title="Редактировать" onclick="ZonesManagePage.edit('${z.id}')">✏️</button>
          <button class="btn btn-sm btn-outline" title="Режим грядки" onclick="ZonesManagePage.editControl('${z.id}')">⚙️</button>
          <button class="btn btn-sm btn-outline" title="Пороги" onclick="ZonesManagePage.editThresholds('${z.id}')">🎯</button>
          <button class="btn btn-sm btn-outline" title="Мониторинг" onclick="App.navigate('zones','${z.id}')">📊</button>
          <button class="btn btn-sm btn-danger" title="Удалить" onclick="ZonesManagePage.remove('${z.id}')">🗑</button>
        </td>
      </tr>`).join('')}</tbody>
    </table></div>`;
    this._zones = zones;
  },

  async showForm(zone = null) {
    document.getElementById('threshold-form-wrap').style.display = 'none';
    document.getElementById('control-form-wrap').style.display = 'none';
    const wrap = document.getElementById('zone-form-wrap');
    wrap.style.display = 'block';
    wrap.scrollIntoView({ behavior: 'smooth', block: 'start' });

    let thresholds = { ...this._defaultThresholds };
    if (zone) {
      const data = await API.zoneThresholds(zone.id);
      thresholds = data.thresholds;
    }

    const crops = this._crops.map((c) =>
      `<option value="${c.id}" ${zone?.crop === c.id ? 'selected' : ''}>${c.label}</option>`
    ).join('');

    wrap.innerHTML = `
      <h3>${zone ? '✏️ Редактировать грядку' : '➕ Новая грядка'}</h3>
      <form id="zone-form">
        <div class="grid grid-2 mb-1">
          <div class="form-group"><label>Название</label><input name="name" value="${zone?.name || ''}" required placeholder="Например: Базилик"></div>
          <div class="form-group"><label>Культура</label><select name="crop">${crops}</select></div>
          <div class="form-group"><label>Площадь (м²)</label><input name="area" type="number" value="${zone?.area || 10}" min="1"></div>
          <div class="form-group"><label>Дата посадки</label><input name="plantingDate" type="date" value="${zone?.plantingDate || ''}"></div>
        </div>
        <div class="form-group"><label>Описание</label><input name="description" value="${zone?.description || ''}" placeholder="Краткое описание зоны"></div>

        <div class="threshold-section">
          <div class="flex-between mb-1">
            <h4>🎯 Пороговые значения (когда считать нормой / алертом)</h4>
            <button type="button" class="btn btn-sm btn-outline" onclick="ZonesManagePage.applyGlobalDefaults('zone-th')">↩️ Как у всех</button>
          </div>
          ${Components.thresholdEditorHTML(thresholds, 'zone-th')}
        </div>

        <div style="display:flex;gap:0.5rem;margin-top:1.25rem">
          <button type="submit" class="btn">${zone ? 'Сохранить' : 'Создать грядку'}</button>
          <button type="button" class="btn btn-outline" onclick="document.getElementById('zone-form-wrap').style.display='none'">Отмена</button>
        </div>
      </form>
    `;

    document.getElementById('zone-form').onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const data = Object.fromEntries(fd.entries());
      data.area = Number(data.area);
      data.thresholds = Components.collectThresholds(this._metrics, 'zone-th');

      try {
        if (zone) {
          const { thresholds: th, ...zoneData } = data;
          await API.updateZone(zone.id, zoneData);
          await API.setZoneThresholds(zone.id, th);
          Components.toast(`Грядка «${data.name}» обновлена`, 'info');
        } else {
          await API.createZone(data);
          Components.toast(`Грядка «${data.name}» создана`, 'info');
        }
        App.navigate('zones-manage');
      } catch (err) {
        Components.toast(err.message, 'critical');
      }
    };
  },

  async editControl(zoneId) {
    document.getElementById('zone-form-wrap').style.display = 'none';
    document.getElementById('threshold-form-wrap').style.display = 'none';
    const wrap = document.getElementById('control-form-wrap');
    wrap.style.display = 'block';
    wrap.scrollIntoView({ behavior: 'smooth', block: 'start' });

    ManualControl.setRefresh('zones-manage');

    const zone = this._zones.find((z) => z.id === zoneId);
    const control = await API.zoneControl(zoneId);
    let selectedMode = control.mode;

    const renderPanel = () => {
      const manualBlock = selectedMode === 'manual' ? `
        <div class="control-section mb-1">
          <h4>📊 Параметры датчиков</h4>
          <p class="control-hint mb-1">Симулятор будет показывать именно эти значения — без случайных колебаний.</p>
          ${Components.manualParamsFieldsHTML(control.values, 'edit-mp')}
          <button type="button" class="btn btn-sm btn-outline mt-1" id="fill-control-btn">📊 Из порогов (середина оптимума)</button>
        </div>
        <div class="control-section mb-1">
          <h4>⚙️ Действия с устройствами</h4>
          <p class="control-hint mb-1">Команды применяются к этой грядке и переводят устройства в локальный режим.</p>
          ${ManualControl.quickPanelHTML(zoneId)}
        </div>` : '';

      const abandonBlock = selectedMode === 'abandoned' ? `
        <div class="control-warning mb-1">
          <strong>⚠️ Режим «Без контроля»</strong>
          <p>Автоматика отключена. Влажность, температура и другие показатели будут ухудшаться каждые 5 секунд. Когда здоровье упадёт до 0 — грядка погибнет.</p>
        </div>` : '';

      const autoBlock = selectedMode === 'auto' ? `
        <p class="control-hint mb-1">🤖 Система сама регулирует условия: симулятор генерирует реалистичные показания, автоматика включает полив и вентиляцию по правилам.</p>` : '';

      wrap.innerHTML = `
        <div class="flex-between mb-1">
          <h3>⚙️ Режим грядки: ${zone?.name || zoneId}</h3>
          <button type="button" class="btn btn-sm btn-outline" onclick="document.getElementById('control-form-wrap').style.display='none'">✕</button>
        </div>
        ${Components.healthBarHTML(control.health, control.alive)}
        ${Components.zoneControlSelectorHTML(selectedMode, 'edit-zc')}
        ${abandonBlock}${autoBlock}${manualBlock}
        <div style="display:flex;gap:0.5rem;margin-top:1.25rem;flex-wrap:wrap">
          <button type="button" class="btn" id="save-control-btn">Сохранить режим</button>
        </div>
      `;

      Components.bindZoneControlSelector('edit-zc', (mode) => {
        selectedMode = mode;
        renderPanel();
      });

      document.getElementById('fill-control-btn')?.addEventListener('click', async () => {
        const data = await API.fillZoneManualDefaults(zoneId);
        control.values = data.values;
        for (const metric of this._metrics) {
          const el = document.getElementById(`edit-mp-${metric}`);
          if (el) el.value = data.values[metric];
        }
        Components.toast('Подставлены значения из порогов', 'info');
      });

      document.getElementById('save-control-btn').onclick = async () => {
        if (selectedMode === 'abandoned' && control.mode !== 'abandoned') {
          if (!confirm('Включить режим «Без контроля»? Грядка начнёт деградировать.')) return;
        }
        const body = { mode: selectedMode };
        if (selectedMode === 'manual') {
          body.values = Components.collectManualParams(this._metrics, 'edit-mp');
        }
        await API.setZoneControl(zoneId, body);
        const labels = { auto: '🤖 Авто', manual: '✋ Ручной', abandoned: '💀 Без контроля' };
        Components.toast(`Режим: ${labels[selectedMode]}`, 'info');
        App.navigate('zones-manage');
      };
    };

    renderPanel();
  },

  editManual(zoneId) {
    this.editControl(zoneId);
  },

  applyGlobalDefaults(prefix) {
    for (const metric of this._metrics) {
      const t = this._defaultThresholds[metric];
      if (!t) continue;
      document.getElementById(`${prefix}-${metric}-criticalLow`).value = t.criticalLow;
      document.getElementById(`${prefix}-${metric}-min`).value = t.min;
      document.getElementById(`${prefix}-${metric}-max`).value = t.max;
      document.getElementById(`${prefix}-${metric}-criticalHigh`).value = t.criticalHigh;
    }
    Components.toast('Подставлены глобальные значения', 'info');
  },

  async editThresholds(zoneId) {
    document.getElementById('zone-form-wrap').style.display = 'none';
    document.getElementById('control-form-wrap').style.display = 'none';
    const wrap = document.getElementById('threshold-form-wrap');
    wrap.style.display = 'block';
    wrap.scrollIntoView({ behavior: 'smooth', block: 'start' });

    const zone = this._zones.find((z) => z.id === zoneId);
    const data = await API.zoneThresholds(zoneId);

    wrap.innerHTML = `
      <div class="flex-between mb-1">
        <h3>🎯 Пороги: ${zone?.name || zoneId}</h3>
        <button type="button" class="btn btn-sm btn-outline" onclick="document.getElementById('threshold-form-wrap').style.display='none'">✕</button>
      </div>
      ${Components.thresholdEditorHTML(data.thresholds, 'edit-th')}
      <div style="display:flex;gap:0.5rem;margin-top:1.25rem">
        <button type="button" class="btn" id="save-thresholds-btn">Сохранить пороги</button>
        <button type="button" class="btn btn-outline" onclick="ZonesManagePage.applyGlobalDefaults('edit-th')">↩️ Как у всех</button>
        <button type="button" class="btn btn-outline" id="reset-thresholds-btn">Сбросить на глобальные</button>
      </div>
    `;

    document.getElementById('save-thresholds-btn').onclick = async () => {
      await API.setZoneThresholds(zoneId, Components.collectThresholds(this._metrics, 'edit-th'));
      Components.toast('Пороги сохранены', 'info');
      App.navigate('zones-manage');
    };

    document.getElementById('reset-thresholds-btn').onclick = async () => {
      await API.resetZoneThresholds(zoneId);
      Components.toast('Пороги сброшены', 'info');
      App.navigate('zones-manage');
    };
  },

  edit(zoneId) {
    const zone = this._zones.find((z) => z.id === zoneId);
    if (zone) this.showForm(zone);
  },

  async remove(zoneId) {
    if (!confirm(`Удалить грядку ${zoneId}?`)) return;
    try {
      await API.deleteZone(zoneId);
      Components.toast('Грядка удалена', 'info');
      App.navigate('zones-manage');
    } catch (err) {
      Components.toast(err.message, 'critical');
    }
  },
};
