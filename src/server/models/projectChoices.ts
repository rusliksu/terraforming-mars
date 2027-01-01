import {CardName} from '@/common/cards/CardName';
import {Tag} from '@/common/cards/Tag';
import {TRSource} from '@/common/cards/TRSource';
import {CardResource} from '@/common/CardResource';
import {MAX_OXYGEN_LEVEL, MAX_TEMPERATURE} from '@/common/constants';
import {CardImpactLine} from '@/common/models/CardImpact';
import {ProjectOutcome} from '@/common/models/CardModel';
import {ALL_RESOURCES, Resource} from '@/common/Resource';
import {Units} from '@/common/Units';
import {PartyHooks} from '@/server/turmoil/parties/PartyHooks';
import {isStock, OutcomeAmount, ProjectEffects} from './ProjectEffects';
import {oceanRewards} from './projectPlacement';
import {projectTracks, trRewards} from './projectTracks';

function option(resource: OutcomeAmount['resource'], amount: number): ProjectOutcome {
  return {amounts: [{resource, amount}]};
}

export function productionOption(effects: ProjectEffects, amounts: Array<OutcomeAmount>, label?: string): ProjectOutcome {
  const branch = new ProjectEffects(effects.player, effects.card);
  for (const {resource, amount, production} of amounts) {
    if (production && isStock(resource)) {
      branch.production(resource, amount);
    }
  }
  return {label, amounts: [...amounts, ...branch.changes]};
}

/** Collect the effects of one possible choice without applying them to every outcome. */
export function trackOption(effects: ProjectEffects, source: TRSource): Array<OutcomeAmount> {
  const branch = new ProjectEffects(effects.player, effects.card);
  const oceans = projectTracks(branch, source);
  const amounts: Array<OutcomeAmount> = [];
  if (oceans) {
    oceanRewards(branch, oceans);
    amounts.push({resource: 'ocean', amount: oceans});
  }
  for (const {kind, resource, amount, source} of branch.board) {
    if (kind === 'tr') {
      amounts.push({resource: 'tr', amount});
    }
    if (kind === 'hand') {
      amounts.push({resource: 'cards', amount});
    }
    if (kind === 'colonies') {
      amounts.push({resource: 'colony', amount});
    }
    if (kind === 'token' && resource) {
      amounts.push({resource, amount, source});
    }
    if (kind === 'production' && resource) {
      amounts.push({resource, amount, production: true});
    }
  }
  for (const {resource, amount, source} of branch.changes) {
    if (source !== CardName.GRETA || !effects.changes.some((change) => change.source === source)) {
      amounts.push({resource, amount, source});
    }
  }
  for (const choice of branch.choices) {
    if (choice.conditional) {
      amounts.push(...choice.outcomes.flatMap((outcome) => outcome.amounts));
    }
  }
  return amounts;
}

function behaviorOptions(effects: ProjectEffects) {
  const {player, card} = effects;
  const {or, standardResource} = card.behavior ?? {};
  if (standardResource) {
    const count = typeof standardResource === 'number' ? standardResource : standardResource.count;
    effects.choose(card.name, ALL_RESOURCES.map((resource) => option(resource, count)));
  }
  if (!or) {
    return;
  }
  const options = or.behaviors.filter((behavior) => {
    // Checking a whole behavior here would add warnings to the real card.
    if (!behavior.spend) {
      return true;
    }
    const reserveUnits = Units.of({});
    for (const resource of ALL_RESOURCES) {
      reserveUnits[resource] = behavior.spend[resource] ?? 0;
    }
    return player.canAfford({cost: 0, reserveUnits, tr: behavior.ocean ? {oceans: 1} : {}});
  }).map((behavior) => {
    const amounts: Array<OutcomeAmount> = [];
    for (const resource of ALL_RESOURCES) {
      const stock = effects.count(behavior.stock?.[resource]) - (behavior.spend?.[resource] ?? 0);
      if (stock) {
        amounts.push({resource, amount: stock});
      }
      const production = effects.count(behavior.production?.[resource]);
      if (production) {
        amounts.push({resource, amount: production, production: true});
      }
    }
    const base = productionOption(effects, amounts);
    return behavior.ocean ? {amounts: [...base.amounts, ...trackOption(effects, {oceans: 1})]} : base;
  });
  effects.choose(card.name, options);
}

function importedResources(effects: ProjectEffects, plants: number, animals: number, microbes = 0) {
  const {player, card} = effects;
  const outcomes = [option('plants', plants)];
  if (microbes && player.getResourceCards(CardResource.MICROBE).length) {
    outcomes.push(effects.tokenOption(CardResource.MICROBE, microbes));
  }
  if (player.getResourceCards(CardResource.ANIMAL).length) {
    outcomes.push(effects.tokenOption(CardResource.ANIMAL, animals));
  }
  effects.choose(card.name, outcomes);
}

