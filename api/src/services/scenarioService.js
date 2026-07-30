const SCENARIOS = {
  heatwave: {
    id: 'heatwave',
    name: 'Жара / перегрев',
    description: 'Температура резко поднимается выше 35°C — срабатывает вентиляция и алерты',
    icon: '🔥',
    durationSec: 120,
    overrides: { temperature: 36, humidity: 40, soil_moisture: 35 },
  },
  drought: {
    id: 'drought',
    name: 'Засуха',
    description: 'Критически низкая влажность почвы и воды — нужен срочный полив',
    icon: '🏜️',
    durationSec: 120,
    overrides: { soil_moisture: 18, water_level: 12, humidity: 35 },
  },
  frost: {
    id: 'frost',
    name: 'Заморозки',
    description: 'Температура падает ниже 10°C — включается обогрев',
    icon: '❄️',
    durationSec: 120,
    overrides: { temperature: 8, humidity: 90 },
  },
  flood: {
    id: 'flood',
    name: 'Переувлажнение',
    description: 'Слишком много воды в почве — риск корневой гнили',
    icon: '🌊',
    durationSec: 120,
    overrides: { soil_moisture: 92, water_level: 98, humidity: 95 },
  },
  low_light: {
    id: 'low_light',
    name: 'Нехватка света',
    description: 'Освещённость падает — должны включиться фитолампы',
    icon: '🌑',
    durationSec: 120,
    overrides: { light: 800, co2: 320 },
  },
  co2_spike: {
    id: 'co2_spike',
    name: 'Избыток CO₂',
    description: 'CO₂ выше нормы — нужна вентиляция',
    icon: '💨',
    durationSec: 90,
    overrides: { co2: 2200, temperature: 29 },
  },
  optimal: {
    id: 'optimal',
    name: 'Идеальные условия',
    description: 'Все показатели в норме — для демонстрации «зелёного» статуса',
    icon: '✅',
    durationSec: 60,
    overrides: { temperature: 23, humidity: 65, light: 12000, soil_moisture: 55, co2: 800, ph: 6.2, water_level: 70 },
  },
};

const activeScenarios = new Map();
let scenarioPublisher = null;

function setScenarioPublisher(fn) {
  scenarioPublisher = fn;
}

function getScenarios() {
  return Object.values(SCENARIOS);
}

function getScenario(id) {
  return SCENARIOS[id] || null;
}

function getActiveScenarios() {
  const result = [];
  for (const [key, data] of activeScenarios.entries()) {
    result.push({ key, ...data, remainingSec: Math.max(0, Math.ceil((data.endsAt - Date.now()) / 1000)) });
  }
  return result;
}

async function triggerScenario(scenarioId, zoneId = '*') {
  const scenario = getScenario(scenarioId);
  if (!scenario) {
    const err = new Error('Unknown scenario');
    err.status = 400;
    throw err;
  }

  const key = `${scenarioId}:${zoneId}`;
  const endsAt = Date.now() + scenario.durationSec * 1000;

  activeScenarios.set(key, {
    scenarioId,
    zoneId,
    overrides: scenario.overrides,
    startedAt: new Date().toISOString(),
    endsAt,
  });

  if (scenarioPublisher) {
    scenarioPublisher(JSON.stringify({
      action: 'start',
      scenarioId,
      zoneId,
      overrides: scenario.overrides,
      durationSec: scenario.durationSec,
    }));
  }

  setTimeout(() => {
    activeScenarios.delete(key);
    if (scenarioPublisher) {
      scenarioPublisher(JSON.stringify({ action: 'stop', scenarioId, zoneId }));
    }
  }, scenario.durationSec * 1000);

  return { scenario, zoneId, durationSec: scenario.durationSec, active: true };
}

function stopScenario(scenarioId, zoneId = '*') {
  const key = `${scenarioId}:${zoneId}`;
  activeScenarios.delete(key);
  if (scenarioPublisher) {
    scenarioPublisher(JSON.stringify({ action: 'stop', scenarioId, zoneId }));
  }
}

function stopAllScenarios() {
  activeScenarios.clear();
  if (scenarioPublisher) {
    scenarioPublisher(JSON.stringify({ action: 'stop_all' }));
  }
}

function getOverridesForZone(zoneId) {
  const merged = {};
  for (const [, data] of activeScenarios.entries()) {
    if (data.zoneId === '*' || data.zoneId === zoneId) {
      Object.assign(merged, data.overrides);
    }
  }
  return Object.keys(merged).length ? merged : null;
}

module.exports = {
  getScenarios,
  getScenario,
  getActiveScenarios,
  triggerScenario,
  stopScenario,
  stopAllScenarios,
  getOverridesForZone,
  setScenarioPublisher,
};
