import {CardName} from '@/common/cards/CardName';
import {Tag} from '@/common/cards/Tag';
import {ProjectOutcome} from '@/common/models/CardModel';
import {ALL_RESOURCES, Resource} from '@/common/Resource';
import {Board} from '@/server/boards/Board';
import type {Pothole} from '@/server/cards/sillyfication/Pothole';
import {StealResources} from '@/server/deferredActions/StealResources';
import {IPlayer} from '@/server/IPlayer';
import {ProjectEffects} from './ProjectEffects';

export function canBlock(target: IPlayer): boolean {
  return target.game.gameOptions.expansions.underworld && (target.underworldData.corruption > 0 ||
    target.resourcesOnCard(CardName.PRIVATE_MILITARY_CONTRACTOR) > 0);
}

/** Target choice and attack protection can change the transfer. No opponent identities are needed here. */
function transfer(effects: ProjectEffects, resource: Resource, amounts: Array<number>) {
  const max = Math.max(0, ...amounts);
  if (!max) {
    return;
  }
  if (amounts.every((amount) => amount === max)) {
    effects.add(resource, max);
  } else {
    effects.possible(effects.card.name, [{resource, amount: max, upTo: true}]);
  }
}

function mandatorySteal(effects: ProjectEffects, resource: Resource, count: number) {
  const {player} = effects;
  if (player.game.gameMode === 'solo') {
    return effects.add(resource, count);
  }
  const candidates = StealResources.getCandidates(player, resource, count, true);
  const amounts = candidates.map((target) =>
    resource === 'plants' && target.tableau.has(CardName.BOTANICAL_EXPERIENCE) ? Math.ceil(count / 2) : count);
  if (candidates.some(canBlock)) {
    amounts.push(0);
  }
  transfer(effects, resource, amounts);
}

export function projectAttacks(effects: ProjectEffects) {
  const {player, card} = effects;
  const {game, opponents} = player;
  const solo = game.gameMode === 'solo';
  switch (card.name) {
  case CardName.POTHOLE: {
    const targets = (card as Pothole).eligibleTargets(player);
    if (targets.includes(player)) {
      if (targets.length === 1) {
        effects.production('megacredits', -1);
      } else {
        effects.choose(card.name, [{amounts: []}, {amounts: [{resource: 'megacredits', amount: -1, production: true}]}]);
      }
    }
    break;
  }
  case CardName.RECKLESS_DETONATION:
    if (!solo && !player.alloysAreProtected()) {
      const options: Array<ProjectOutcome> = [{amounts: []}];
      if (player.steel) {
        options.push({amounts: [{resource: 'steel', amount: -Math.min(3, player.steel)}]});
      }
      if (player.titanium) {
        options.push({amounts: [{resource: 'titanium', amount: -Math.min(2, player.titanium)}]});
      }
      effects.choose(card.name, options);
    }
    break;
  case CardName.AIR_RAID:
    mandatorySteal(effects, 'megacredits', 5);
    break;
  case CardName.SPECIAL_PERMIT:
    mandatorySteal(effects, 'plants', 4);
    break;
  case CardName.LAW_SUIT:
    transfer(effects, 'megacredits', player.removingPlayers.map((id) => Math.min(game.getPlayerById(id).megaCredits, 3)));
    break;
  case CardName.SUBNAUTIC_PIRATES: {
    const targets = new Set<IPlayer>();
    for (const ocean of game.board.getOceanSpaces({upgradedOceans: true, wetlands: true})) {
      for (const adjacent of game.board.getAdjacentSpaces(ocean)) {
        if (adjacent.player && adjacent.player !== player && Board.hasRealTile(adjacent)) {
          targets.add(adjacent.player);
        }
      }
    }
    const players = Array.from(targets);
    const amounts = players.map((target) => Math.min(target.megaCredits, 7));
    if (players.some(canBlock)) {
      amounts.push(0);
    }
    transfer(effects, 'megacredits', amounts);
    break;
  }
  case CardName.CROP_THEFT: {
    const targets = opponents.filter((opponent) => opponent.plants && !opponent.plantsAreProtected());
    const limit = player.tags.count(Tag.PLANT) + 1;
    const amounts = targets.map((target) => Math.min(target.plants, limit));
    if (targets.some(canBlock)) {
      amounts.push(0);
    }
    transfer(effects, 'plants', amounts);
    break;
  }
  case CardName.HIRED_RAIDERS:
  case CardName.HIRED_RAIDERS_UNDERWORLD: {
    const options: Array<ProjectOutcome> = [];
    const underworld = card.name === CardName.HIRED_RAIDERS_UNDERWORLD;
    const limit = underworld ? 4 + player.underworldData.corruption : 3;
    const credits = solo ? limit : Math.min(limit, Math.max(0, ...opponents.map((target) => target.megaCredits)));
    if (credits) {
      options.push({amounts: [{resource: 'megacredits', amount: credits}]});
    }
    if (!underworld) {
      const steel = solo ? 2 : Math.min(2, Math.max(0, ...opponents.filter((target) => !target.alloysAreProtected()).map((target) => target.steel)));
      if (steel) {
        options.push({amounts: [{resource: 'steel', amount: steel}]});
      }
    }
    if (!solo && options.length) {
      for (const option of options) {
        option.amounts[0].upTo = true;
      }
      options.push({label: 'Do not steal', amounts: []});
    }
    effects.choose(card.name, options);
    break;
  }
  case CardName.CORPORATE_BLACKMAIL: {
    const targets = opponents.filter((target) => target.underworldData.corruption >= 3);
    const corruption: ProjectOutcome = {amounts: [{resource: 'corruption', amount: 2}]};
    if (targets.some((target) => target.megaCredits >= 10)) {
      effects.choose(card.name, [{amounts: [{resource: 'megacredits', amount: 10}]}, corruption]);
    } else if (targets.length) {
      effects.record({kind: 'corruption', before: player.underworldData.corruption, amount: 2});
    }
    break;
  }
  case CardName.MONOPOLY: {
    const options: Array<ProjectOutcome> = [];
    for (const resource of ALL_RESOURCES) {
      const targets = opponents.filter((other) => !other.isProtected(resource) && other.stock[resource] > 0);
      const amount = solo ? 2 : targets.reduce((sum, target) => sum + Math.min(2, target.stock[resource]), 0);
      if (amount) {
        options.push({amounts: [{resource, amount, upTo: targets.some(canBlock) ? true : undefined}]});
      }
    }
    if (options.length === 1 && options[0].amounts[0].upTo) {
      effects.possible(card.name, [...options[0].amounts]);
    } else {
      effects.choose(card.name, options);
    }
    break;
  }
  case CardName.SWAPEROO:
  case CardName.SWITCHAROO: {
    const resource = card.name === CardName.SWAPEROO ? 'titanium' : 'plants';
    const targets = opponents.filter((other) => !other.isProtected(resource));
    const max = Math.min(player.steel, Math.max(0, ...targets.map((other) => other.stock[resource])));
    if (max > 0) {
      effects.add('steel', -1);
      effects.add(resource, 1);
    }
    if (max > 1) {
      effects.possible(card.name, [{resource: 'steel', amount: 1 - max, upTo: true}, {resource, amount: max - 1, upTo: true}]);
    }
    break;
  }
  }
}