function exportConvoy(effects: ProjectEffects) {
  const {player, card} = effects;
  const outcomes: Array<ProjectOutcome> = [];
  if (player.plants >= 4) {
    outcomes.push(option('plants', -4));
  }
  if (player.playedCards.some((item) => item.resourceType === CardResource.MICROBE && item.resourceCount >= 3)) {
    outcomes.push(option(CardResource.MICROBE, -3));
  }
  if (player.playedCards.some((item) => item.resourceType === CardResource.ANIMAL && item.name !== CardName.PETS && item.resourceCount >= 2)) {
    outcomes.push(option(CardResource.ANIMAL, -2));
  }
  if (outcomes.length) {
    effects.add('megacredits', 20);
    effects.choose(card.name, outcomes);
  }
}

function secretLabs(effects: ProjectEffects) {
  const {player, card} = effects;
  const {game} = player;
  const outcomes: Array<ProjectOutcome> = [];
  if (player.canAfford({cost: 0, tr: {oceans: 1}})) {
    const place = game.board.getOceanSpaces().length < game.max.oceans || effects.owns(CardName.WHALES);
    const amounts = place ? trackOption(effects, {oceans: 1}) : [];
    if (player.getResourceCards(CardResource.MICROBE).length) {
      amounts.push(...effects.tokenOption(CardResource.MICROBE, 2).amounts);
    }
    outcomes.push({label: 'Ocean', amounts});
  }
  if (player.canAfford({cost: 0, tr: {temperature: 1}})) {
    outcomes.push({label: 'Temperature', amounts: [{resource: 'plants', amount: 3}, ...trackOption(effects, {temperature: 1})]});
  }
  if (player.canAfford({cost: 0, tr: {oxygen: 1}})) {
    const amounts = trackOption(effects, {oxygen: 1});
    if (player.getResourceCards(CardResource.FLOATER).length) {
      amounts.push({resource: CardResource.FLOATER, amount: 2});
    }
    outcomes.push({label: 'Oxygen', amounts});
  }
  effects.choose(card.name, outcomes);
}

function biobatteries(effects: ProjectEffects) {
  const {player, card} = effects;
  const wild = player.tags.count(Tag.WILD, 'raw');
  effects.add('energy', player.tags.count(Tag.MICROBE, 'raw') + 1);
  if (!player.getResourceCards(CardResource.MICROBE).length) {
    effects.add('energy', wild);
    return;
  }
  effects.tokens(CardResource.MICROBE, player.tags.count(Tag.POWER, 'raw') + 1);
  effects.choose(card.name, [option('energy', 1), effects.tokenOption(CardResource.MICROBE, 1)], wild);
}

function roboticWorkforce(effects: ProjectEffects, impact: ReadonlyArray<CardImpactLine>) {
  const options: Array<ProjectOutcome> = [];
  for (const {basis, gains} of impact) {
    if (basis.type !== 'card') {
      continue;
    }
    options.push(productionOption(effects, [...gains], basis.card));
  }
  if (options.some((outcome) => outcome.amounts.length > 0)) {
    effects.choose(effects.card.name, options);
  }
}

function pharmacyEffects(effects: ProjectEffects) {
  const {player, card} = effects;
  const microbes = player.tags.cardTagCount(card, Tag.MICROBE);
  if (microbes && effects.triggered(CardName.PHARMACY_ON_LUNA)) {
    effects.optional(CardName.PHARMACY_ON_LUNA, 'megacredits', 2, {
      amounts: [{resource: 'megacredits', amount: -2}, {resource: 'cards', amount: 1}],
    });
  }
  const name = CardName.PHARMACY_UNION;
  const union = player.tableau.get(name);
  if (!union || union.isDisabled || !effects.triggered(name)) {
    return;
  }
  const sciences = player.tags.cardTagCount(card, Tag.SCIENCE);
  const diseases = union.resourceCount;
  const canPay = (tr: number) => player.canAfford({cost: 0, tr: {tr}});
  const reds = PartyHooks.reds01PolicyInEffect(player);
  // With both tags and no disease the player chooses their order, but pays the same loss.
  if (microbes && sciences && !diseases && canPay(3) && !reds) {
    effects.add('megacredits', -4, name, 'limited');
    effects.choose(name, [{amounts: trackOption(effects, {tr: 3})}, {amounts: trackOption(effects, {tr: 1})}]);
    return;
  }
  if (microbes) {
    effects.add('megacredits', -4 * microbes, name, 'limited');
  }
  if (microbes && sciences && !diseases) {
    if (canPay(3)) {
      effects.possible(name, [{resource: 'tr', amount: 3, upTo: true}, {resource: CardResource.DISEASE, amount: 1, upTo: true}]);
    } else {
      effects.tokens(CardResource.DISEASE, microbes, name);
    }
    return;
  }
  const removed = Math.min(diseases, sciences);
  if (removed && reds) {
    effects.tokens(CardResource.DISEASE, microbes, name);
    if (canPay(1)) {
      effects.possible(name, [
        {resource: CardResource.DISEASE, amount: -removed, upTo: true}, {resource: 'tr', amount: removed, upTo: true},
      ]);
    }
    return;
  }
  effects.tokens(CardResource.DISEASE, microbes - removed, name);
  trRewards(effects, removed);
  if (sciences > diseases && canPay(3)) {
    effects.choose(name, [{amounts: trackOption(effects, {tr: 3})}, {amounts: []}]);
  }
}

