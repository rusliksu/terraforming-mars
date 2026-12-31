import {SpaceBonus} from '@/common/boards/SpaceBonus';
import {SpaceType} from '@/common/boards/SpaceType';
import {CardName} from '@/common/cards/CardName';
import {CardResource} from '@/common/CardResource';
import {Resource} from '@/common/Resource';
import {LUNAR_STEEL_BONUS_TILES, TileType, tileTypeToString} from '@/common/TileType';
import {Board} from '@/server/boards/Board';
import {Space} from '@/server/boards/Space';
import {MoonExpansion} from '@/server/moon/MoonExpansion';
import {OutcomeAmount, ProjectEffects} from './ProjectEffects';
import {canBlock} from './projectAttacks';

const RESOURCES: Partial<Record<SpaceBonus, Resource | 'cards'>> = {
  [SpaceBonus.DRAW_CARD]: 'cards',
  [SpaceBonus.STEEL]: 'steel',
  [SpaceBonus.TITANIUM]: 'titanium',
  [SpaceBonus.PLANT]: 'plants',
  [SpaceBonus.MEGACREDITS]: 'megacredits',
  [SpaceBonus.ENERGY]: 'energy',
  [SpaceBonus.HEAT]: 'heat',
};

type Award = {source: string, resource: Resource | 'cards' | 'any', amount: number, optional?: boolean};

function marsSpace(effects: ProjectEffects, space: Space, type: TileType | undefined): Array<Award> {
  const {player} = effects;
  const neighbors = player.game.board.getAdjacentSpaces(space);
  const awards: Array<Award> = [];
  if (!space.tile) {
    for (const bonus of space.bonus) {
      const resource = RESOURCES[bonus];
      if (resource) {
        awards.push({source: 'Placement bonus', resource, amount: 1});
      }
      if (bonus === SpaceBonus.STANDARD_RESOURCE) {
        awards.push({source: 'Placement bonus', resource: 'any', amount: 1});
      }
      if (bonus === SpaceBonus.ANIMAL || bonus === SpaceBonus.MICROBE) {
        const token = bonus === SpaceBonus.ANIMAL ? CardResource.ANIMAL : CardResource.MICROBE;
        if (player.getResourceCards(token).length) {
          awards.push(...effects.tokenRewards(token, 1));
        }
      }
    }
    // A neutral cube collects the printed bonuses without placing a tile.
    if (type === undefined) {
      return awards;
    }
    const unique = new Set(awards.map((award) => award.resource));
    if (effects.owns(CardName.ECOLOGICAL_SURVEY) && space.bonus.includes(SpaceBonus.PLANT)) {
      awards.push({source: CardName.ECOLOGICAL_SURVEY, resource: 'plants', amount: 1});
    }
    if (effects.owns(CardName.GEOLOGICAL_SURVEY)) {
      for (const resource of unique) {
        if (resource === 'steel' || resource === 'titanium' || resource === 'heat') {
          awards.push({source: CardName.GEOLOGICAL_SURVEY, resource, amount: 1});
        }
      }
    }
    if (effects.owns(CardName.GEOLOGICAL_EXPEDITION)) {
      const source = CardName.GEOLOGICAL_EXPEDITION;
      if (!space.bonus.length) {
        awards.push({source, resource: 'steel', amount: 1});
      }
      const eligible = new Set(space.bonus.filter((bonus) => bonus !== SpaceBonus.DRAW_CARD));
      for (const bonus of eligible) {
        const resource = RESOURCES[bonus];
        if (resource) {
          awards.push({source, resource, amount: 1, optional: eligible.size > 1});
        }
      }
    }
    if (space.player === player) {
      for (const source of [CardName.ARCADIAN_COMMUNITIES, CardName.ARCADIAN_COMMUNITIES_REBALANCED]) {
        if (effects.owns(source)) {
          awards.push({source, resource: 'megacredits', amount: 3});
        }
      }
    }
  } else if (space.tile.tileType === TileType.SEDIMENT && type === TileType.CITY) {
    awards.push({source: CardName.SEDIMENTARY_ROCKS, resource: 'megacredits', amount: 3});
  }
  const oceans = neighbors.filter(Board.isOceanSpace).length;
  if (oceans) {
    awards.push({source: 'Ocean adjacency', resource: 'megacredits', amount: oceans * player.oceanBonus});
  }
  const samples = player.tableau.get(CardName.MARTIAN_SAMPLES);
  if (samples && 'data' in samples && Array.isArray(samples.data) && samples.data.includes(space.id)) {
    awards.push({source: samples.name, resource: 'any', amount: 1});
  }
  if (effects.owns(CardName.SYNERGISTIC_FORESTS) && neighbors.some((next) => Board.isGreenerySpace(next) && Board.spaceOwnedBy(next, player))) {
    awards.push({source: CardName.SYNERGISTIC_FORESTS, resource: 'plants', amount: 1});
  }
  if (effects.owns(CardName.PHILARES)) {
    const count = neighbors.filter((next) => next.tile && next.player && next.player !== player).length;
    if (count) {
      awards.push({source: CardName.PHILARES, resource: 'any', amount: count});
    }
  }
  for (const next of neighbors) {
    const source = next.tile?.card;
    switch (source) {
    case CardName.SUBURBS:
    case CardName.PARADISE_CITY:
      if (effects.inPlay(source)) {
        awards.push({source, resource: 'megacredits', amount: 1});
      }
      break;
    case CardName.HARBOR_BOREALIS:
    case CardName.INDUSTRIAL_METROPOLIS:
      if (effects.inPlay(source)) {
        awards.push({source, resource: 'steel', amount: 1});
      }
      break;
    case CardName.INVAK_CITY:
      if (effects.owns(source)) {
        awards.push({source, resource: 'megacredits', amount: 2});
      }
      break;
    }
  }
  return awards;
}

