import {expect} from 'chai';
import {DiscardCards} from '../../src/server/deferredActions/DiscardCards';
import {SelectCard} from '../../src/server/inputs/SelectCard';
import {formatMessage, runAllActions} from '../TestingUtils';
import {testGame} from '../TestGame';
import {cast} from '@/common/utils/utils';

describe('DiscardCards', () => {
  it('logs an automatic discard', () => {
    const [game, player] = testGame(1);
    const card = game.projectDeck.drawOrThrow(game);
    player.cardsInHand.push(card);
    game.defer(new DiscardCards(player, 1, 1));
    runAllActions(game);
    expect(player.cardsInHand).is.empty;
    const messages = game.gameLog.filter((entry) => entry.playerId === player.id).map(formatMessage);
    expect(messages.some((message) => message.includes(`discarded ${card.name}`))).is.true;
  });

  it('logs the selected card discard', () => {
    const [game, player] = testGame(1);
    const first = game.projectDeck.drawOrThrow(game);
    const second = game.projectDeck.drawOrThrow(game);
    player.cardsInHand.push(first, second);
    game.defer(new DiscardCards(player, 1, 1));
    runAllActions(game);
    const selectCard = cast(player.popWaitingFor(), SelectCard);
    selectCard.cb([first]);
    runAllActions(game);
    const messages = game.gameLog.filter((entry) => entry.playerId === player.id).map(formatMessage);
    expect(messages.some((message) => message.includes(`discarded ${first.name}`))).is.true;
    expect(messages.some((message) => message.includes(`discarded ${second.name}`))).is.false;
    expect(player.cardsInHand).deep.eq([second]);
  });
});
