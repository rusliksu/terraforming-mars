import {CardName} from '@/common/cards/CardName';
import {CardType} from '@/common/cards/CardType';
import {Tag} from '@/common/cards/Tag';
import {CardResource} from '@/common/CardResource';
import {ProjectOutcome} from '@/common/models/CardModel';
import {Phase} from '@/common/Phase';
import {PartyName} from '@/common/turmoil/PartyName';
import {ICard} from '@/server/cards/ICard';
import type {CostIndex} from '@/server/cards/sillyfication/CostIndex';
import type {SignalUnion} from '@/server/cards/sillyfication/SignalUnion';
import {AddResourcesToCard} from '@/server/deferredActions/AddResourcesToCard';
import {RemoveResourcesFromCard} from '@/server/deferredActions/RemoveResourcesFromCard';
import {isPlanetaryTag} from '@/server/pathfinders/PathfindersData';
import {PartyHooks} from '@/server/turmoil/parties/PartyHooks';
import {ProjectEffects} from './ProjectEffects';
import {canBlock} from './projectAttacks';

const BIO_TAGS = [Tag.ANIMAL, Tag.PLANT, Tag.MICROBE];

export function tokenGain(effects: ProjectEffects, type: CardResource, count: number, target?: CardName) {
  if (count < 1) {
    return;
  }
  if (type === CardResource.FLOATER && effects.owns(CardName.STORMCRAFT_INCORPORATED_REBALANCED)) {
    effects.choose(CardName.STORMCRAFT_INCORPORATED_REBALANCED, [
      {amounts: [{resource: 'megacredits', amount: 1}]},
      {amounts: [{resource: 'energy', amount: 1}]},
    ], count);
  }
  effects.tokens(type, count, target);
}

/** Only count an award when there is somewhere to put it. Different recipients can pay different rebates. */
function addedResources(effects: ProjectEffects) {
  const {player, card} = effects;
  const {addResources, addResourcesToAnyCard} = card.behavior ?? {};
  if (card.resourceType && addResources) {
    tokenGain(effects, card.resourceType, effects.count(addResources), card.name);
  }
  if (!addResourcesToAnyCard) {
    return;
  }
  for (const add of Array.isArray(addResourcesToAnyCard) ? addResourcesToAnyCard : [addResourcesToAnyCard]) {
    const count = effects.count(add.count);
    if (!count) {
      continue;
    }
    const min = add.min ?? 0;
    const targets = new AddResourcesToCard(player, add.type, {
      restrictedTag: add.tag,
      robotCards: add.robotCards,
      filter: (target) => target.resourceCount >= min && (!add.excludeThis || target !== card),
    }).getCards();
    if (!add.excludeThis && !min && effects.action === 'add' && card.resourceType &&
        (!add.type || card.resourceType === add.type || card.resourceType === CardResource.WARE) &&
        (!add.tag || card.tags.includes(add.tag) || card.tags.includes(Tag.WILD))) {
      targets.push(card);
    }
    distributeTokens(effects, targets, count);
  }
}

function distributeTokens(effects: ProjectEffects, targets: ReadonlyArray<ICard>, count: number) {
  const types = new Set(targets.map((target) => target.resourceType));
  const options: Array<ProjectOutcome> = [];
  for (const type of types) {
    if (!type) {
      continue;
    }
    if (types.size === 1) {
      tokenGain(effects, type, count, targets.length === 1 ? targets[0].name : undefined);
    } else {
      options.push(effects.tokenOption(type, count));
    }
  }
  if (options.length) {
    effects.choose(effects.card.name, options);
  }
}

