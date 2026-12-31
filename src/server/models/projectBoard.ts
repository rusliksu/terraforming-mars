import {CardName} from '@/common/cards/CardName';
import {CardType} from '@/common/cards/CardType';
import {Tag} from '@/common/cards/Tag';
import {CardResource} from '@/common/CardResource';
import {MAX_FLEET_SIZE} from '@/common/constants';
import {ProjectEffects} from './ProjectEffects';

function playedCard(effects: ProjectEffects) {
  const {player, card} = effects;
  const event = card.type === CardType.EVENT;
  if (effects.action !== 'add' || card.type === CardType.PROXY || card.name === CardName.LAW_SUIT ||
      card.name === CardName.PRIVATE_INVESTIGATOR || card.name === CardName.DEAD_DROP) {
    return;
  }

  if (event) {
    effects.record({kind: 'event', amount: 1, before: player.getPlayedEventsCount()});
  } else if (card.type === CardType.ACTIVE || card.type === CardType.AUTOMATED) {
    effects.record({kind: card.type, amount: 1});
    if (card.name !== CardName.GAMBLING_PROBLEM && card.tags.every((tag) => tag === Tag.WILD)) {
      effects.record({kind: 'tag', tag: 'none', before: player.tags.numberOfCardsWithNoTags(), amount: 1});
    }
  }
  if (!event || effects.owns(CardName.ODYSSEY)) {
    for (const tag of card.tags) {
      if (tag !== Tag.CLONE && tag !== Tag.EVENT) {
        effects.record({kind: 'tag', tag, before: player.tags.count(tag, 'raw'), amount: 1});
      }
    }
  }
  // Card points are not a prediction of the final score (awards and placements can change separately).
  if (typeof card.victoryPoints === 'number' && player.game.gameOptions.showVP !== 'none') {
    effects.record({kind: 'cardVp', amount: card.victoryPoints});
  }
  const discount = card.cardDiscount;
  if (discount) {
    for (const {amount, tag} of Array.isArray(discount) ? discount : [discount]) {
      effects.record({kind: 'discount', tag, amount});
    }
  }
}

function cardsInHand(effects: ProjectEffects) {
  const {player, card} = effects;
  const {drawCard, assemble, spend} = card.behavior ?? {};
  const before = player.cardsInHand.length;
  let amount = effects.action !== 'discard' && player.cardsInHand.some((held) => held.name === card.name) ? -1 : 0;
  if (typeof drawCard === 'number') {
    amount += drawCard;
  } else if (drawCard && !drawCard.pay) {
    amount += drawCard.keep ?? effects.count(drawCard.count);
  }
  if (typeof assemble === 'object' && assemble.into === 'hand') {
    amount += assemble.count;
  }
  amount -= spend?.cards ?? 0;
  // Choosing which cards to keep or return does not change the guaranteed count.
  switch (card.name) {
  case CardName.CHARITY_DONATION:
  case CardName.PATENT_MANIPULATION:
  case CardName.PROJECT_IMITATORS:
  case CardName.OPEN_SOURCE_BLUEPRINTS:
  case CardName.SPECIALIZED_FABRICATOR:
  case CardName.MULLIGANS:
    amount++;
    break;
  case CardName.ASTRA_MECHANICA:
    effects.record({kind: 'event', amount: -2, before: player.getPlayedEventsCount()});
    amount += 2;
    break;
  case CardName.SPONSORED_ACADEMIES: // Discard one, draw three.
  case CardName.COMPANY_CARTEL:
  case CardName.PUBLIC_SPONSORED_GRANT:
  case CardName.SCIENCE_FAIR:
    amount += 2;
    break;
  case CardName.SHOW_AND_TELL:
    // Only the opponents' public hand sizes are needed.
    amount += Math.min(2, player.opponents.reduce((total, other) => total + other.cardsInHand.length, 0));
    break;
  case CardName.ROTATING_HANDS:
    if (player.game.players.length > 1) {
      const receives = player.game.getPlayerBefore(player).cardsInHand.length > 0;
      amount += Number(receives) - Number(before + amount > 0);
    }
    break;
  case CardName.IO_SULPHUR_RESEARCH:
    amount += player.tags.count(Tag.VENUS) >= 3 ? 3 : 1;
    break;
  case CardName.DEAD_DROP:
  case CardName.SOME_ASSEMBLY_REQUIRED:
    amount--;
    break;
  }
  if (card.name === CardName.DEAD_DROP && effects.triggered(CardName.CUTOUT_NETWORKS)) {
    const networks = player.tableau.get(CardName.CUTOUT_NETWORKS);
    // The back side keeps one of two cards instead of giving the front-side rebate.
    if (networks?.getRebatesOnCardPlayed?.(player, card).length === 0) {
      amount++;
    }
  }
  if (effects.triggered(CardName.SPACE_RELAY) && card.tags.includes(Tag.JOVIAN)) {
    amount++;
  }
  if (effects.triggered(CardName.SOLAR_LOGISTICS) && card.type === CardType.EVENT && card.tags.includes(Tag.SPACE)) {
    amount++;
  }
  if (effects.triggered(CardName.POINT_LUNA)) {
    amount += player.tags.cardTagCount(card, Tag.EARTH);
  }
  if (card.cost >= 20) {
    for (const source of [CardName.SPINOFF_DEPARTMENT, CardName.SPINOFF_DEPARTMENT_REBALANCED, CardName.POLYPHEMOS_REBALANCED]) {
      if (effects.triggered(source)) {
        amount++;
      }
    }
  }
  effects.record({kind: 'hand', before, amount: Math.max(-before, amount)});
}

