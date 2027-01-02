import {CITY_TILES, CITY_UPGRADE_TILES, GREENERY_TILES, GREENERY_UPGRADE_TILES, OCEAN_UPGRADE_TILES, TileType} from '../../common/TileType';
import {SpaceType} from '../../common/boards/SpaceType';
import {CanAffordOptions, IPlayer} from '../IPlayer';
import {Board} from './Board';
import {colonySpace} from './BoardBuilder';
import {SpaceName} from '../../common/boards/SpaceName';
import {Space} from './Space';
import {PlacementType} from './PlacementType';
import {AresHandler} from '../ares/AresHandler';
import {CardName} from '../../common/cards/CardName';
import {SpaceId} from '../../common/Types';
import {oneWayDifference} from '../../common/utils/utils';
import {Tile} from '../Tile';
import {SpaceBonus} from '../../common/boards/SpaceBonus';
import * as constants from '../../common/constants';
import {ConglomeratesExpansion} from '../conglomerates/ConglomeratesExpansion';
import {GlobalParameterMaximums, getGlobalParameterMaximums} from '../../common/boards/GlobalParameterMaximums';
import {BoardName} from '../../common/boards/BoardName';

// Coordinate labels for the standard nine-row maps.
const MARS_A9 = {
  '03': 'A1',
  '04': 'A2',
  '05': 'A3',
  '06': 'A4',
  '07': 'A5',
  '08': 'B1',
  '09': 'B2',
  '10': 'B3',
  '11': 'B4',
  '12': 'B5',
  '13': 'B6',
  '14': 'C1',
  '15': 'C2',
  '16': 'C3',
  '17': 'C4',
  '18': 'C5',
  '19': 'C6',
  '20': 'C7',
  '21': 'D1',
  '22': 'D2',
  '23': 'D3',
  '24': 'D4',
  '25': 'D5',
  '26': 'D6',
  '27': 'D7',
  '28': 'D8',
  '29': 'E1',
  '30': 'E2',
  '31': 'E3',
  '32': 'E4',
  '33': 'E5',
  '34': 'E6',
  '35': 'E7',
  '36': 'E8',
  '37': 'E9',
  '38': 'F1',
  '39': 'F2',
  '40': 'F3',
  '41': 'F4',
  '42': 'F5',
  '43': 'F6',
  '44': 'F7',
  '45': 'F8',
  '46': 'G1',
  '47': 'G2',
  '48': 'G3',
  '49': 'G4',
  '50': 'G5',
  '51': 'G6',
  '52': 'G7',
  '53': 'H1',
  '54': 'H2',
  '55': 'H3',
  '56': 'H4',
  '57': 'H5',
  '58': 'H6',
  '59': 'J1',
  '60': 'J2',
  '61': 'J3',
  '62': 'J4',
  '63': 'J5',
} as const;

export class MarsBoard extends Board {
  public readonly A9: Readonly<Partial<Record<SpaceId, string>>> = MARS_A9;
  public readonly max: Readonly<GlobalParameterMaximums>;
  private readonly edges: ReadonlyArray<Space>;

  public constructor(
    spaces: ReadonlyArray<Space>,
    noctisCitySpaceId?: SpaceId | undefined,
    // Custom boards pass their adjacency extent here; board-specific maps (Amazonis Planitia)
    // pass their global-parameter maximums. Both arrive as the third argument.
    extentOrMax?: {maxX: number, maxY: number} | Readonly<GlobalParameterMaximums>) {
    const isExtent = extentOrMax !== undefined && 'maxX' in extentOrMax;
    super(spaces, noctisCitySpaceId, isExtent ? extentOrMax : undefined);
    this.max = isExtent || extentOrMax === undefined ? getGlobalParameterMaximums(BoardName.THARSIS) : extentOrMax;
    this.edges = this.computeEdges();
  }

  public getCitiesOffMars(player?: IPlayer): Array<Space> {
    return this.getCities(player).filter((space) => space.spaceType === SpaceType.COLONY);
  }