function projectTokenTargets(effects: ProjectEffects) {
  const {player, card} = effects;
  const collect = (resource: CardResource, count: number) =>
    distributeTokens(effects, new AddResourcesToCard(player, resource, {count}).getCards(), count);
  switch (card.name) {
  case CardName.SOIL_ENRICHMENT: {
    const targets = player.getCardsWithResources(CardResource.MICROBE);
    effects.tokens(CardResource.MICROBE, -1, targets.length === 1 ? targets[0].name : undefined);
    break;
  }
  case CardName.HYPERSPACE_DRIVE_PROTOTYPE:
    collect(CardResource.FIGHTER, 1);
    collect(CardResource.SCIENCE, 1);
    break;
  case CardName.FLYING_CORSAIRS: {
    const targets = RemoveResourcesFromCard.getAvailableTargetCards(player, CardResource.FLOATER, 'opponents');
    const recipients = player.getResourceCards(CardResource.FLOATER);
    if (targets.length && recipients.length) {
      if (player.opponents.some((other) => canBlock(other) && targets.some((target) => other.tableau.has(target.name)))) {
        effects.possible(card.name, [{resource: CardResource.FLOATER, amount: 1, upTo: true}]);
      } else {
        distributeTokens(effects, recipients, 1);
      }
    }
    break;
  }
  case CardName.ECOLOGY_RESEARCH:
    collect(CardResource.ANIMAL, 1);
    collect(CardResource.MICROBE, 2);
    break;
  case CardName.VENUSIAN_PLANTS:
  case CardName.FREYJA_BIODOMES: {
    const targets = [CardResource.MICROBE, CardResource.ANIMAL]
      .flatMap((resource) => player.getResourceCards(resource)).filter((target) => target.tags.includes(Tag.VENUS));
    distributeTokens(effects, targets, card.name === CardName.VENUSIAN_PLANTS ? 1 : 2);
    break;
  }
  case CardName.FLOATING_BASE_ON_SATURN: {
    const targets = player.getCardsWithResources(CardResource.FLOATER).filter((target) => target.tags.includes(Tag.JOVIAN));
    const amounts = new Set(targets.map((target) => Math.min(2, target.resourceCount)));
    if (amounts.size === 1) {
      effects.tokens(CardResource.FLOATER, -Math.min(2, targets[0].resourceCount), targets.length === 1 ? targets[0].name : undefined);
    } else {
      effects.choose(card.name, [...amounts].map((amount) => ({amounts: [{resource: CardResource.FLOATER, amount: -amount}]})));
    }
    break;
  }
  case CardName.CLONATION:
    for (const target of player.getCardsWithResources(CardResource.ANIMAL)) {
      tokenGain(effects, CardResource.ANIMAL, 1, target.name);
    }
    break;
  case CardName.ANIMAL_SHELTER:
    collect(CardResource.ANIMAL, Math.floor(player.game.board.getCitiesOnMars().length / 2));
    break;
  case CardName.OUMUAMUA_TYPE_OBJECT_SURVEY:
    collect(CardResource.DATA, 2);
    break;
  case CardName.SPACE_DEBRIS_CLEANING_OPERATION:
    distributeTokens(effects, new AddResourcesToCard(player, undefined, {
      robotCards: true, count: 1,
      filter: (target) => target.resourceType !== undefined && target.resourceType !== CardResource.SCIENCE && !target.tags.includes(Tag.ANIMAL),
    }).getCards(), 1);
    break;
  case CardName.VENUS_TRADESHIP: {
    const targets = player.getResourceCards(CardResource.FLOATER);
    const max = Math.min(targets.length, Math.floor(player.megaCredits / 2));
    if (max < 1) {
      break;
    }
    effects.add('megacredits', -2);
    distributeTokens(effects, targets, 1);
    if (max > 1) {
      effects.choose(card.name, Array.from({length: max}, (_, extra) => ({amounts: extra === 0 ? [] : [
        {resource: 'megacredits', amount: -2 * extra}, {resource: CardResource.FLOATER, amount: extra},
      ]})));
    }
    break;
  }
  }
}

function storeOrDraw(effects: ProjectEffects, name: CardName, resource: CardResource, count: number, cost: number) {
  if (!count || !effects.triggered(name)) {
    return;
  }
  const stored = effects.player.resourcesOnCard(name);
  // A token is mandatory until the card can actually exchange them for cards.
  const forced = Math.min(count, Math.max(0, cost - stored));
  effects.tokens(resource, forced, name);
  const remaining = count - forced;
  if (!remaining) {
    return;
  }
  const options: Array<ProjectOutcome> = [];
  for (let draws = 0; draws <= remaining && draws * (cost + 1) <= stored + forced + remaining; draws++) {
    const tokens = remaining - draws * (cost + 1);
    options.push({amounts: [
      ...(tokens ? [{resource, amount: tokens}] : []),
      ...(draws ? [{resource: 'cards' as const, amount: draws * cost}] : []),
    ]});
  }
  effects.choose(name, options);
}

