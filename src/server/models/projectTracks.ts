import {CardName} from '@/common/cards/CardName';
import {Tag} from '@/common/cards/Tag';
import {TRSource} from '@/common/cards/TRSource';
import {CardResource} from '@/common/CardResource';
import {ALT_VENUS_MINIMUM_BONUS, MAXIMUM_MOON_RATE, MAX_VENUS_SCALE, REDS_RULING_POLICY_COST} from '@/common/constants';
import {Phase} from '@/common/Phase';
import {Resource} from '@/common/Resource';
import {getBehaviorExecutor} from '@/server/behavior/BehaviorExecutor';
import {Counter} from '@/server/behavior/Counter';
import {Board} from '@/server/boards/Board';
import type {Greta} from '@/server/cards/ceos/Greta';
import {PartyHooks} from '@/server/turmoil/parties/PartyHooks';
import {venusLevelAfterSteps, venusStepsBetween} from '@/server/venusNext/venusScale';
import {ProjectEffects} from './ProjectEffects';
import {planetaryRewards} from './planetaryRewards';

export function greeneryCount(name: CardName): number {
  switch (name) {
  case CardName.GUERILLA_ECOLOGISTS: return 1;
  case CardName.GUERRILLA_GARDENING:
  case CardName.NATURAL_GROWTH_CATALYST: return 2;
  case CardName.ASSISTED_GROWTH_PLANTS: return 3;
  default: return 0;
  }
}

function trackSources(effects: ProjectEffects): TRSource {
  const {player, card} = effects;
  const {game} = player;
  const source = card.behavior ? getBehaviorExecutor().toTRSource(card.behavior, new Counter(player, card)) : {};
  const greenery = greeneryCount(card.name);
  if (greenery) {
    source.oxygen = greenery;
  }
  switch (card.name) {
  case CardName.FABRICATED_SCANDAL: {
    const ratings = game.players.map((p) => p.terraformRating);
    const highest = Math.max(...ratings);
    const afterLoss = (rating: number) => rating - Number(rating === highest);
    const before = player.terraformRating;
    effects.record({kind: 'tr', before, amount: afterLoss(before) - before});
    source.tr = Number(afterLoss(before) === Math.min(...ratings.map(afterLoss)));
    break;
  }
  case CardName.FLOODING:
  case CardName.SUBTERRANEAN_SEA:
  case CardName.WETLANDS:
    return {...card.tr};
  case CardName.TERRAFORMING_GANYMEDE:
  case CardName.SOCIAL_EVENTS:
    return card.computeTr?.(player) ?? source;
  case CardName.HYPERSPACE_DRIVE_PROTOTYPE:
    if (!player.getResourceCards(CardResource.SCIENCE).length) {
      source.tr = 1;
    }
    break;
  case CardName.VENUSIAN_COLLABORATION:
    source.tr = Math.floor(game.getVenusScaleLevel() / 10);
    effects.production('heat', source.tr);
    break;
  case CardName.ELECTORAL_CAMPAIGN:
    source.tr = 1;
    effects.reward(CardName.UNITED_NATIONS_MISSION_ONE, 'megacredits', player.opponents.length);
    break;
  case CardName.URBAN_PLANNING_STRATEGIES: {
    const cities = game.board.getCities(player).filter((city) => {
      const adjacent = game.board.getAdjacentSpaces(city);
      return adjacent.some((space) => Board.isOceanSpace(space)) && adjacent.filter((space) => Board.isGreenerySpace(space)).length >= 2;
    });
    source.tr = cities.length * 2;
    break;
  }
  case CardName.MUSEUM_OF_TERRAFORMATION:
    source.tr = Number(game.getTemperature() >= game.max.temperature) + Number(game.getOxygenLevel() >= game.max.oxygen) +
      Number(!game.canAddOcean()) + Number(game.gameOptions.expansions.venus && game.getVenusScaleLevel() >= game.max.venus);
    break;
  case CardName.GLOBAL_AUDIT: {
    const crimes = player.tags.count(Tag.CRIME, 'raw-underworld');
    source.tr = crimes === 0 ? 2 : Number(player.opponents.every((other) => other.tags.count(Tag.CRIME, 'raw-underworld') >= crimes));
    break;
  }
  case CardName.DARKSIDE_MINING_SYNDICATE:
    source.moonMining = 1;
    break;
  case CardName.LUNA_ECUMENOPOLIS:
    source.moonHabitat = 2;
    source.tr = Math.floor(Math.min(MAXIMUM_MOON_RATE, (game.moonData?.habitatRate ?? 0) + 2) / 2);
    break;
  }
  return source;
}