  public addFlyingGardenSpace(city: Space, cityBoard: Board): Space {
    if (!Board.isCitySpace(city) || !cityBoard.spaces.includes(city) ||
      (cityBoard === this && city.spaceType !== SpaceType.COLONY)) {
      throw new Error('Flying Garden requires an off-world city');
    }
    const garden = colonySpace(SpaceName.FLYING_GARDEN);
    garden.gardenCityId = city.id;
    this.registerColony(garden);
    this.connectSpaces(garden, city, cityBoard);
    return garden;
  }

  // Venus is loaded after Mars. Rebuild the link only once both boards are available.
  public restoreFlyingGarden(venus?: Board): void {
    const garden = this.spaces.find((space) => space.id === SpaceName.FLYING_GARDEN);
    if (garden?.gardenCityId === undefined) {
      return;
    }
    const cityBoard = garden.gardenCityId.startsWith('c') ? this : venus;
    if (cityBoard === undefined) {
      throw new Error('Missing Venus board for Flying Garden');
    }
    this.connectSpaces(garden, cityBoard.getSpaceOrThrow(garden.gardenCityId), cityBoard);
  }

  public getCitiesOnMars(player?: IPlayer): Array<Space> {
    return this.getCities(player).filter((space) => space.spaceType !== SpaceType.COLONY);
  }

  public getCities(player?: IPlayer): Array<Space> {
    let cities = this.spaces.filter(Board.isCitySpace);
    if (player !== undefined) {
      cities = cities.filter(Board.ownedBy(player));
    }
    return cities;
  }

  public getGreeneries(player?: IPlayer): Array<Space> {
    let greeneries = this.spaces.filter((space) => Board.isGreenerySpace(space));
    if (player !== undefined) {
      greeneries = greeneries.filter(Board.ownedBy(player));
    }
    return greeneries;
  }

  /**
   * Returns the spaces of `type` whose placement costs `player` can afford.
   */
  public getAvailableSpacesForType(player: IPlayer, type: PlacementType, canAffordOptions?: CanAffordOptions | undefined): ReadonlyArray<Space> {
    // Some methods this relies on don't use canAffordOptions, so they do the extra test individually.
    // Don't apply this to all calls below, because for most it duplicates effort.
    const affordable = (spaces: ReadonlyArray<Space>) => {
      return spaces.filter((space) => {
        return this.canAfford(player, space, canAffordOptions);
      });
    };

    switch (type) {
    case 'land': return this.getAvailableSpacesOnLand(player, canAffordOptions);
    case 'ocean': return affordable(this.getAvailableSpacesForOcean(player));
    case 'greenery': return this.getAvailableSpacesForGreenery(player, canAffordOptions);
    case 'city': return this.getAvailableSpacesForCity(player, canAffordOptions);
    case 'away-from-cities': return this.getSpacesAwayFromCities(player, canAffordOptions);
    case 'isolated': return this.getAvailableIsolatedSpaces(player, canAffordOptions);
    case 'volcanic': return this.getAvailableVolcanicSpaces(player, canAffordOptions);
    case 'upgradeable-ocean': return affordable(this.getOceanSpaces({upgradedOceans: false}));
    case 'upgradeable-ocean-new-holland': {
      const oceanSpaces = affordable(this.getOceanSpaces({upgradedOceans: false}));
      const filtered = this.getAvailableSpacesForCity(player, undefined, oceanSpaces);
      return filtered;
    }
    default: throw new Error('unknown type ' + type);
    }
  }

  /*
   * Returns spaces on the board with ocean tiles.
   *
   * The default condition is to return those oceans used to count toward the global parameter, so
   * upgraded oceans are included, but Wetlands is not. That's why the boolean values have different defaults.
   */
  public getOceanSpaces(include?: {upgradedOceans?: boolean, wetlands?: boolean}): ReadonlyArray<Space> {
    const spaces = this.spaces.filter((space) => {
      if (!Board.isOceanSpace(space)) {
        return false;
      }
      if (space.tile?.tileType === undefined) {
        return false;
      }

      const tileType = space.tile.tileType;
      if (OCEAN_UPGRADE_TILES.has(tileType)) {
        return include?.upgradedOceans ?? true;
      }
      if (tileType === TileType.WETLANDS) {
        return include?.wetlands ?? false;
      }
      return true;
    });
    return spaces;
  }