function scienceAndSpace(effects: ProjectEffects) {
  const {player, card} = effects;
  const {tags} = player;
  const science = tags.cardTagCount(card, Tag.SCIENCE);
  const space = tags.cardTagCount(card, Tag.SPACE);
  const planetary = card.tags.filter(isPlanetaryTag).length;
  const event = card.type === CardType.EVENT;
  function collect(name: CardName, count: number) {
    if (!count || !effects.triggered(name)) {
      return;
    }
    const type = (card.name === name ? card : player.tableau.get(name))?.resourceType;
    if (type) {
      tokenGain(effects, type, count, name);
    }
  }
  storeOrDraw(effects, CardName.OLYMPUS_CONFERENCE, CardResource.SCIENCE, science, 1);
  storeOrDraw(effects, CardName.SPACE_OFFICE, CardResource.FIGHTER, space, 2);
  collect(CardName.CARBON_NANOSYSTEMS, science);
  collect(CardName.STEM_FIELD_SUBSIDIES, science);
  collect(CardName.DEMETRON_LABS, 2 * science);
  collect(CardName.MARTIAN_REPOSITORY, science + tags.cardTagCount(card, Tag.MARS));
  collect(CardName.TERRAFORMING_ROBOTS, tags.cardTagCount(card, Tag.MARS));
  collect(CardName.TITAN_MANUFACTURING_COLONY, card.tags.filter((tag) => tag === Tag.JOVIAN).length);
  collect(CardName.GALAXY_DEFENDERS, tags.cardTagCount(card, Tag.JOVIAN));
  collect(CardName.SHIELDING_DRONES, tags.cardTagCount(card, [Tag.SPACE, Tag.BUILDING, Tag.SCIENCE]));
  const multipleTags = card.tags.length + Number(event) >= 2;
  collect(CardName.SPIRE, Number(multipleTags));
  if (multipleTags && effects.triggered(CardName.SPIRE_TECH) && player.resourcesOnCard(CardName.SPIRE_TECH)) {
    effects.tokens(CardResource.SCIENCE, -1, CardName.SPIRE_TECH);
  }
  collect(CardName.THE_ARCHAIC_FOUNDATION_INSTITUTE, card.tags.filter((tag) => tag === Tag.MOON).length);
  collect(CardName.COMMUNICATION_CENTER, Number(event));
  collect(CardName.ARBORIST_COLLECTIVE, Number(event && card.cost <= 14));
  collect(CardName.MIND_SET_MARS, Number(card.tags.includes(Tag.BUILDING)));
  collect(CardName.SPACE_PRIVATEERS, card.tags.filter((tag) => tag === Tag.CRIME).length);
  collect(CardName.HECATE_SPEDITIONS, planetary);
  if (card.tags.includes(Tag.SPACE)) {
    collect(CardName.ADHAI_HIGH_ORBIT_CONSTRUCTIONS, Number(!planetary));
    collect(CardName.DOGS_IN_SPACE, 1);
    collect(CardName.SPACE_TELESCOPE, Number(event));
  }
  if (effects.triggered(CardName.COLLEGIUM_COPERNICUS) && tags.cardHasTag(card, Tag.SCIENCE)) {
    tokenGain(effects, CardResource.DATA, 1);
  }
  if (effects.triggered(CardName.NEREID_BIOSYSTEMS)) {
    tokenGain(effects, CardResource.MICROBE, tags.cardTagCount(card, Tag.MICROBE));
  }
  if (effects.triggered(CardName.ROBIN_HAULINGS) && card.tags.includes(Tag.VENUS)) {
    tokenGain(effects, CardResource.FLOATER, 1);
  }
  for (const name of [CardName.VENUS_VENTURES, CardName.VENUSIAN_WANDERER]) {
    if (effects.triggered(name)) {
      tokenGain(effects, CardResource.FLOATER, tags.cardTagCount(card, Tag.VENUS));
    }
  }
}

