import {CardModel} from '@/common/models/CardModel';
import {CardType} from '@/common/cards/CardType';
import {PublicPlayerModel} from '@/common/models/PlayerModel';
import {getClientCard} from '@/client/cards/CustomCardAdapter';
import {isActiveCard} from '@/client/cards/CardModelMetadata';

export function getCardsByType(inCards: ReadonlyArray<CardModel>, cardTypes: ReadonlyArray<CardType>): ReadonlyArray<CardModel> {
  const outCards = inCards.filter((inCard) => {
    const outCard = getClientCard(inCard);
    const type = outCard?.type ?? inCard.customCard?.type;
    return type !== undefined && cardTypes.includes(type);
  });
  return outCards.reverse();
}

export function isCardActivated(card: CardModel, player: PublicPlayerModel): boolean {
  return player.actionsThisGeneration.includes(card.name) || (card.isDisabled === true);
}

/** Groups played cards in table order, with each prelude in its matching filter. */
export function getPlayedCardGroups(tableau: ReadonlyArray<CardModel>) {
  return {
    active: getCardsByType(tableau, [CardType.ACTIVE, CardType.PRELUDE]).filter(isActiveCard),
    automated: getCardsByType(tableau, [CardType.AUTOMATED, CardType.PRELUDE]).filter((card) => !isActiveCard(card)),
    events: getCardsByType(tableau, [CardType.EVENT]),
    corporations: getCardsByType(tableau, [CardType.CORPORATION]),
    ceos: getCardsByType(tableau, [CardType.CEO]),
  };
}