  public getAvailableSpacesForCity(player: IPlayer, canAffordOptions?: CanAffordOptions, spaces?: ReadonlyArray<Space>): ReadonlyArray<Space> {
    const spacesOnLand = spaces ?? this.getAvailableSpacesOnLand(player, canAffordOptions);
    // Gordon CEO can ignore placement restrictions for Cities+Greenery
    if (player.tableau.has(CardName.GORDON)) {
      return spacesOnLand;
    }
    // Kingdom of Tauraro can place cities next to cities, but also must place them
    // next to tiles they own or have an excavation marker, if possible.
    if (player.tableau.has(CardName.KINGDOM_OF_TAURARO)) {
      const spacesNextToMySpaces = spacesOnLand.filter(
        (space) => this.getAdjacentSpaces(space).some(
          (adj) => (adj.tile !== undefined && ConglomeratesExpansion.isTeammateOrSelf(player, adj.player) || adj.excavator?.id === player.id)));

      return (spacesNextToMySpaces.length > 0) ? spacesNextToMySpaces : spacesOnLand;
    }
    // A city cannot be adjacent to another city
    const normal = spacesOnLand.filter(
      (space) => this.getAdjacentSpaces(space).some((adjacentSpace) => Board.isCitySpace(adjacentSpace)) === false,
    );
    // Rob Antilles: Sedimentary Rocks reserves a space for its owner with a Sediment tile, which
    // that player may later cover with a City tile "ignoring the normal placement rules" -- so it
    // shows up here even though it's already occupied and even if it's adjacent to another city.
    const sedimentSpaces = this.spaces.filter((space) =>
      space.tile?.tileType === TileType.SEDIMENT && space.player?.id === player.id && !normal.includes(space));
    return sedimentSpaces.length > 0 ? [...normal, ...sedimentSpaces] : normal;
  }

  /**
   * Returns true when the player can cover -1 energy production cost via
   * an available city space that carries an ENERGY_PRODUCTION bonus.
   */
  public static hasEnergyCoverage(player: IPlayer, spaces: ReadonlyArray<Space>): boolean {
    return player.production.energy >= 1 ||
      spaces.some((s) => s.bonus.includes(SpaceBonus.ENERGY_PRODUCTION));
  }

  /**
   * When a player has 0 energy production (relying on a placement bonus to cover
   * the -1 cost), constrain city placement to only energy-production spaces.
   * Otherwise returns the full set unchanged.
   */
  public static filterForEnergy(player: IPlayer, spaces: ReadonlyArray<Space>): ReadonlyArray<Space> {
    if (player.production.energy > 0) {
      return spaces;
    }
    return spaces.filter((s) => s.bonus.includes(SpaceBonus.ENERGY_PRODUCTION));
  }

  public getSpacesAwayFromCities(player: IPlayer, canAffordOptions?: CanAffordOptions): ReadonlyArray<Space> {
    const spacesOnLand = this.getAvailableSpacesOnLand(player, canAffordOptions);

    return spacesOnLand.filter(
      (space) => this.getAdjacentSpaces(space).some((adjacentSpace) => Board.isCitySpace(adjacentSpace)) === false,
    );
  }

  public filterSpacesAroundRedCity(spaces: ReadonlyArray<Space>): ReadonlyArray<Space> {
    const redCity = this.getSpaceByTileCard(CardName.RED_CITY);
    if (redCity === undefined) {
      return spaces;
    }
    const adjacentSpaces = this.getAdjacentSpaces(redCity);
    return oneWayDifference(spaces, adjacentSpaces);
  }

