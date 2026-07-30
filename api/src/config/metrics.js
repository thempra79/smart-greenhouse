const METRICS = {
  temperature: {
    label: 'Температура',
    unit: '°C',
    icon: 'thermo',
    min: 18,
    max: 28,
    criticalLow: 12,
    criticalHigh: 35,
  },
  humidity: {
    label: 'Влажность воздуха',
    unit: '%',
    icon: 'droplet',
    min: 50,
    max: 80,
    criticalLow: 30,
    criticalHigh: 95,
  },
  light: {
    label: 'Освещённость',
    unit: 'lux',
    icon: 'sun',
    min: 5000,
    max: 20000,
    criticalLow: 1000,
    criticalHigh: 25000,
  },
  soil_moisture: {
    label: 'Влажность почвы',
    unit: '%',
    icon: 'soil',
    min: 40,
    max: 70,
    criticalLow: 20,
    criticalHigh: 90,
  },
  co2: {
    label: 'CO₂',
    unit: 'ppm',
    icon: 'cloud',
    min: 400,
    max: 1200,
    criticalLow: 300,
    criticalHigh: 2000,
  },
  ph: {
    label: 'pH почвы',
    unit: 'pH',
    icon: 'flask',
    min: 5.5,
    max: 7.0,
    criticalLow: 4.5,
    criticalHigh: 8.0,
  },
  water_level: {
    label: 'Уровень воды',
    unit: '%',
    icon: 'water',
    min: 30,
    max: 90,
    criticalLow: 10,
    criticalHigh: 100,
  },
};

function getDefaultThresholds() {
  const thresholds = {};
  for (const [key, m] of Object.entries(METRICS)) {
    thresholds[key] = {
      min: m.min,
      max: m.max,
      criticalLow: m.criticalLow,
      criticalHigh: m.criticalHigh,
    };
  }
  return thresholds;
}

function getMetricList() {
  return Object.entries(METRICS).map(([id, m]) => ({ id, ...m }));
}

module.exports = { METRICS, getDefaultThresholds, getMetricList };
