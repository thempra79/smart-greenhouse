const ZONES = [
  {
    id: 'zone-a',
    name: 'Томаты',
    crop: 'tomatoes',
    area: 24,
    description: 'Основная зона выращивания томатов черри',
    plantingDate: '2026-03-15',
    harvestExpected: '2026-07-20',
  },
  {
    id: 'zone-b',
    name: 'Огурцы',
    crop: 'cucumbers',
    area: 18,
    description: 'Гидропонная зона огурцов',
    plantingDate: '2026-04-01',
    harvestExpected: '2026-06-30',
  },
  {
    id: 'zone-c',
    name: 'Зелень',
    crop: 'greens',
    area: 12,
    description: 'Салаты, руккола, базилик',
    plantingDate: '2026-05-01',
    harvestExpected: '2026-07-15',
  },
  {
    id: 'zone-d',
    name: 'Перцы',
    crop: 'peppers',
    area: 16,
    description: 'Теплолюбивые перцы и паприка',
    plantingDate: '2026-03-20',
    harvestExpected: '2026-08-01',
  },
  {
    id: 'zone-e',
    name: 'Клубника',
    crop: 'strawberry',
    area: 10,
    description: 'Вертикальные грядки клубники',
    plantingDate: '2026-02-10',
    harvestExpected: '2026-07-30',
  },
  {
    id: 'zone-f',
    name: 'Микрозелень',
    crop: 'microgreens',
    area: 8,
    description: 'Микрозелень для ресторанов',
    plantingDate: '2026-06-01',
    harvestExpected: '2026-07-10',
  },
];

function getZoneById(id) {
  return ZONES.find((z) => z.id === id) || null;
}

function getAllZones() {
  return ZONES;
}

module.exports = { ZONES, getZoneById, getAllZones };
