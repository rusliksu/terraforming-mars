import {CardName} from '@/common/cards/CardName';
import {Tag} from '@/common/cards/Tag';
import {ColonyBenefit} from '@/common/colonies/ColonyBenefit';
import {ProjectOutcome} from '@/common/models/CardModel';
import {IColony} from '@/server/colonies/IColony';
import {AddResourcesToCard} from '@/server/deferredActions/AddResourcesToCard';
import {ProjectEffects} from './ProjectEffects';
import {tokenGain} from './projectTokens';
import {productionOption, trackOption} from './projectChoices';

function buildBonus(effects: ProjectEffects, colony: IColony, forced: boolean): ProjectOutcome {
  const {player} = effects;
  const {build, cardResource} = colony.metadata;
  const {resource} = build;
  const label = colony.name;
  const amount = build.quantity[colony.colonies.length];
  switch (build.type) {
  case ColonyBenefit.GAIN_PRODUCTION:
    if (resource) {
      if (forced) {
        effects.production(resource, amount);
        break;
      }
      return productionOption(effects, [{resource, amount, production: true}], label);
    }
    break;
  case ColonyBenefit.GAIN_RESOURCES:
    if (resource) {
      return {label, amounts: [{resource, amount, source: forced ? label : undefined}]};
    }
    break;
  case ColonyBenefit.ADD_RESOURCES_TO_CARD: {
    const targets = new AddResourcesToCard(player, cardResource, {count: amount}).getCards();
    if (cardResource && targets.length) {
      const target = targets.length === 1 ? targets[0].name : undefined;
      if (forced) {
        tokenGain(effects, cardResource, amount, target);
      } else {
        return {label, ...effects.tokenOption(cardResource, amount, target)};
      }
    }
    break;
  }
  case ColonyBenefit.DRAW_CARDS:
  case ColonyBenefit.DRAW_EARTH_CARD:
    return {label, amounts: [{resource: 'cards', amount}]};
  case ColonyBenefit.PLACE_OCEAN_TILE:
    return {label, amounts: trackOption(effects, {oceans: 1})};
  case ColonyBenefit.INCREASE_VENUS_SCALE:
    return {label, amounts: trackOption(effects, {venus: amount})};
  case ColonyBenefit.GAIN_TR:
    return {label, amounts: trackOption(effects, {tr: amount})};
  case ColonyBenefit.GAIN_VP:
    if (player.game.gameOptions.showVP !== 'none') {
      if (!forced) {
        return {label, amounts: [{resource: 'vp', amount}]};
      }
      effects.record({kind: 'cardVp', amount, source: label});
    }
    break;
  case ColonyBenefit.GAIN_SCIENCE_TAG:
  case ColonyBenefit.GAIN_SCIENCE_TAGS_AND_CLONE_TAG:
    if (forced) {
      const count = build.type === ColonyBenefit.GAIN_SCIENCE_TAG ? 1 : 2;
      effects.record({kind: 'tag', tag: Tag.SCIENCE, amount: count, before: player.tags.count(Tag.SCIENCE, 'raw')});
      break;
    }
    return {label, description: build.description, amounts: []};
  case ColonyBenefit.GAIN_INFLUENCE:
    if (player.game.turmoil) {
      if (forced) {
        effects.record({kind: 'influence', before: player.game.turmoil.getInfluence(player), amount: 1});
      } else {
        return {label, description: build.description, amounts: []};
      }
    }
    break;
  case ColonyBenefit.COPY_TRADE:
  case ColonyBenefit.PLACE_HAZARD_TILE:
    return {label, description: build.description, amounts: []};
  }
  return {label, amounts: []};
}

/** The colony count and the on-build reactions are known before choosing the destination. */
export function projectColonies(effects: ProjectEffects) {
  const {player, card} = effects;
  const count = effects.board.find((item) => item.kind === 'colonies')?.amount ?? 0;
  if (count < 1 || player.isMarsBot) {
    return;
  }
  const penalty = card.name === CardName.MINORITY_REFUGE || card.name === CardName.PIONEER_SETTLEMENT;
  const colonies = player.colonies.getPlayableColonies(card.behavior?.colonies?.buildColony?.allowDuplicates, 0, penalty ? 2 : 0);
  const forced = colonies.length === 1;
  const options = colonies.map((colony) => buildBonus(effects, colony, forced));
  effects.choose('Build Colony bonus', options);
}
