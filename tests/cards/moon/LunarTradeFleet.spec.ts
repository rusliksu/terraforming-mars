import {SelectColony} from '../../../src/server/inputs/SelectColony';
import {cast} from '../../../src/common/utils/utils';
import {runAllActions} from '../../TestingUtils';
import {expect} from 'chai';
import {IGame} from '../../../src/server/IGame';
import {testGame} from '../../TestGame';
import {LunarTradeFleet} from '../../../src/server/cards/moon/LunarTradeFleet';
import {MoonData} from '../../../src/server/moon/MoonData';
import {MoonExpansion} from '../../../src/server/moon/MoonExpansion';
import {TestPlayer} from '../../TestPlayer';

describe('LunarTradeFleet', () => {
  let game: IGame;
  let player: TestPlayer;
  let card: LunarTradeFleet;
  let moonData: MoonData;

  beforeEach(() => {
    [game, player] = testGame(1, {expansions: {moon: true, colonies: true}});
    card = new LunarTradeFleet();
    moonData = MoonExpansion.moonData(game);
  });

  it('can play', () => {
    player.cardsInHand = [card];
    player.megaCredits = card.cost;

    player.production.override({titanium: 2});
    expect(player.getPlayableCards()).does.include(card);

    player.production.override({titanium: 1});
    expect(player.getPlayableCards()).does.not.include(card);
  });

  it('play', () => {
    player.production.override({megacredits: 0});
    expect(player.terraformRating).eq(14);
    moonData.logisticRate = 0;

    card.play(player);

    expect(player.production.megacredits).eq(0);
    runAllActions(game);
    const choice = cast(player.getWaitingFor(), SelectColony);
    const colony = choice.colonies[0];
    choice.cb(colony);
    expect(colony.colonies).to.include(player.id);
    expect(moonData.logisticRate).eq(1);
    expect(player.terraformRating).eq(15);
  });
});