function placedTokens(effects: ProjectEffects) {
  const {player, card} = effects;
  const floaters = player.getResourceCards(CardResource.FLOATER);
  switch (card.name) {
  case CardName.AIR_SCRAPPING_EXPEDITION: {
    const targets = floaters.filter((target) => target.tags.includes(Tag.VENUS));
    if (targets.length) {
      tokenGain(effects, CardResource.FLOATER, 3, targets.length === 1 ? targets[0].name : undefined);
    }
    break;
  }
  case CardName.AIR_RAID:
  case CardName.STRATOSPHERIC_BIRDS: {
    const targets = floaters.filter((target) => target.resourceCount > 0);
    effects.tokens(CardResource.FLOATER, -1, targets.length === 1 ? targets[0].name : undefined);
    break;
  }
  case CardName.CASSINI_STATION: {
    const data = player.getResourceCards(CardResource.DATA);
    if (floaters.length && data.length) {
      effects.choose(card.name, [effects.tokenOption(CardResource.FLOATER, 2), effects.tokenOption(CardResource.DATA, 3)]);
    } else if (floaters.length) {
      tokenGain(effects, CardResource.FLOATER, 2, floaters.length === 1 ? floaters[0].name : undefined);
    } else if (data.length) {
      tokenGain(effects, CardResource.DATA, 3, data.length === 1 ? data[0].name : undefined);
    }
    break;
  }
  }
}

function corporationData(effects: ProjectEffects) {
  const {player, card} = effects;
  const index = player.tableau.get(CardName.COST_INDEX) as CostIndex | undefined;
  if (index && effects.triggered(index.name)) {
    effects.tokens(CardResource.DATA, index.previewDataChange(player, card), index.name);
  }

  const signal = player.tableau.get(CardName.SIGNAL_UNION) as SignalUnion | undefined;
  if (!signal || !effects.triggered(signal.name) || !signal.willFlip(player.tags.cardTagCount(card, Tag.MARS))) {
    return;
  }
  for (const target of player.getResourceCards(CardResource.DATA)) {
    effects.tokens(CardResource.DATA, 1, target.name);
  }
  if (effects.action === 'add' && (card.resourceType === CardResource.DATA || card.resourceType === CardResource.WARE)) {
    effects.tokens(CardResource.DATA, 1, card.name);
  }
  effects.record({kind: 'tag', tag: Tag.MARS, before: player.tags.count(Tag.MARS, 'raw'), amount: -1});
  effects.record({kind: 'tag', tag: Tag.EARTH, before: player.tags.count(Tag.EARTH, 'raw'), amount: 1});
}

function triggeredTokens(effects: ProjectEffects) {
  const {player, card} = effects;
  const {tags, game} = player;
  const animal = (name: CardName, amount: number) => {
    if (effects.triggered(name)) {
      effects.tokens(CardResource.ANIMAL, amount, name);
    }
  };
  if (card.name === CardName.CATS || card.name === CardName.MOON_COW) {
    effects.tokens(CardResource.ANIMAL, 1, card.name);
  }
  for (const name of [CardName.ECOLOGICAL_ZONE, CardName.ECOLOGICAL_ZONE_ARES]) {
    const extra = card.name === name && game.phase === Phase.PRELUDES && player.playedCards.last()?.name === CardName.ECOLOGY_EXPERTS;
    animal(name, tags.cardTagCount(card, [Tag.ANIMAL, Tag.PLANT]) + Number(extra));
  }
  animal(CardName.MARTIAN_ZOO, tags.cardTagCount(card, Tag.EARTH));
  animal(CardName.VENUSIAN_ANIMALS, tags.cardTagCount(card, Tag.SCIENCE));
  animal(CardName.INTRAGEN_SANCTUARY_HEADQUARTERS, tags.cardTagCount(card, Tag.ANIMAL));
  animal(CardName.URANUS_SEA_CREATURES, tags.cardTagCount(card, Tag.JOVIAN));
  const ark = card.tags.filter((tag) => tag === Tag.ANIMAL || tag === Tag.PLANT).length;
  animal(CardName.ARKLIGHT, ark);
  animal(CardName.ARKLIGHT_REBALANCED, ark);
  if (effects.triggered(CardName.NECROTIC_BLOOM) && (tags.cardHasTag(card, Tag.PLANT) || tags.cardHasTag(card, Tag.MICROBE))) {
    effects.tokens(CardResource.MICROBE, 1, CardName.NECROTIC_BLOOM);
  }
  if (effects.triggered(CardName.ALPHA_REGIO_INCUBATORS)) {
    effects.tokens(CardResource.MICROBE, tags.cardTagCount(card, Tag.VENUS), CardName.ALPHA_REGIO_INCUBATORS);
  }
}