export function trRewards(effects: ProjectEffects, steps: number) {
  if (steps <= 0) {
    return;
  }
  const {player} = effects;
  if (PartyHooks.reds01PolicyInEffect(player)) {
    effects.separatePayment('Reds', REDS_RULING_POLICY_COST * steps);
  }
  effects.record({kind: 'tr', before: player.terraformRating, amount: steps});
  const {game} = player;
  const active = game.phase === Phase.ACTION || game.phase === Phase.PRELUDES;
  if (active || game.inTurmoil) {
    effects.reward(CardName.TERRAFORMING_DEAL, 'megacredits', 2 * steps);
  }
  if (active) {
    effects.reward(CardName.UNITED_NATIONS_MISSION_ONE, 'megacredits', steps);
  }
  effects.reward(CardName.WEATHER_SATELLITE, 'megacredits', steps);
  if (effects.inPlay(CardName.ANUBIS_SECURITIES) &&
      player.opponents.every((other) => other.underworldData.corruption >= player.underworldData.corruption)) {
    effects.add('megacredits', 2 * steps, CardName.ANUBIS_SECURITIES);
  }
  const greta = player.tableau.get(CardName.GRETA) as Greta | undefined;
  if (greta && !effects.changes.some((change) => change.source === greta.name)) {
    effects.add('megacredits', greta.previewTrReward(player), greta.name);
  }
}

function moonSteps(effects: ProjectEffects, source: TRSource): number {
  const {player} = effects;
  const data = player.game.moonData;
  if (!data) {
    return 0;
  }
  function raise(level: number, requested: number | undefined, bonus: Resource) {
    const steps = Math.max(0, Math.min(requested ?? 0, MAXIMUM_MOON_RATE - level));
    if (level < 3 && level + steps >= 3) {
      effects.record({kind: 'hand', before: player.cardsInHand.length, amount: 1});
    }
    if (level < 6 && level + steps >= 6) {
      effects.production(bonus, 1);
    }
    if (steps && player.game.moonData?.lunaFirstPlayer === player) {
      effects.add('megacredits', steps, CardName.LUNA_FIRST_INCORPORATED);
      effects.production('megacredits', steps);
    }
    return steps;
  }
  return raise(data.habitatRate, source.moonHabitat, 'energy') + raise(data.miningRate, source.moonMining, 'titanium') +
    raise(data.logisticRate, source.moonLogistic, 'steel');
}

function venusRewards(effects: ProjectEffects, steps: number, from: number, to: number) {
  const {game} = effects.player;
  effects.reward(CardName.APHRODITE, 'megacredits', 2 * steps);
  effects.reward(CardName.APHRODITE_REBALANCED, 'megacredits', 3 * steps);
  if (game.phase === Phase.SOLAR) {
    return;
  }
  if ((game.phase === Phase.ACTION || game.phase === Phase.PRELUDES) && effects.inPlay(CardName.APHRODITE_REBALANCED)) {
    effects.add('megacredits', 2 * steps, CardName.APHRODITE_REBALANCED);
  }
  effects.reward(CardName.VENUS_CONTRACT, 'megacredits', 3 * steps);
  effects.reward(CardName.OVDA_REGIO_MASS_DRIVER, 'heat', 3 * steps);
  if (game.exploitationOfVenusInEffect) {
    effects.add('megacredits', 2 * steps, CardName.EXPLOITATION_OF_VENUS);
  }
  if (game.gameOptions.altVenusBoard) {
    const cap = Math.min(game.max.venus, MAX_VENUS_SCALE);
    const count = Math.max(0, venusStepsBetween(Math.max(from, ALT_VENUS_MINIMUM_BONUS), Math.min(to, cap)));
    if (count) {
      effects.possible('Venus', [{resource: 'any', amount: count}]);
    }
  }
}