function buildingOptions(effects: ProjectEffects) {
  const {player, card} = effects;
  if (!card.tags.includes(Tag.BUILDING)) {
    return;
  }
  for (const name of [CardName.RECYCLON, CardName.RECYCLON_REBALANCED]) {
    if (!effects.triggered(name)) {
      continue;
    }
    if (player.resourcesOnCard(name) < 2) {
      effects.tokens(CardResource.MICROBE, 1, name);
    } else {
      effects.choose(name, [
        productionOption(effects, [{resource: CardResource.MICROBE, amount: -2}, {resource: 'plants', amount: 1, production: true}]),
        effects.tokenOption(CardResource.MICROBE, 1, name),
      ]);
    }
  }
  if (effects.triggered(CardName.SMELTING_PODS)) {
    effects.optional(CardName.SMELTING_PODS, 'steel', 4,
      productionOption(effects, [{resource: 'steel', amount: -4}, {resource: 'heat', amount: 2, production: true}]));
  }
}

function selectableTracks(effects: ProjectEffects) {
  const {player, card} = effects;
  const {game} = player;
  const options: Array<ProjectOutcome> = [];
  function track(label: string, source: TRSource) {
    options.push({label, amounts: trackOption(effects, source)});
  }
  switch (card.name) {
  case CardName.ATMOSCOOP:
    if (game.getTemperature() < game.max.temperature) {
      track('Temperature', {temperature: 2});
    }
    if (game.getVenusScaleLevel() < game.max.venus) {
      track('Venus', {venus: 2});
    }
    break;
  case CardName.ALIEN_REACTOR_ATIVATION:
    if (game.getTemperature() < MAX_TEMPERATURE) {
      track('Temperature', {temperature: 1, tr: 1});
    }
    if (game.getOxygenLevel() < MAX_OXYGEN_LEVEL) {
      track('Oxygen', {oxygen: 1, tr: 1});
    }
    break;
  case CardName.GREEN_AREAS_INTEGRATION: {
    const max = Math.min(5, Math.floor(player.plants / 3));
    options.push({amounts: []});
    for (let steps = 1; steps <= max; steps++) {
      options.push({amounts: [{resource: 'plants', amount: -3 * steps}, ...trackOption(effects, {tr: steps})]});
    }
    break;
  }
  case CardName.AWARD_CELEBRATION: {
    for (const milestone of game.milestones) {
      if (!game.milestoneClaimed(milestone)) {
        track(milestone.name, {tr: milestone.canClaim(player) ? 2 : 0});
      }
    }
    break;
  }
  }
  effects.choose(card.name, options);
}

function productionChoices(effects: ProjectEffects) {
  const {card, player} = effects;
  const step = (resource: Resource, amount = 1) => productionOption(effects, [{resource, amount, production: true}]);
  if (effects.triggered(CardName.ROBINITTA) && !card.tags.length) {
    const levels = ALL_RESOURCES.map((resource) => {
      const current = effects.board.find((change) => change.kind === 'production' && change.resource === resource);
      return player.production[resource] + (current?.amount ?? 0);
    });
    const minimum = Math.min(...levels);
    effects.choose(CardName.ROBINITTA, ALL_RESOURCES.filter((_, i) => levels[i] === minimum).map((resource) => step(resource)));
  }
  switch (card.name) {
  case CardName.CORPORATE_ACQUISITION:
    effects.choose(card.name, ALL_RESOURCES.map((resource) => step(resource)));
    break;
  case CardName.IONIC_THRUSTERS_SUPPORT: {
    const counts = new Set(player.opponents.map((target) => Math.floor(target.getResourceCount(CardResource.FLOATER) / 2)));
    effects.choose(card.name, [...counts].map((amount) => amount ? step('megacredits', amount) : {amounts: []}));
    break;
  }
  case CardName.MINING_THE_BELT: {
    const combinations = new Set(player.cardsInHand.filter((item) => item !== card).map((item) =>
      Number(item.tags.includes(Tag.BUILDING)) + 2 * Number(item.tags.includes(Tag.SPACE))));
    const options = [...combinations].map((tags) => {
      const amounts: Array<OutcomeAmount> = [{resource: 'cards', amount: -1}];
      if (tags & 1) {
        amounts.push({resource: 'steel', amount: 1, production: true});
      }
      if (tags & 2) {
        amounts.push({resource: 'titanium', amount: 1, production: true});
      }
      return productionOption(effects, amounts);
    });
    effects.choose(card.name, options);
    break;
  }
  }
}