function protection(effects: ProjectEffects) {
  const {player, card} = effects;
  switch (card.name) {
  case CardName.PROTECTED_HABITATS:
  case CardName.PROTECTED_HABITATS_BETTER_MARS:
    effects.record({kind: 'protection', resource: CardResource.MICROBE, amount: 1});
    effects.record({kind: 'protection', resource: CardResource.ANIMAL, amount: 1});
    if (!player.plantsAreProtected()) {
      effects.record({kind: 'protection', resource: 'plants', amount: 1});
    }
    break;
  case CardName.ASTEROID_DEFLECTION_SYSTEM:
    if (!player.plantsAreProtected()) {
      effects.record({kind: 'protection', resource: 'plants', amount: 1});
    }
    break;
  case CardName.PRIVATE_SECURITY:
    effects.record({kind: 'protection', amount: 1});
    break;
  case CardName.MARTIAN_ARMED_FORCES:
  case CardName.LUNAR_SECURITY_STATIONS:
    if (!player.alloysAreProtected()) {
      effects.record({kind: 'protection', resource: 'steel', amount: 1});
      effects.record({kind: 'protection', resource: 'titanium', amount: 1});
    }
    if (card.name === CardName.MARTIAN_ARMED_FORCES) {
      effects.record({kind: 'protection', resource: 'megacredits', amount: 1});
    }
    break;
  }
}

export function projectBoard(effects: ProjectEffects) {
  const {player, card} = effects;
  const {game} = player;
  const {steelValue, titaniumValue, colonies, turmoil, underworld} = card.behavior ?? {};
  playedCard(effects);
  cardsInHand(effects);
  if (effects.action === 'add') {
    protection(effects);
  }
  if (steelValue) {
    effects.record({kind: 'steelValue', before: player.getSteelValue(), amount: steelValue + Number(card.name === CardName.STEEL_PHOBO)});
  }
  if (titaniumValue && !game.inDoubleDown) {
    effects.record({kind: 'titaniumValue', before: player.getTitaniumValue(), amount: titaniumValue});
  }
  if (colonies?.addTradeFleet) {
    const before = player.colonies.getFleetSize();
    effects.record({kind: 'fleets', before, amount: Math.min(MAX_FLEET_SIZE - before, colonies.addTradeFleet)});
  }
  if (colonies?.tradeDiscount) {
    effects.record({kind: 'tradeDiscount', before: player.colonies.tradeDiscount, amount: colonies.tradeDiscount});
  }
  if (colonies?.tradeOffset) {
    effects.record({kind: 'tradeOffset', before: player.colonies.tradeOffset, amount: colonies.tradeOffset});
  }
  if (card.name === CardName.COLONY_SALE || card.name === CardName.COLONY_SCRAPPING) {
    effects.record({kind: 'colonies', before: player.getColoniesCount(), amount: -1});
  }
  if (turmoil?.influenceBonus && game.turmoil) {
    effects.record({kind: 'influence', before: game.turmoil.getInfluence(player), amount: turmoil.influenceBonus});
  }
  if (game.gameOptions.expansions.underworld) {
    const corruption = effects.count(underworld?.corruption) + Number(card.name === CardName.EXPORT_CONVOY);
    effects.record({kind: 'corruption', before: player.underworldData.corruption, amount: corruption});
  }
}
