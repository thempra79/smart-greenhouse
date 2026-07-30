const METRICS = {
  temperature: { unit: '°C', base: 23, amplitude: 4, anomaly: 38 },
  humidity: { unit: '%', base: 65, amplitude: 10, anomaly: 30 },
  light: { unit: 'lux', base: 12000, amplitude: 5000, anomaly: 500 },
  soil_moisture: { unit: '%', base: 55, amplitude: 8, anomaly: 20 },
  co2: { unit: 'ppm', base: 800, amplitude: 200, anomaly: 1800 },
  ph: { unit: 'pH', base: 6.2, amplitude: 0.4, anomaly: 4.8 },
  water_level: { unit: '%', base: 70, amplitude: 10, anomaly: 8 },
};

const ACTUATOR_TYPES = ['irrigation', 'ventilation', 'grow_lights', 'heater', 'co2_injector', 'shade_screen'];

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function noise(amplitude) {
  return (Math.random() - 0.5) * 2 * amplitude;
}

function dayFactor() {
  const hour = new Date().getHours();
  const daylight = Math.sin(((hour - 6) / 24) * Math.PI * 2);
  return clamp((daylight + 1) / 2, 0, 1);
}

function generateValue(metric, forceAnomaly = false, actuatorEffects = {}) {
  const config = METRICS[metric];
  const factor = dayFactor();

  if (forceAnomaly) return Number(config.anomaly.toFixed(2));

  let value;

  switch (metric) {
    case 'light':
      value = config.base * factor + factor * config.amplitude + noise(800);
      if (actuatorEffects.grow_lights === 'on') value += 8000;
      if (actuatorEffects.shade_screen === 'closed') value *= 0.3;
      return Math.round(clamp(value, 0, 25000));

    case 'temperature':
      value = config.base + factor * 3 + noise(config.amplitude / 2);
      if (actuatorEffects.heater === 'on') value += 4;
      if (actuatorEffects.ventilation === 'on') value -= 2;
      return Number(clamp(value, 10, 40).toFixed(2));

    case 'humidity':
      value = config.base + noise(config.amplitude);
      if (actuatorEffects.irrigation === 'on') value += 8;
      if (actuatorEffects.ventilation === 'on') value -= 5;
      return Number(clamp(value, 20, 100).toFixed(2));

    case 'soil_moisture':
      value = config.base + noise(config.amplitude);
      if (actuatorEffects.irrigation === 'on') value += 15;
      return Number(clamp(value, 5, 95).toFixed(2));

    case 'co2':
      value = config.base + noise(config.amplitude);
      if (actuatorEffects.co2_injector === 'on') value += 400;
      if (actuatorEffects.ventilation === 'on') value -= 150;
      return Math.round(clamp(value, 300, 2500));

    case 'ph':
      value = config.base + noise(config.amplitude / 4);
      if (actuatorEffects.irrigation === 'on') value -= 0.1;
      return Number(clamp(value, 4.0, 8.5).toFixed(2));

    case 'water_level':
      value = config.base + noise(config.amplitude);
      if (actuatorEffects.irrigation === 'on') value += 10;
      return Number(clamp(value, 0, 100).toFixed(2));

    default:
      return Number(clamp(config.base + noise(config.amplitude), 0, 100).toFixed(2));
  }
}

module.exports = { METRICS, ACTUATOR_TYPES, generateValue, dayFactor };