/** Resolve crossed thresholds in dependency order. A bonus ocean competes for the same spaces as printed oceans. */
export function projectTracks(effects: ProjectEffects, alternative?: TRSource): number {
  const {game} = effects.player;
  const source = alternative ?? trackSources(effects);
  if (!alternative) {
    planetaryRewards(effects, source);
  }
  const solar = game.phase === Phase.SOLAR;
  if (source.tr && source.tr < 0) {
    effects.record({kind: 'tr', before: effects.player.terraformRating, amount: source.tr});
  }
  let tr = Math.max(0, source.tr ?? 0);
  let oceanCount = source.oceans ?? 0;
  let temperatureCount = Math.max(0, source.temperature ?? 0);
  function cross(track: 'oxygen' | 'temperature' | 'venus', from: number, to: number) {
    if (from >= to) {
      return;
    }
    const thresholds = game.gameOptions.globalParameters === undefined ?
      game.globalParameterTracks[track].map(({value, bonus}) => ({value, kind: bonus, amount: 1})) :
      game.parameters[track].bonuses;
    for (const threshold of thresholds) {
      if (threshold.value <= from || threshold.value > to) {
        continue;
      }
      switch (threshold.kind) {
      case 'temperature': temperatureCount++; break;
      case 'card':
      case 'drawcard':
        if (!solar) {
          effects.record({kind: 'hand', before: effects.player.cardsInHand.length, amount: threshold.amount});
        }
        break;
      case 'ocean': oceanCount++; break;
      case 'tr': if (!solar) {
        tr += threshold.amount;
      } break;
      case 'heatproduction':
      case 'heatProduction': if (!solar) {
        effects.production('heat', threshold.amount);
      } break;
      case 'plant': if (!solar) {
        effects.production('plants', 1);
      } break;
      case 'colony':
        if (!solar && effects.player.colonies.getPlayableColonies().length) {
          colonyRewards(effects);
        }
        break;
      }
    }
  }

  const oxygen = game.getOxygenLevel();
  const oxygenStep = game.parameters.oxygen.step;
  const oxygenSteps = Math.max(0, Math.min(source.oxygen ?? 0, (game.max.oxygen - oxygen) / oxygenStep));
  cross('oxygen', oxygen, oxygen + oxygenSteps * oxygenStep);
  const temperature = game.getTemperature();
  const temperatureStep = game.parameters.temperature.step;
  const heatSteps = Math.max(0, Math.min(temperatureCount, (game.max.temperature - temperature) / temperatureStep));
  cross('temperature', temperature, temperature + heatSteps * temperatureStep);
  if (heatSteps && effects.owns(CardName.COLD_BLOODED)) {
    effects.tokens(CardResource.ANIMAL, heatSteps, CardName.COLD_BLOODED);
  }
  if (!solar && heatSteps) {
    effects.reward(CardName.HOMEOSTASIS_BUREAU, 'megacredits', heatSteps * 3);
    effects.reward(CardName.WELLNESS_DELUXE, 'megacredits', heatSteps);
  }

  const venus = game.getVenusScaleLevel();
  const configured = game.gameOptions.expansions.venusPhase2 || game.gameOptions.globalParameters !== undefined;
  const available = configured ? (game.max.venus - venus) / game.parameters.venus.step : venusStepsBetween(venus, game.max.venus);
  const venusSteps = Math.max(0, Math.min(source.venus ?? 0, available));
  if (venusSteps) {
    const to = configured ? venus + venusSteps * game.parameters.venus.step : venusLevelAfterSteps(venus, venusSteps);
    cross('venus', venus, to);
    venusRewards(effects, venusSteps, venus, to);
  }

  const oceans = oceanCount > 0 ? Math.max(0, Math.min(oceanCount, game.max.oceans - game.board.getOceanSpaces().length)) : 0;
  if (oceanCount > oceans) {
    if (effects.owns(CardName.WHALES)) {
      effects.tokens(CardResource.ANIMAL, oceanCount - oceans, CardName.WHALES);
    }
    if (effects.owns(CardName.BLUE_MARS)) {
      tr += oceanCount - oceans;
    }
  }
  if (!solar) {
    tr += oxygenSteps + heatSteps + venusSteps + oceans + moonSteps(effects, source);
  }
  trRewards(effects, tr);
  return oceans;
}

export function colonyRewards(effects: ProjectEffects) {
  effects.record({kind: 'colonies', amount: 1, before: effects.player.getColoniesCount()});
  effects.reward(CardName.COLONY_TRADE_HUB, 'megacredits', 2);
  effects.reward(CardName.NAOMI, 'energy', 2);
  effects.reward(CardName.NAOMI, 'megacredits', 3);
  for (const card of effects.player.tableau) {
    const production = card.getColonyPlacementMegaCreditProduction?.(effects.player, effects.player);
    if (production) {
      effects.production('megacredits', production);
    }
  }
}