  public getAvailableSpacesForGreenery(player: IPlayer, canAffordOptions?: CanAffordOptions): ReadonlyArray<Space> {
    let availableLandSpaces = this.getAvailableSpacesOnLand(player, canAffordOptions);
    // Gordon CEO can ignore placement restrictions for Cities+Greenery
    if (player.tableau.has(CardName.GORDON)) {
      return availableLandSpaces;
    }
    // Spaces next to Red City are always unavailable for Greeneries.
    availableLandSpaces = this.filterSpacesAroundRedCity(availableLandSpaces);

    // player can place a greenery in an available land space that is next
    // to a tile the player already owns.
    const spacesForGreenery = availableLandSpaces.filter((space) => {
      return this.getAdjacentSpaces(space).some((adj) => {
        return MarsBoard.hasRealTile(adj) && ConglomeratesExpansion.isTeammateOrSelf(player, adj.player);
      });
    });

    // Spaces next to tiles you own
    if (spacesForGreenery.length > 0) {
      return spacesForGreenery;
    }
    // Place anywhere if no space owned
    return availableLandSpaces;
  }

  public getAvailableSpacesForOcean(player: IPlayer): ReadonlyArray<Space> {
    return this.getSpaces(SpaceType.OCEAN)
      .filter((space) => space.tile === undefined && (space.player === undefined || space.player === player));
  }

  /**
   * Returns the M€ `player` will gain from placing an ocean tile on `space`: adjacent oceans
   * and underground resources.
   *
   * Does not include Ares adjacency bonuses.
   */
  public megacreditsFromOceanPlacement(player: IPlayer, space: Space): number {
    let megacredits = this.getAdjacentSpaces(space).filter(Board.isOceanSpace).length * player.oceanBonus;
    if (space.undergroundResources === 'place6mc') {
      megacredits += 6;
    }
    return megacredits;
  }

  /** Best ocean-adjacency income available from a bonus ocean placement. */
  public maxOceanPlacementMegacredits(player: IPlayer): number {
    return this.getAvailableSpacesForOcean(player).reduce(
      (max, oceanSpace) => Math.max(max, this.megacreditsFromOceanPlacement(player, oceanSpace)),
      0);
  }

  protected override placementMegacredits(player: IPlayer, space: Space): number {
    let megacredits = this.megacreditsFromOceanPlacement(player, space);
    // A tile already on the space has collected or hidden its printed bonuses.
    if (space.tile === undefined) {
      megacredits += space.bonus.filter((bonus) => bonus === SpaceBonus.MEGACREDITS).length;
      if (space.bonus.includes(SpaceBonus.OCEAN) && player.game.canAddOcean()) {
        megacredits += this.maxOceanPlacementMegacredits(player);
      }
    }
    return megacredits;
  }

  /**
   * Returns true when the player can afford the M€ (and Reds TR tax) that each of the
   * space's placement bonuses will charge.
   *
   * Used by cards that hand the player a non-tile-placement choice of space and then call
   * `grantSpaceBonuses` (Mars Nomads, Gagarin Mobile Base, Survey Mission). Without this
   * filter, picking e.g. the Hellas ocean space without 6 M€ leaves the player stuck on
   * the ocean-bonus prompt because `SelectPaymentDeferred` throws. See #7218.
   *
   * Tile placement itself goes through `Board.canAfford`/`spaceCosts` and is unaffected.
   */
  public static canAffordPlacementBonuses(player: IPlayer, space: Space): boolean {
    const game = player.game;
    const customCosts = game.gameOptions.customBoard?.placementBonusCosts;
    let cost = 0;
    const tr: {oceans?: number, temperature?: number} = {};
    if (space.bonus.includes(SpaceBonus.OCEAN)) {
      cost += customCosts?.ocean ?? constants.HELLAS_BONUS_OCEAN_COST;
      tr.oceans = (tr.oceans ?? 0) + 1;
    }
    if (space.bonus.includes(SpaceBonus.TEMPERATURE)) {
      cost += customCosts?.temperature ?? constants.VASTITAS_BOREALIS_NOVA_BONUS_TEMPERATURE_COST;
      tr.temperature = (tr.temperature ?? 0) + 1;
    }
    if (space.bonus.includes(SpaceBonus.COLONY)) {
      cost += customCosts?.colony ?? constants.TERRA_CIMMERIA_COLONY_COST;
    }
    return cost === 0 || player.canAfford({cost, tr});
  }

