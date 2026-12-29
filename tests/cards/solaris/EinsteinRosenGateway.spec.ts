import {expect} from 'chai';
import {Huan} from '../../../src/server/cards/ceos/Huan';
import {EinsteinRosenGateway} from '../../../src/server/cards/solaris/EinsteinRosenGateway';
import {Ganymede} from '../../../src/server/colonies/Ganymede';
import {SelectColony} from '../../../src/server/inputs/SelectColony';
import {ColonyName} from '../../../src/common/colonies/ColonyName';
import {IGame} from '../../../src/server/IGame';
import {IColony} from '../../../src/server/colonies/IColony';
import {TestPlayer} from '../../TestPlayer';
import {testGame} from '../../TestGame';
import {forceGenerationEnd} from '../../TestingUtils';
import {cast} from '../../../src/common/utils/utils';

describe('EinsteinRosenGateway', () => {
  let card: EinsteinRosenGateway;
  let player: TestPlayer;
  let game: IGame;
  let ganymede: IColony;

  beforeEach(() => {
    card = new EinsteinRosenGateway();
    [game, player] = testGame(1, {
      coloniesExtension: true,
      customColoniesList: [
        ColonyName.GANYMEDE,
        ColonyName.TRITON,
        ColonyName.CERES,
        ColonyName.LEAVITT,
      ],
    });
    ganymede = game.colonies.find((colony) => colony.name === ColonyName.GANYMEDE)!;
  });

  it('cannot play with fewer than 3 colonies', () => {
    expect(card.canPlay(player)).is.false;
  });

  it('can play with 3 colonies', () => {
    for (const colony of game.colonies) {
      colony.addColony(player);
    }
    expect(card.canPlay(player)).is.true;
  });

  it('cannot act during a trade embargo', () => {
    game.tradeEmbargo = true;
    expect(card.canAct(player)).is.false;
  });

  it('respects Huan only for opponents and only in the following generation', () => {
    const [duel, owner, opponent] = testGame(2, {expansions: {colonies: true}});
    duel.colonies = [new Ganymede()];
    const huan = new Huan();
    owner.playedCards.push(huan);
    opponent.playedCards.push(card);

    huan.action(owner);
    expect(opponent.getPlayableActionCards()).to.include(card);

    forceGenerationEnd(duel);
    expect(opponent.getPlayableActionCards()).not.to.include(card);
    expect(card.canAct(owner)).is.true;

    forceGenerationEnd(duel);
    expect(opponent.getPlayableActionCards()).to.include(card);
  });

  it('cannot act when all destinations are occupied', () => {
    for (const colony of game.colonies) {
      colony.visitors.push(player.id);
    }
    expect(card.canAct(player)).is.false;
  });

  it('trades with a colony for free, without needing an available trade fleet', () => {
    // Use up the player's only trade fleet elsewhere first, to prove this action doesn't
    // require one to be free (matching how Huygens Observatory's free trade works).
    player.colonies.usedTradeFleets = player.colonies.getFleetSize();
    expect(player.colonies.canTrade()).is.false;

    expect(card.canAct(player)).is.true;

    const action = card.action(player);
    const selectColony = cast(action, SelectColony);
    selectColony.cb(ganymede);

    expect(ganymede.visitors).deep.eq([player.id]);
  });

  it('scores 3 VP per Galactic tag owned, including this', () => {
    player.tagsForTest = {galactic: 4};
    expect(card.getVictoryPoints(player)).eq(15);
  });
});
