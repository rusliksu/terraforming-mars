import {PublicPlayerModel} from '@/common/models/PlayerModel';
import {CardName} from '@/common/cards/CardName';
import {ConditionalDiscountModel} from '@/common/models/ConditionalDiscountModel';

export type DiscountSource = {source: CardName; amount: number; appliesTo: string};

const CONDITION_LABELS: Record<ConditionalDiscountModel['condition'], string> = {
  requirements: 'cards with requirements',
  spaceWithoutPlanetaryTags: 'space cards without planetary tags',
};

/** Formats the server's public discounts independently of the player's hand. */
export function getConditionalDiscounts(player: PublicPlayerModel): Array<DiscountSource> {
  return (player.conditionalDiscounts ?? []).map(({source, amount, condition}) => ({
    source, amount, appliesTo: CONDITION_LABELS[condition],
  }));
}
