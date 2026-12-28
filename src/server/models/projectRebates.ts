import {CardName} from '@/common/cards/CardName';
import {ProjectRebate, rebateRules, RebateTrigger} from '@/common/cards/CardRebates';
import {CardType} from '@/common/cards/CardType';
import {Tag} from '@/common/cards/Tag';
import {CardResource} from '@/common/CardResource';
import {Resource} from '@/common/Resource';
import {PartyName} from '@/common/turmoil/PartyName';
import {isAssembledCardName} from '@/server/assembler/AssembledCardRegistry';
import {ICard} from '@/server/cards/ICard';
import {IProjectCard} from '@/server/cards/IProjectCard';
import {CardAction, IPlayer} from '@/server/IPlayer';
import {PartyHooks} from '@/server/turmoil/parties/PartyHooks';

function triggerCount(player: IPlayer, card: IProjectCard, trigger: RebateTrigger): number {
  const event = card.type === CardType.EVENT;
  if (typeof trigger !== 'string') {
    if ('each' in trigger) {
      // Neil and Detective TV Series count the printed tags directly.
      if (trigger.printedOnly) {
        return card.tags.filter((tag) => trigger.each.includes(tag)).length;
      }
      return player.tags.cardTagCount(card, trigger.each);
    }
    if ('event' in trigger) {
      return Number(event && card.tags.includes(trigger.event));
    }
    if (trigger.once === Tag.INFRASTRUCTURE) {
      return Number(player.tags.cardHasTag(card, trigger.once));
    }
    return Number(trigger.once === Tag.EVENT ? event : card.tags.includes(trigger.once));
  }

  switch (trigger) {
  case 'base20':
    return Number(card.cost >= 20);
  case 'noTags':
  case 'oneTag': {
    const count = card.tags.filter((tag) => tag !== Tag.WILD).length + Number(event);
    return Number(count === (trigger === 'noTags' ? 0 : 1));
  }
  case 'twoTags':
    return Number(card.tags.length + Number(event) >= 2);
  case 'positiveVP': {
    const vp = card.metadata.victoryPoints;
    return Number(vp !== undefined && (typeof vp === 'number' ? vp : vp.points) > 0);
  }
  case 'nonNegativeVP':
    return Number(card.metadata.victoryPoints !== undefined && card.getVictoryPoints(player) >= 0);
  case 'corporationTag':
    return Number(card.tags.some((tag) => player.pickedCorporationCard?.tags.includes(tag)));
  case 'assembled':
    return Number(isAssembledCardName(card.name));
  }
}

/** Returns only the acting player's automatic stock gains, without executing any play hooks. */
export function projectRebates(player: IPlayer, card: IProjectCard, action: CardAction = 'add'): Array<ProjectRebate> {
  const rebates: Array<ProjectRebate> = [];
  if (action === 'double-down' || card.type === CardType.PROXY) {
    return rebates;
  }
  function gain(source: CardName | PartyName, resource: Resource, amount: number) {
    if (amount > 0) {
      rebates.push({source, resources: [{resource, amount}]});
    }
  }

  function ownEffects(effect: ICard) {
    for (const {trigger, resources} of rebateRules(effect.name, effect.resourceCount)) {
      const count = triggerCount(player, card, trigger);
      if (count > 0) {
        rebates.push({source: effect.name, resources: resources.map(({resource, amount}) => ({resource, amount: amount * count}))});
      }
    }
    const dynamic = effect.getRebatesOnCardPlayed?.(player, card);
    if (dynamic?.length) {
      rebates.push({source: effect.name, resources: dynamic});
    }
    if (effect.getPlantsOnCardPlayed) {
      gain(effect.name, Resource.PLANTS, effect.getPlantsOnCardPlayed(player, card));
    }
  }

  for (const effect of player.playedCards) {
    if (action !== 'discard' || effect !== card) {
      ownEffects(effect);
    }
  }
  // The new project is already on the tableau when the engine dispatches onCardPlayed.
  if (action === 'add') {
    ownEffects(card);
  }

  // Splice also pays the active player, unless they can choose a microbe instead.
  if (card.resourceType !== CardResource.MICROBE) {
    const microbes = player.tags.cardTagCount(card, Tag.MICROBE);
    if (microbes > 0) {
      for (const owner of player.game.players) {
        for (const source of [CardName.SPLICE, CardName.SPLICE_REBALANCED]) {
          if (owner.playedCards.has(source)) {
            gain(source, Resource.MEGACREDITS, 2 * microbes);
          }
        }
      }
    }
  }

  if (!player.game.turmoil) {
    return rebates;
  }
  const moreParties = player.game.gameOptions.expansions.moreParties;
  if (PartyHooks.shouldApplyPolicy(player, PartyName.MARS, moreParties ? 'mp03' : 'mp02') &&
      (card.tags.includes(Tag.BUILDING) || (moreParties && card.tags.includes(Tag.MARS)))) {
    gain(PartyName.MARS, Resource.MEGACREDITS, 2);
  }
  if (PartyHooks.shouldApplyPolicy(player, PartyName.GREENS, 'gp03')) {
    const count = card.tags.filter((tag) => tag === Tag.ANIMAL || tag === Tag.PLANT || tag === Tag.MICROBE).length;
    if (!moreParties) {
      gain(PartyName.GREENS, Resource.MEGACREDITS, count * 2);
    } else if (card.resourceType !== CardResource.ANIMAL && card.resourceType !== CardResource.MICROBE) {
      gain(PartyName.GREENS, Resource.PLANTS, count);
    }
  }
  if (PartyHooks.shouldApplyPolicy(player, PartyName.CENTRISTS, 'cenp03')) {
    const prior = new Set(player.playedCards.asArray().flatMap((played) => played === card ? [] : played.tags));
    if (card.tags.some((tag) => tag !== Tag.WILD && tag !== Tag.CLONE && !prior.has(tag))) {
      gain(PartyName.CENTRISTS, Resource.MEGACREDITS, 4);
    }
  }
  if (PartyHooks.shouldApplyPolicy(player, PartyName.POPULISTS, 'popp01') && typeof card.metadata.victoryPoints === 'number') {
    gain(PartyName.POPULISTS, Resource.MEGACREDITS, 2 * card.metadata.victoryPoints);
  }
  return rebates;
}
