import {expect} from 'chai';
import {testGame} from '../../TestGame';
import {TestPlayer} from '../../TestPlayer';
import {LTFPrivileges} from '../../../src/server/cards/moon/LTFPrivileges';
import {CardName} from '../../../src/common/cards/CardName';
import {DeepLunarMining} from '../../../src/server/cards/moon/DeepLunarMining';

describe('LTFPrivileges', () => {
  let player: TestPlayer;
  let card: LTFPrivileges;

  beforeEach(() => {
    [/* game */, player] = testGame(1, {expansions: {moon: true}});
    card = new LTFPrivileges();
  });


  it('effect', () => {
    player.titanium = 1;
    player.megaCredits = 1000;

    const mine = new DeepLunarMining();
    player.cardsInHand = [mine];
    expect(player.getPlayableCards().map((card) => card.name)).deep.eq([CardName.DEEP_LUNAR_MINING]);

    player.titanium = 0;
    expect(player.getPlayableCards().map((card) => card.name)).is.empty;

    player.playedCards.push(card);
    expect(player.getPlayableCards().map((card) => card.name)).deep.eq([CardName.DEEP_LUNAR_MINING]);
  });
});