  private computeEdges(): ReadonlyArray<Space> {
    // A Mars space is on the edge when it has fewer than the full six neighbours.
    // On the standard diamond this is exactly {y===0, y===8, x===8, y+x===4, y-x===4};
    // computing it from adjacency instead lets non-standard (custom) outlines work too.
    return this.spaces.filter((space) =>
      space.spaceType !== SpaceType.COLONY && this.getAdjacentSpaces(space).length < 6);
  }

  public getEdges(): ReadonlyArray<Space> {
    return this.edges;
  }

  public getAvailableIsolatedSpaces(player: IPlayer, canAffordOptions?: CanAffordOptions): ReadonlyArray<Space> {
    return this.getAvailableSpacesOnLand(player, canAffordOptions)
      .filter((space: Space) => this.getAdjacentSpaces(space).every((adjacent) => adjacent.tile === undefined));
  }

  public getAvailableVolcanicSpaces(player: IPlayer, canAffordOptions?: CanAffordOptions): ReadonlyArray<Space> {
    const spaces = this.getAvailableSpacesOnLand(player, canAffordOptions);
    if (this.volcanicSpaceIds.length > 0) {
      return spaces.filter((space) => space.volcanic === true);
    }
    return spaces;
  }

  /**
   * Almost the same as getAvailableSpacesOnLand, but doesn't apply to any player.
   */
  public getNonReservedLandSpaces(): ReadonlyArray<Space> {
    return this.spaces.filter((space) => {
      if (this.isReservedSpace(space)) {
        return false;
      }
      return (space.spaceType === SpaceType.LAND || space.spaceType === SpaceType.COVE || space.spaceType === SpaceType.DEFLECTION_ZONE) &&
        (space.tile === undefined || AresHandler.hasHazardTile(space)) &&
        space.cube === undefined &&
        space.player === undefined;
    });
  }

  // Returns true if |newTile| can cover go on |space|, particularly if |space| already has a tile.
  public static canCover(space: Space, newTile: Tile): boolean {
    // A neutral player cube reserves its space for the rest of the game.
    if (space.cube !== undefined) {
      return false;
    }

    if (space.tile === undefined) {
      return true;
    }

    // Wetlands cannot be covered by another tile.
    if (space.tile.tileType === TileType.WETLANDS) {
      return false;
    }

    // A hazard protected by the Desperate Measures action can't be covered.
    if (AresHandler.hasHazardTile(space) && space.tile.protectedHazard !== true) {
      return true;
    }
    if (space.tile.tileType === TileType.OCEAN && OCEAN_UPGRADE_TILES.has(newTile.tileType)) {
      return true;
    }
    // Rob Antilles: Suburbs is placed on top of the player's own greenery, and Industrial
    // Metropolis/Paradise City are placed on top of the player's own city, mirroring the
    // ocean-upgrade pattern above for the other two base tile types.
    if (GREENERY_TILES.has(space.tile.tileType) && GREENERY_UPGRADE_TILES.has(newTile.tileType)) {
      return true;
    }
    if (CITY_TILES.has(space.tile.tileType) && CITY_UPGRADE_TILES.has(newTile.tileType)) {
      return true;
    }
    // Rob Antilles: Sedimentary Rocks' Sediment special tile can later be covered by a normal
    // City tile (from any source: another card, or the City standard project), ignoring the
    // usual "space must be empty" rule. See MarsBoard.getAvailableSpacesForCity for the other
    // half of this (surfacing the space as a legal city target and exempting it from the
    // "no city adjacent to city" rule), and Game.addTile for the M€ reward on the cover.
    if (space.tile.tileType === TileType.SEDIMENT && newTile.tileType === TileType.CITY) {
      return true;
    }
    return false;
  }
}
