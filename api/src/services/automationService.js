const redisStore = require('./redisStore');
const actuatorService = require('./actuatorService');
const { getDefaultThresholds } = require('../config/metrics');

const RULES_KEY = 'greenhouse:automation:rules';
const HISTORY_KEY = 'greenhouse:automation:history';

const DEFAULT_RULES = [
  {
    id: 'rule-irrigation-low-moisture',
    name: 'Автополив при низкой влажности почвы',
    enabled: true,
    zoneId: '*',
    condition: { metric: 'soil_moisture', operator: 'lt', value: 35 },
    action: { actuator: 'irrigation', state: 'on', durationSec: 120 },
    cooldownSec: 300,
  },
  {
    id: 'rule-ventilation-high-temp',
    name: 'Вентиляция при перегреве',
    enabled: true,
    zoneId: '*',
    condition: { metric: 'temperature', operator: 'gt', value: 30 },
    action: { actuator: 'ventilation', state: 'on' },
    cooldownSec: 180,
  },
  {
    id: 'rule-lights-low-light',
    name: 'Фитолампы при недостатке света',
    enabled: true,
    zoneId: '*',
    condition: { metric: 'light', operator: 'lt', value: 3000 },
    action: { actuator: 'grow_lights', state: 'on' },
    cooldownSec: 600,
  },
  {
    id: 'rule-heater-low-temp',
    name: 'Обогрев при низкой температуре',
    enabled: false,
    zoneId: '*',
    condition: { metric: 'temperature', operator: 'lt', value: 15 },
    action: { actuator: 'heater', state: 'on' },
    cooldownSec: 300,
  },
  {
    id: 'rule-co2-low',
    name: 'Подача CO₂ при низком уровне',
    enabled: true,
    zoneId: '*',
    condition: { metric: 'co2', operator: 'lt', value: 350 },
    action: { actuator: 'co2_injector', state: 'on', durationSec: 60 },
    cooldownSec: 900,
  },
  {
    id: 'rule-shade-high-light',
    name: 'Затенение при ярком солнце',
    enabled: true,
    zoneId: '*',
    condition: { metric: 'light', operator: 'gt', value: 22000 },
    action: { actuator: 'shade_screen', state: 'closed' },
    cooldownSec: 600,
  },
];

const cooldowns = new Map();
const ruleCooldowns = new Map();
const executionHistory = [];

async function initRules() {
  const existing = await redisStore.get(RULES_KEY);
  if (!existing) {
    await redisStore.set(RULES_KEY, DEFAULT_RULES);
  }
}

async function getRules() {
  await initRules();
  return redisStore.get(RULES_KEY);
}

async function getRuleById(id) {
  const rules = await getRules();
  return rules.find((r) => r.id === id) || null;
}

async function updateRule(id, updates) {
  const rules = await getRules();
  const index = rules.findIndex((r) => r.id === id);
  if (index === -1) {
    const err = new Error('Rule not found');
    err.status = 404;
    throw err;
  }
  rules[index] = { ...rules[index], ...updates };
  await redisStore.set(RULES_KEY, rules);
  return rules[index];
}

async function toggleRule(id) {
  const rule = await getRuleById(id);
  if (!rule) {
    const err = new Error('Rule not found');
    err.status = 404;
    throw err;
  }
  return updateRule(id, { enabled: !rule.enabled });
}

function evaluateCondition(value, condition) {
  switch (condition.operator) {
    case 'lt': return value < condition.value;
    case 'lte': return value <= condition.value;
    case 'gt': return value > condition.value;
    case 'gte': return value >= condition.value;
    case 'eq': return value === condition.value;
    default: return false;
  }
}

function isOnCooldown(ruleId, zoneId) {
  const key = `${ruleId}:${zoneId}`;
  const last = cooldowns.get(key);
  if (!last) return false;
  const cooldownMs = (ruleCooldowns.get(ruleId) || 300) * 1000;
  return Date.now() - last < cooldownMs;
}

function setCooldown(ruleId, zoneId, cooldownSec) {
  cooldowns.set(`${ruleId}:${zoneId}`, Date.now());
  ruleCooldowns.set(ruleId, cooldownSec);
}

async function processReading(reading) {
  const rules = await getRules();
  const triggered = [];

  for (const rule of rules) {
    if (!rule.enabled) continue;
    if (rule.condition.metric !== reading.metric) continue;
    if (rule.zoneId !== '*' && rule.zoneId !== reading.zone) continue;
    if (isOnCooldown(rule.id, reading.zone)) continue;

    const actuatorState = await actuatorService.getActuatorState(reading.zone, rule.action.actuator);
    if (actuatorState.mode === 'manual') continue;

    const zoneControlService = require('./zoneControlService');
    const control = await zoneControlService.getControl(reading.zone);
    if (control.mode !== 'auto') continue;

    if (evaluateCondition(reading.value, rule.condition)) {
      setCooldown(rule.id, reading.zone, rule.cooldownSec || 300);

      const execution = {
        ruleId: rule.id,
        ruleName: rule.name,
        zoneId: reading.zone,
        metric: reading.metric,
        value: reading.value,
        action: rule.action,
        timestamp: new Date().toISOString(),
      };

      executionHistory.unshift(execution);
      if (executionHistory.length > 100) executionHistory.length = 100;

      await actuatorService.setActuatorState(
        reading.zone,
        rule.action.actuator,
        rule.action.state,
        'auto'
      );

      if (rule.action.durationSec) {
        setTimeout(async () => {
          const offState = rule.action.actuator === 'shade_screen' ? 'open' : 'off';
          await actuatorService.setActuatorState(
            reading.zone,
            rule.action.actuator,
            offState,
            'auto'
          );
        }, rule.action.durationSec * 1000);
      }

      triggered.push(execution);
    }
  }

  return triggered;
}

function getExecutionHistory(limit = 50) {
  return executionHistory.slice(0, limit);
}

module.exports = {
  initRules,
  getRules,
  getRuleById,
  updateRule,
  toggleRule,
  processReading,
  getExecutionHistory,
  DEFAULT_RULES,
};
