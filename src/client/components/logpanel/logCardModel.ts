import {CardName} from '@/common/cards/CardName';
import {CardModel} from '@/common/models/CardModel';
import {PublicPlayerModel} from '@/common/models/PlayerModel';

// Card from a log line with what currently lies on it (resources, Self-Replicating Robots),
// so the display matches the game state (CardPanel, LogCardsZoom)

function isSelfReplicatingRobotsCard(name: CardName, players: ReadonlyArray<PublicPlayerModel>): boolean {
  return players.some((player) => player.selfReplicatingRobotsCards.some((card) => card.name === name));
}

function findCard(name: CardName, players: ReadonlyArray<PublicPlayerModel>): CardModel | undefined {
  for (const player of players) {
    const playedCard = player.tableau.find((card) => card.name === name) ??
      player.selfReplicatingRobotsCards.find((card) => card.name === name);
    if (playedCard !== undefined) {
      return playedCard;
    }
  }
  return undefined;
}

export function logCardModel(name: CardName, players: ReadonlyArray<PublicPlayerModel>): CardModel {
  const card = findCard(name, players);
  return {
    name,
    isSelfReplicatingRobotsCard: isSelfReplicatingRobotsCard(name, players),
    resources: card?.resources,
    ...(card?.currentVictoryPoints !== undefined ? {currentVictoryPoints: card.currentVictoryPoints} : {}),
  };
}
