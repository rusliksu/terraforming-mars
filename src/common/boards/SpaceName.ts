export const SpaceName = {
  GANYMEDE_COLONY: 'c01',
  NOCTIS_CITY: '31',
  PHOBOS_SPACE_HAVEN: 'c02',
  LUNA_METROPOLIS: 'c70',
  DAWN_CITY: 'c71',
  STRATOPOLIS: 'c72',
  MAXWELL_BASE: 'c73',
  HELLAS_OCEAN_TILE: '61',

  STANFORD_TORUS: 'c69',

  // Vastitas Borealis
  VASTITAS_BOREALIS_NORTH_POLE: '33',

  // Pathfinders
  CERES_SPACEPORT: 'c75',
  DYSON_SCREENS: 'c76',
  LUNAR_EMBASSY: 'c77',
  VENERA_BASE: 'c78',

  // Rob Antilles. Off-Mars spaces carry the `c` prefix like the other colony spaces, because
  // loaded games get their colony space ids prefixed (see migrateColonySpaceIds).
  CLOUD_CITY_RA: 'c79',
  TROPOSPHERIC_CITY: 'c80',

  // Ides of Mars. An extra space is created only when the garden is placed.
  FLYING_GARDEN: 'c81',
} as const;