function moonSpace(effects: ProjectEffects, space: Space, type: TileType): Array<Award> {
  const {player} = effects;
  const neighbors = player.game.moonData?.moon.getAdjacentSpaces(space) ?? [];
  const awards: Array<Award> = [];
  for (const bonus of space.bonus) {
    const resource = RESOURCES[bonus];
    if (resource) {
      awards.push({source: 'Placement bonus', resource, amount: 1});
    }
  }
  if (space.spaceType !== SpaceType.COLONY) {
    for (const {tile} of neighbors) {
      if (tile && LUNAR_STEEL_BONUS_TILES.has(tile.tileType)) {
        awards.push({source: tileTypeToString[tile.tileType], resource: 'steel', amount: 1});
      }
    }
  }
  if (effects.owns(CardName.THE_GRAND_LUNA_CAPITAL_GROUP) && (type === TileType.MOON_HABITAT || type === TileType.LUNAR_MINE_URBANIZATION)) {
    const habitats = neighbors.filter((next) => MoonExpansion.spaceHasType(next, TileType.MOON_HABITAT));
    if (habitats.length) {
      awards.push({source: CardName.THE_GRAND_LUNA_CAPITAL_GROUP, resource: 'megacredits', amount: habitats.length * 2});
    }
  }
  if (effects.owns(CardName.THE_DARKSIDE_OF_THE_MOON_SYNDICATE)) {
    for (const target of player.opponents) {
      const claims = neighbors.filter((next) => next.tile).flatMap((next) => [next.player, next.coOwner]).filter((owner) => owner === target);
      const amount = Math.min(target.megaCredits, claims.length * 2);
      if (amount) {
        awards.push({source: CardName.THE_DARKSIDE_OF_THE_MOON_SYNDICATE, resource: 'megacredits', amount, optional: canBlock(target)});
      }
    }
  }
  return awards;
}

/** Keep only the common part of the legal placements. A larger bonus depends on the selected space. */
export function projectSpaceBonus(effects: ProjectEffects, spaces: ReadonlyArray<Space>, type: TileType | undefined, count = 1, moon = false) {
  if (!spaces.length || !count) {
    return;
  }
  const bySource = new Map<string, {resource: Award['resource'], source: string, amounts: Array<number>, optional: boolean}>();
  spaces.forEach((space, index) => {
    const awards = moon && type !== undefined ? moonSpace(effects, space, type) : marsSpace(effects, space, type);
    for (const {source, resource, amount, optional} of awards) {
      const key = source + '/' + resource;
      const entry = bySource.get(key) ?? {resource, source, amounts: Array<number>(spaces.length).fill(0), optional: false};
      entry.amounts[index] += amount;
      entry.optional ||= Boolean(optional);
      bySource.set(key, entry);
    }
  });
  if (moon && spaces.length > 1) {
    // Every remaining space can pay steel even if some pay it on the tile and others by adjacency.
    const steel = [...bySource.values()].filter((row) => row.resource === 'steel' && !row.optional);
    const fixed = steel.map((row) => Math.min(...row.amounts));
    const remaining = spaces.map((_, i) => steel.reduce((total, row, j) => total + row.amounts[i] - fixed[j], 0));
    if (remaining.every((amount) => amount > 0)) {
      steel.forEach((row, i) => row.amounts.fill(fixed[i]));
      bySource.set('Moon placement/steel', {source: 'Moon placement', resource: 'steel', amounts: remaining, optional: false});
    }
  }
  const extras: Array<OutcomeAmount> = [];
  for (const {resource, source, amounts, optional} of bySource.values()) {
    amounts.sort((a, b) => a - b);
    const min = optional ? 0 : amounts.slice(0, count).reduce((a, b) => a + b, 0);
    const max = amounts.slice(-count).reduce((a, b) => a + b, 0);
    if (resource === 'any') {
      if (max) {
        extras.push({source, resource, amount: max, upTo: min < max ? true : undefined});
      }
    } else {
      if (resource === 'cards') {
        effects.record({kind: 'hand', before: effects.player.cardsInHand.length, amount: min});
      } else {
        effects.add(resource, min, source);
      }
      if (max > min) {
        extras.push({source, resource, amount: max - min, upTo: true});
      }
    }
  }
  effects.possible(moon ? 'Moon placement' : 'Tile placement', extras);
}