export function projectChoices(effects: ProjectEffects, impact: ReadonlyArray<CardImpactLine>) {
  const {player, card} = effects;
  behaviorOptions(effects);
  buildingOptions(effects);
  pharmacyEffects(effects);
  selectableTracks(effects);
  productionChoices(effects);
  switch (card.name) {
  case CardName.INGEGNERI_SPAZIALI:
    effects.possible(card.name, [{resource: 'cards', amount: 10, upTo: true}]);
    break;
  case CardName.RESEARCH_PHASE: {
    const cost = player.cardCost;
    const count = cost > 0 ? Math.min(4, Math.floor(player.spendableMegacredits() / cost)) : 4;
    const purchase: Array<OutcomeAmount> = [];
    if (cost > 0) {
      purchase.push({resource: 'payment', amount: cost});
    }
    purchase.push({resource: 'cards', amount: 1});
    effects.choose(card.name, [{amounts: purchase}, {amounts: []}], count);
    break;
  }
  case CardName.MONOPOLY_BREAKUP:
    effects.separatePayment(card.name, player.milestoneCost());
    break;
  case CardName.PRELIMINARY_DARKSIDE:
    effects.choose(card.name, [option('titanium', 3), option('steel', 4)]);
    break;
  case CardName.IMPORTED_HYDROGEN:
    importedResources(effects, 3, 2, 3);
    break;
  case CardName.LARGE_CONVOY:
    importedResources(effects, 5, 4);
    break;
  case CardName.LOCAL_HEAT_TRAPPING:
    importedResources(effects, 4, 2);
    break;
  case CardName.EXPORT_CONVOY:
    exportConvoy(effects);
    break;
  case CardName.BIOBATTERIES:
    biobatteries(effects);
    break;
  case CardName.CRASH_SITE_CLEANUP:
    effects.choose(card.name, [option('titanium', 1), option('steel', 2)]);
    break;
  case CardName.DEAD_DROP:
    effects.choose(card.name, [option('megacredits', 5), option('cards', 1)]);
    break;
  case CardName.PUBLIC_PLANS:
  case CardName.COMPANY_RESTRUCTURING: {
    const count = player.cardsInHand.filter((item) => item !== card).length;
    const rate = card.name === CardName.PUBLIC_PLANS ? 1 : 3;
    if (count) {
      if (card.name === CardName.COMPANY_RESTRUCTURING) {
        effects.choose(card.name, [{amounts: []}, {amounts: [
          {resource: 'cards', amount: -1}, {resource: 'megacredits', amount: rate},
        ]}], count);
      } else {
        effects.possible(card.name, [{resource: 'megacredits', amount: count * rate, upTo: true}]);
      }
    }
    break;
  }
  case CardName.COMPANY_NATIONALIZATION: {
    const nationalize = (resource: Resource, amount: number) => productionOption(effects, [
      {resource, amount}, {resource, amount: 2, production: true},
    ]);
    effects.choose(card.name, [
      nationalize('megacredits', 15),
      {amounts: [{resource: 'steel', amount: 12}, {resource: 'energy', amount: 4}]},
      nationalize('titanium', 3),
    ]);
    break;
  }
  case CardName.SECRET_LABS:
    secretLabs(effects);
    break;
  case CardName.ROBOTIC_WORKFORCE:
  case CardName.SPACE_ROBOTS:
    roboticWorkforce(effects, impact);
    break;
  case CardName.INSULATION:
    if (player.production.heat) {
      const amount = player.production.heat;
      effects.possible(card.name, [
        {resource: 'heat', amount: -amount, production: true, upTo: true},
        {resource: 'megacredits', amount, production: true, upTo: true},
      ]);
      if (effects.owns(CardName.MANUTECH)) {
        effects.possible(CardName.MANUTECH, [{resource: 'megacredits', amount, upTo: true}]);
      }
    }
    break;
  }
}
