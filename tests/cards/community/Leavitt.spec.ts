import {expect} from 'chai';
import {Payment} from '@/common/inputs/Payment';
import {SelectPayment} from '@/server/inputs/SelectPayment';
import {Leavitt} from '../../../src/server/cards/community/Leavitt';
import {Vitor} from '../../../src/server/cards/prelude/Vitor';
import {SelfReplicatingRobots} from '../../../src/server/cards/promo/SelfReplicatingRobots';
import {Game} from '../../../src/server/Game';
import {IGame} from '../../../src/server/IGame';
import {TestPlayer} from '../../TestPlayer';
import {Tag} from '../../../src/common/cards/Tag';
import {formatMessage, runAllActions} from '../../TestingUtils';
import {SelectCard} from '../../../src/server/inputs/SelectCard';
import {testGame} from '../../TestGame';
import {VenusianAnimals} from '../../../src/server/cards/venusNext/VenusianAnimals';
import {cast} from '../../../src/common/utils/utils';
import {GiveColonyBonus} from '../../../src/server/deferredActions/GiveColonyBonus';

describe('Leavitt', () => {
  let leavitt: Leavitt;
  let player: TestPlayer;
  let player2: TestPlayer;
  let game: IGame;

  beforeEach(() => {
    leavitt = new Leavitt();
    [game, player, player2] = testGame(2, {expansions: {colonies: true}});
    game.colonies.push(leavitt);
  });

  it('Should build', () => {
    expect(player.tags.count(Tag.SCIENCE)).to.eq(0);
    leavitt.addColony(player);
    expect(player.tags.count(Tag.SCIENCE)).to.eq(1);
    leavitt.addColony(player);
    expect(player.tags.count(Tag.SCIENCE)).to.eq(2);
  });

  it('Science tag bonus should survive deserialization', () => {
    expect(player.tags.count(Tag.SCIENCE)).to.eq(0);
    leavitt.addColony(player);
    expect(player.tags.count(Tag.SCIENCE)).to.eq(1);
    leavitt.addColony(player);
    expect(player.tags.count(Tag.SCIENCE)).to.eq(2);

    const serialized = game.serialize();
    const newGame = Game.deserialize(serialized);
    const newPlayer = newGame.getPlayerById(player.id);
    expect(newPlayer.tags.count(Tag.SCIENCE)).to.eq(2);
  });

  it('Should trade + bonus', () => {
    leavitt.addColony(player2);
    leavitt.trackPosition = 4;
    leavitt.trade(player);
    player.megaCredits = 5;
    player2.megaCredits = 5;
    runAllActions(game);
    const selectCard = cast(player.popWaitingFor(), SelectCard);

    expect(selectCard.cards).has.length(5);

    selectCard.cb([selectCard.cards[0]]);

    expect(player.cardsInHand).deep.eq([selectCard.cards[0]]);

    runAllActions(game);

    const selectCard2 = cast(player2.getWaitingFor(), SelectCard);

    expect(selectCard2.cards).has.length(1);
    expect(selectCard2.config.max).eq(1);

    player2.process({type: 'card', cards: [selectCard2.cards[0].name]});

    expect(player2.megaCredits).eq(2);
    expect(player.megaCredits).eq(5);
    expect(player2.cardsInHand).deep.eq([selectCard2.cards[0]]);
  });

  it('does not charge again when the same purchase is retried after a save error', () => {
    leavitt.addColony(player2);
    player2.megaCredits = 10;
    leavitt.trade(player);
    game.save = () => {
      throw new Error('Game state changed; reload before saving.');
    };
    game.drainQueue(() => game.save());
    const trade = cast(player.getWaitingFor(), SelectCard);
    player.process({type: 'card', cards: [trade.cards[0].name]});
    const offer = cast(player2.getWaitingFor(), SelectCard);
    const card = offer.cards[0];
    const buy = () => player2.process({type: 'card', cards: [card.name]});

    expect(buy).to.throw('Game state changed; reload before saving.');
    expect(player2.megaCredits).eq(7);
    expect(buy).to.throw('Not waiting for anything');
    expect(player2.megaCredits).eq(7);
    expect(player2.cardsInHand).deep.eq([card]);
    expect(player2.getWaitingFor()).is.undefined;
  });

  it('resolves payment before the same owner gets a second offer', () => {
    leavitt.addColony(player);
    leavitt.addColony(player);
    leavitt.addColony(player2);
    player.canUseHeatAsMegaCredits = true;
    player.heat = 3;
    player2.megaCredits = 3;
    leavitt.trade(player2);
    let completed = 0;
    game.drainQueue(() => completed++);
    expect(player.getWaitingFor()).is.undefined;
    const trade = cast(player2.getWaitingFor(), SelectCard);
    player2.process({type: 'card', cards: [trade.cards[0].name]});
    const offer = cast(player.getWaitingFor(), SelectCard);
    cast(player2.getWaitingFor(), SelectCard);
    player.process({type: 'card', cards: [offer.cards[0].name]});
    cast(player.getWaitingFor(), SelectPayment);
    player2.process({type: 'card', cards: []});
    expect(completed).eq(0);
    player.process({type: 'payment', payment: Payment.of({heat: 3})});
    expect(player.cardsInHand).deep.eq([offer.cards[0]]);
    expect(cast(player.getWaitingFor(), SelectCard).config.max).eq(0);
    expect(completed).eq(0);
    player.process({type: 'card', cards: []});
    expect(completed).eq(1);
  });

  it('Should trade + bonus, player cannot afford bonus', () => {
    leavitt.addColony(player2);
    leavitt.trackPosition = 4;
    leavitt.trade(player);
    player.megaCredits = 5;
    player2.megaCredits = 1;
    runAllActions(game);
    const selectCard = cast(player.popWaitingFor(), SelectCard);

    expect(selectCard.cards).has.length(5);

    selectCard.cb([selectCard.cards[0]]);

    expect(player.cardsInHand).deep.eq([selectCard.cards[0]]);

    runAllActions(game);

    const selectCard2 = cast(player2.popWaitingFor(), SelectCard);

    expect(selectCard2.cards).has.length(1);
    expect(selectCard2.config.max).eq(0);

    expect(() => selectCard2.cb([selectCard2.cards[0]])).to.throw(/Selected too many cards/);

    selectCard2.cb([]);

    runAllActions(game);

    expect(player2.megaCredits).eq(1);
    expect(player.megaCredits).eq(5);
    expect(player2.cardsInHand).is.empty;
  });

  it('Colony bonus: revealed card stays private when player does not buy', () => {
    leavitt.addColony(player);
    player.megaCredits = 10;
    game.gameLog = [];

    leavitt.giveColonyBonus(player);
    runAllActions(game);

    const selectCard = cast(player.popWaitingFor(), SelectCard);
    expect(selectCard.cards).has.length(1);

    // Player declines to buy.
    selectCard.cb([]);
    runAllActions(game);

    expect(player.cardsInHand).is.empty;

    // The revealed card is visible to the owner, but not to other players.
    const publicMessages = game.gameLog.filter((entry) => entry.playerId === undefined);
    expect(publicMessages.some((msg) => formatMessage(msg).match(/blue revealed /))).is.false;
    const privateMessages = game.gameLog.filter((entry) => entry.playerId === player.id).map(formatMessage);
    expect(privateMessages.some((msg) => msg.includes('You were offered ' + selectCard.cards[0].name))).is.true;
  });

  it('does not duplicate a bonus when the deferred action is executed twice', () => {
    leavitt.addColony(player);
    const bonus = new GiveColonyBonus(player, leavitt);

    bonus.execute();
    bonus.execute();

    const selectCard = cast(player.getWaitingFor(), SelectCard);
    expect(selectCard.cards).has.length(1);
  });

  it('Leavitt is compatible with Vitor', () => {
    // This test verifies that a regression doesn't reoccur.
    // Merely completing these is sufficient because
    // it doesn't throw an Error.
    player.playedCards.push(new Vitor());
    expect(player.tags.count(Tag.SCIENCE)).to.eq(0);
    leavitt.addColony(player);
    expect(player.tags.count(Tag.SCIENCE)).to.eq(1);
  });

  it('Leavitt is compatible with Self-Replicating Robots #6664', () => {
    // This test verifies that a regression doesn't reoccur.
    // it doesn't throw an Error.
    player.playedCards.push(new SelfReplicatingRobots());
    expect(player.tags.count(Tag.SCIENCE)).to.eq(0);
    leavitt.addColony(player);
    expect(player.tags.count(Tag.SCIENCE)).to.eq(1);
  });

  // #6349
  it('Leavitt is compatible with Venusian Animals', () => {
    const venusianAnimals = new VenusianAnimals();
    player.playedCards.push(venusianAnimals);

    expect(venusianAnimals.resourceCount).eq(0);

    leavitt.addColony(player);

    expect(venusianAnimals.resourceCount).eq(1);
  });
});
