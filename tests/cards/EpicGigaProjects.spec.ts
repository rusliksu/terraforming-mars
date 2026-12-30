import {expect} from 'chai';
import {CardName} from '../../src/common/cards/CardName';
import {CardType} from '../../src/common/cards/CardType';
import {Tag} from '../../src/common/cards/Tag';
import {Units} from '../../src/common/Units';
import {newProjectCard} from '../../src/server/createCard';

// Reviewed project faces. Keep these expectations independent of the generated client catalog.
const projects = [
  ['A05', CardName.CAPITAL_ARES, 26, CardType.AUTOMATED, [Tag.MARS, Tag.CITY, Tag.BUILDING], 'variable'],
  ['A07', CardName.ECOLOGICAL_SURVEY, 9, CardType.ACTIVE, [Tag.MARS, Tag.SCIENCE], 0],
  ['A09', CardName.GEOLOGICAL_SURVEY, 8, CardType.ACTIVE, [Tag.MARS, Tag.SCIENCE], 0],
  ['A12', CardName.MARKETING_EXPERTS, 5, CardType.ACTIVE, [Tag.EARTH], 0],
  ['A18', CardName.NATURAL_PRESERVE_ARES, 9, CardType.AUTOMATED, [Tag.MARS, Tag.SCIENCE, Tag.BUILDING], 1],
  ['A19', CardName.NUCLEAR_ZONE_ARES, 11, CardType.AUTOMATED, [Tag.RADIATION, Tag.RADIATION, Tag.EARTH], -2],
  ['M01', CardName.MARE_NECTARIS_MINE, 17, CardType.AUTOMATED, [Tag.MOON, Tag.BUILDING], 0],
  ['M02', CardName.MARE_NUBIUM_MINE, 20, CardType.AUTOMATED, [Tag.MOON, Tag.BUILDING], 0],
  ['M03', CardName.MARE_IMBRIUM_MINE, 22, CardType.AUTOMATED, [Tag.MOON, Tag.BUILDING], 0],
  ['M04', CardName.MARE_SERENITATIS_MINE, 28, CardType.AUTOMATED, [Tag.MOON, Tag.BUILDING], 0],
  ['M05', CardName.HABITAT_14, 8, CardType.AUTOMATED, [Tag.CITY, Tag.MOON], 0],
  ['M06', CardName.GEODESIC_TENTS, 12, CardType.AUTOMATED, [Tag.PLANT, Tag.CITY, Tag.MOON], 0],
  ['M07', CardName.SPHERE_HABITATS, 17, CardType.AUTOMATED, [Tag.CITY, Tag.MOON], 0],
  ['M08', CardName.THE_WOMB, 22, CardType.AUTOMATED, [Tag.CITY, Tag.MOON], 0],
  ['M09', CardName.TYCHO_ROAD_NETWORK, 17, CardType.AUTOMATED, [Tag.MOON], 0],
  ['M10', CardName.ARISTARCHUS_ROAD_NETWORK, 19, CardType.AUTOMATED, [Tag.MOON], 0],
  ['M11', CardName.SINUS_IRIDUM_ROAD_NETWORK, 17, CardType.AUTOMATED, [Tag.MOON], 0],
  ['M12', CardName.MOMENTUM_VIRIUM_HABITAT, 26, CardType.AUTOMATED, [Tag.CITY, Tag.SPACE], 0],
  ['M13', CardName.LUNA_TRADE_STATION, 16, CardType.ACTIVE, [Tag.MOON, Tag.MOON, Tag.SPACE], 0],
  ['M14', CardName.LUNA_MINING_HUB, 28, CardType.AUTOMATED, [Tag.MOON, Tag.BUILDING], 'variable'],
  ['M15', CardName.LUNA_TRAIN_STATION, 28, CardType.AUTOMATED, [Tag.MOON, Tag.BUILDING], 'variable'],
  ['M16', CardName.COLONIST_SHUTTLES, 15, CardType.AUTOMATED, [Tag.SPACE], 0],
  ['M17', CardName.LUNAR_DUST_PROCESSING_PLANT, 9, CardType.ACTIVE, [Tag.BUILDING], 0],
  ['M20', CardName.LUNA_PROJECT_OFFICE, 10, CardType.AUTOMATED, [Tag.SCIENCE], 1],
  ['M21', CardName.LUNA_RESORT, 17, CardType.AUTOMATED, [Tag.SPACE, Tag.MOON], 0],
  ['M22', CardName.LUNAR_OBSERVATION_POST, 10, CardType.ACTIVE, [Tag.SCIENCE, Tag.SPACE], 'variable'],
  ['M23', CardName.MINING_ROBOTS_MANUF_CENTER, 13, CardType.AUTOMATED, [Tag.SCIENCE, Tag.BUILDING], 0],
  ['M24', CardName.PRIDE_OF_THE_EARTH_ARKSHIP, 27, CardType.ACTIVE, [Tag.SCIENCE, Tag.EARTH, Tag.SPACE], 'variable'],
  ['M25', CardName.IRON_EXTRACTION_CENTER, 13, CardType.AUTOMATED, [Tag.BUILDING], 0],
  ['M26', CardName.TITANIUM_EXTRACTION_CENTER, 20, CardType.AUTOMATED, [Tag.BUILDING], 0],
  ['M30', CardName.LUNA_STAGING_STATION, 15, CardType.AUTOMATED, [Tag.MOON, Tag.SPACE], 0],
  ['M33', CardName.DARKSIDE_METEOR_BOMBARDMENT, 22, CardType.EVENT, [Tag.SPACE], 0],
  ['M35', CardName.LUNAR_TRADE_FLEET, 18, CardType.AUTOMATED, [Tag.MOON, Tag.SPACE], 0],
  ['M36', CardName.SUBTERRANEAN_HABITATS, 17, CardType.ACTIVE, [Tag.MOON], 0],
  ['M37', CardName.IMPROVED_MOON_CONCRETE, 16, CardType.ACTIVE, [Tag.SCIENCE, Tag.MOON], 0],
  ['M38', CardName.MOONCRATE_BLOCK_FACTORY, 8, CardType.ACTIVE, [Tag.MOON, Tag.BUILDING], 0],
  ['M39', CardName.HEAVY_DUTY_ROVERS, 12, CardType.AUTOMATED, [], 0],
  ['M41', CardName.HELIOSTAT_MIRROR_ARRAY, 17, CardType.AUTOMATED, [Tag.BUILDING, Tag.POWER], 1],
  ['M42', CardName.LUNAR_SECURITY_STATIONS, 9, CardType.ACTIVE, [Tag.MOON, Tag.BUILDING], 0],
  ['M43', CardName.HYPERSENSITIVE_SILICON_CHIP_FACTORY, 21, CardType.AUTOMATED, [Tag.SCIENCE, Tag.BUILDING], 1],
  ['M45', CardName.DARKSIDE_INCUBATION_PLANT, 14, CardType.ACTIVE, [Tag.MICROBE, Tag.MOON], 'variable'],
  ['M46', CardName.WATER_TREATMENT_COMPLEX, 15, CardType.AUTOMATED, [Tag.MOON, Tag.BUILDING], 0],
  ['M48', CardName.HE3_FUSION_PLANT, 23, CardType.AUTOMATED, [Tag.POWER, Tag.POWER, Tag.MOON], 2],
  ['M49', CardName.HE3_REFINERY, 8, CardType.ACTIVE, [Tag.MOON, Tag.BUILDING], 0],
  ['M51', CardName.REVOLTING_COLONISTS, 3, CardType.EVENT, [Tag.MOON], 0],
  ['M52', CardName.COSMIC_RADIATION, 3, CardType.EVENT, [Tag.RADIATION, Tag.MOON], 0],
  ['M53', CardName.OFF_WORLD_CITY_LIVING, 27, CardType.AUTOMATED, [Tag.CITY, Tag.SPACE], 'variable'],
  ['M58', CardName.LUNA_CONFERENCE, 5, CardType.EVENT, [Tag.SCIENCE, Tag.MOON], 0],
  ['M64', CardName.HOSTILE_TAKEOVER, 26, CardType.EVENT, [Tag.MOON], 0],
  ['M69', CardName.LUNA_ARCHIVES, 13, CardType.ACTIVE, [Tag.SCIENCE, Tag.MOON], 0],
  ['M70', CardName.LUNA_SENATE, 32, CardType.AUTOMATED, [Tag.MOON, Tag.MOON], 'variable'],
  ['M71', CardName.LUNA_POLITICAL_INSTITUTE, 6, CardType.ACTIVE, [Tag.MOON, Tag.EARTH], 0],
  ['M74', CardName.LUNAR_INDUSTRY_COMPLEX, 34, CardType.AUTOMATED, [Tag.POWER, Tag.BUILDING], 0],
  ['M84', CardName.LUNA_ECUMENOPOLIS, 41, CardType.AUTOMATED, [Tag.CITY, Tag.CITY, Tag.MOON], 0],
  ['M85', CardName.ORBITAL_POWER_GRID, 15, CardType.AUTOMATED, [Tag.POWER, Tag.SPACE], 1],
  ['M90', CardName.MOON_TETHER, 18, CardType.ACTIVE, [Tag.MOON, Tag.SPACE], 2],
  ['CB02', CardName.ARCHITECTURAL_CONTRACTS, 22, CardType.ACTIVE, [Tag.BUILDING], 2],
  ['CB06', CardName.ASTEROID_FRAGMENTATION, 3, CardType.EVENT, [Tag.SPACE], 0],
  ['CB08', CardName.WEATHER_CONTROL_CB, 6, CardType.EVENT, [Tag.SPACE], 0],
  ['CB25', CardName.MICROBE_COLTURES, 4, CardType.ACTIVE, [Tag.MICROBE], 'variable'],
  ['B41', CardName.MASS_URBANIZATION, 69, CardType.AUTOMATED, [Tag.MARS, Tag.CITY, Tag.BUILDING], 3],
  ['CB46', CardName.MARTIAN_SAMPLES, 6, CardType.ACTIVE, [Tag.MARS], 0],
  ['CB52', CardName.SMUGGLING_OPERATIONS, 12, CardType.EVENT, [Tag.SPACE], 0],
  ['I08', CardName.FLOATING_BASE_ON_SATURN, 20, CardType.AUTOMATED, [Tag.JOVIAN], 4],
  ['IM125', CardName.PUBLIC_RELATIONS, 14, CardType.ACTIVE, [Tag.EARTH], 0],
  ['IM127', CardName.APPLIED_RESEARCH, 9, CardType.ACTIVE, [Tag.SCIENCE], 0],
  ['IM128', CardName.SPACE_PIRATES, 8, CardType.EVENT, [Tag.SPACE], 0],
  ['IM129', CardName.MARTIAN_INFRASTRUCTURES, 6, CardType.ACTIVE, [Tag.MARS, Tag.BUILDING], 0],
  ['IM133', CardName.HIDDEN_CITY, 14, CardType.ACTIVE, [Tag.MARS, Tag.CITY, Tag.BUILDING], 1],
  ['130', CardName.TERRAFORMING_OFFICE, 5, CardType.ACTIVE, [Tag.BUILDING], 0],
  ['H15', CardName.UTOPIA_PLANITIA_SPACEPORT, 24, CardType.ACTIVE, [Tag.MARS, Tag.SPACE], 2],
  ['H19', CardName.CLOUD_CITY_RA, 24, CardType.ACTIVE, [Tag.VENUS, Tag.CITY, Tag.SPACE], 'variable'],
  ['H60', CardName.SPACE_ROBOTS, 10, CardType.AUTOMATED, [Tag.SCIENCE], 0],
  ['V50', CardName.OVDA_REGIO_MASS_DRIVER, 15, CardType.AUTOMATED, [Tag.VENUS, Tag.BUILDING], 1],
  ['V51', CardName.ATMO_SEQUESTER, 13, CardType.ACTIVE, [Tag.VENUS], 0],
  ['V52', CardName.SOLAR_WIND_TRAP, 13, CardType.ACTIVE, [Tag.SPACE], 0],
  ['V56', CardName.IN_SITU_RESOURCE_UTILIZATION, 9, CardType.ACTIVE, [Tag.SPACE], 0],
  ['V57', CardName.IMPROVED_FLOATING_SYSTEMS, 7, CardType.ACTIVE, [Tag.VENUS], 0],
  ['V58', CardName.MODULAR_QUARTERS, 18, CardType.ACTIVE, [Tag.VENUS], 0],
  ['V59', CardName.NEGATIVE_MASS_FLUIDS, 11, CardType.ACTIVE, [Tag.SCIENCE, Tag.VENUS], 1],
  ['V60', CardName.TRANSMISSION_TOWERS, 12, CardType.ACTIVE, [Tag.VENUS, Tag.BUILDING], 1],
  ['V61', CardName.HEAT_TRAPPERS_NETWORK, 3, CardType.ACTIVE, [Tag.VENUS], 0],
  ['V70', CardName.INTERPLANETARY_ROUTES, 10, CardType.AUTOMATED, [Tag.JOVIAN], 1],
  ['SOL11', CardName.SIDERALIS, 29, CardType.AUTOMATED, [Tag.JOVIAN, Tag.CITY, Tag.SPACE], 'variable'],
  ['SOL12', CardName.STELLATRON, 43, CardType.ACTIVE, [Tag.VENUS, Tag.SPACE, Tag.GALACTIC], 'variable'],
  ['SOL16', CardName.POWER_LINES_HUB, 22, CardType.AUTOMATED, [Tag.POWER, Tag.BUILDING], 1],
  ['SOL20', CardName.STELLAR_ENGINE, 97, CardType.ACTIVE, [Tag.SPACE, Tag.GALACTIC, Tag.GALACTIC], 'variable'],
  ['SL31', CardName.MARTIAN_CENSUS, 9, CardType.EVENT, [], 0],
  ['SL33', CardName.TERRAIN_LEASE, 15, CardType.ACTIVE, [Tag.BUILDING], 1],
  ['SL35', CardName.WANDERING_STATION_HERMES, 18, CardType.AUTOMATED, [Tag.JOVIAN, Tag.SPACE], 1],
  ['SL36', CardName.FIRST_MAN_MONUMENT, 6, CardType.AUTOMATED, [Tag.MARS, Tag.BUILDING], 1],
  ['SL39', CardName.MARS_ACADEMY_OF_POLITICAL_SCIENCES, 13, CardType.ACTIVE, [Tag.MARS, Tag.BUILDING], 0],
  ['SL03', CardName.ORBITAL_HYDROGEOLOGIC_CANNON, 53, CardType.ACTIVE, [Tag.RADIATION, Tag.SPACE, Tag.GALACTIC], 'variable'],
  ['SL06', CardName.PLANETARY_CORE_INDUCTOR, 41, CardType.ACTIVE, [Tag.MARS, Tag.SPACE, Tag.GALACTIC], 'variable'],
  ['SL07', CardName.SYNTHETIC_GARGANTUA_TREES, 68, CardType.ACTIVE, [Tag.PLANT, Tag.SPACE, Tag.GALACTIC], 'variable'],
  ['SL09', CardName.SPACE_TELESCOPE, 9, CardType.ACTIVE, [Tag.SPACE, Tag.SCIENCE], 'variable'],
  ['SOL22', CardName.CYBORGS, 14, CardType.AUTOMATED, [Tag.WILD], 1],
  ['SOL23', CardName.STRONG_ARTIFICIAL_INTELLIGENCE, 11, CardType.AUTOMATED, [Tag.WILD, Tag.WILD], 0],
  ['SOL24', CardName.COLD_FUSION_TECHNOLOGY, 21, CardType.AUTOMATED, [Tag.SCIENCE, Tag.RADIATION, Tag.POWER], 0],
  ['SOL26', CardName.MARTIAN_AGRICULTURE, 42, CardType.AUTOMATED, [Tag.SCIENCE, Tag.PLANT, Tag.BUILDING], 1],
  ['SOL28', CardName.WISH_MACHINE, 19, CardType.ACTIVE, [Tag.SCIENCE], 1],
  ['SOL29', CardName.MANAGEMENT_CRISIS, 1, CardType.EVENT, [], -1],
] as const;

describe('EPIC and GIGA projects', () => {
  it('covers 102 distinct project identities', () => {
    expect(projects).to.have.length(102);
    expect(new Set(projects.map((row) => row[1])).size).eq(projects.length);
  });

  for (const [id, name, cost, type, tags, points] of projects) {
    it(id + ' ' + name, () => {
      const card = newProjectCard(name)!;
      expect(card.metadata.cardNumber).eq(id);
      expect(card.type).eq(type);
      expect(card.cost).eq(cost);
      expect(card.tags).deep.eq(tags);
      const reserve = name === CardName.ASTEROID_FRAGMENTATION ? Units.of({heat: 6, steel: 3, titanium: 3}) : Units.EMPTY;
      expect(card.reserveUnits ?? Units.EMPTY).deep.eq(reserve);
      const vp = card.metadata.victoryPoints ?? 0;
      expect(typeof vp === 'object' ? 'variable' : vp).eq(points);
    });
  }
});