export function projectTokens(effects: ProjectEffects) {
  const {player, card} = effects;
  const {game} = player;
  const costs = card.additionalProjectCosts;
  if (costs?.aeronGenomicsResources) {
    effects.tokens(CardResource.ANIMAL, -costs.aeronGenomicsResources, CardName.AERON_GENOMICS);
  }
  if (costs?.thinkTankResources) {
    effects.tokens(CardResource.DATA, -costs.thinkTankResources, CardName.THINK_TANK);
  }
  addedResources(effects);
  placedTokens(effects);
  projectTokenTargets(effects);
  triggeredTokens(effects);
  corporationData(effects);
  scienceAndSpace(effects);
  if (effects.action === 'double-down') {
    return;
  }
  const tags = player.tags.cardTagCount(card, BIO_TAGS);
  const storesBio = card.resourceType === CardResource.ANIMAL || card.resourceType === CardResource.MICROBE;
  const raw = card.tags.filter((tag) => BIO_TAGS.includes(tag)).length;
  if (tags && effects.triggered(CardName.DECOMPOSERS)) {
    const extra = card.name === CardName.DECOMPOSERS && game.phase === Phase.PRELUDES &&
      player.playedCards.last()?.name === CardName.ECOLOGY_EXPERTS ? 2 : 0;
    effects.tokens(CardResource.MICROBE, tags + extra, CardName.DECOMPOSERS);
  }
  if (storesBio && card.resourceType) {
    const plant: ProjectOutcome = {amounts: [{resource: 'plants', amount: 1}]};
    const token = effects.tokenOption(card.resourceType, 1, card.name);
    for (const source of [CardName.VIRAL_ENHANCERS, CardName.VIRAL_ENHANCERS_REBALANCED]) {
      if (effects.triggered(source)) {
        effects.choose(source, [plant, token], tags);
      }
    }
    if (game.turmoil && game.gameOptions.expansions.moreParties && PartyHooks.shouldApplyPolicy(player, PartyName.GREENS, 'gp03')) {
      effects.choose(PartyName.GREENS, [plant, token], raw);
    }
    if (card.resourceType === CardResource.MICROBE) {
      const microbes = player.tags.cardTagCount(card, Tag.MICROBE);
      for (const source of [CardName.SPLICE, CardName.SPLICE_REBALANCED]) {
        if (microbes && effects.inPlay(source)) {
          effects.choose(source, [{amounts: [{resource: 'megacredits', amount: 2 * microbes}]}, token]);
        }
      }
    }
  }
  if (raw && effects.owns(CardName.ECOLINE_REBALANCED)) {
    const plants = effects.changes.reduce((total, item) => item.resource === 'plants' ? total + item.amount : total, player.plants);
    const forced = Math.min(raw, Math.max(0, -plants));
    effects.add('plants', forced, CardName.ECOLINE_REBALANCED);
    effects.choose(CardName.ECOLINE_REBALANCED, [
      {amounts: [{resource: 'megacredits', amount: 2}]},
      {amounts: [{resource: 'plants', amount: 1}]},
    ], raw - forced);
  }
}
