import {NEUTRAL_COLONY_OWNER} from '../../../src/common/Types';
import {expect} from 'chai';
import {testGame} from '../../TestGame';
import {SpacePirates} from '../../../src/server/cards/idesofmars/SpacePirates';
import {ColonyName} from '../../../src/common/colonies/ColonyName';
import {IGame} from '../../../src/server/IGame';
import {TestPlayer} from '../../TestPlayer';
import {Colony} from '../../../src/server/colonies/Colony';
import {ColonyBenefit} from '../../../src/common/colonies/ColonyBenefit';
import {Resource} from '../../../src/common/Resource';
import {runAllActions} from '../../TestingUtils';
import {SelectColony} from '../../../src/server/inputs/SelectColony';
import {cast} from '../../../src/common/utils/utils';

/** A simple fixed-payout colony, patterned after CoordinatedRaid/SmugglingOperations' test colony. */
class TestColony extends Colony {
  constructor() {
    super({
      name: 'TestColony' as ColonyName,
      build: {
        description: '',
        type: ColonyBenefit.GAIN_RESOURCES,
        quantity: [3, 3, 3],
        resource: Resource.TITANIUM,
      },
      trade: {
        description: '',
        type: ColonyBenefit.GAIN_RESOURCES,
        quantity: [4, 5, 6, 7, 8, 9, 10],
        resource: Resource.MEGACREDITS,
      },
      colony: {
        description: '',
        type: ColonyBenefit.GAIN_RESOURCES,
        quantity: 7,
        resource: Resource.STEEL,
      }});
  }
}

describe('SpacePirates', () => {
  let card: SpacePirates;
  let player: TestPlayer;
  let game: IGame;

  beforeEach(() => {
    card = new SpacePirates();
    // 2 players, not 1: a solo game with the Colonies expansion queues its own
    // "remove a colony" setup step (Game.gotoInitialResearchPhase), which would otherwise get
    // in the way of driving this card's own trade flow below.
    [game, player] = testGame(2, {
      coloniesExtension: true,
      customColoniesList: [
        ColonyName.PLUTO,
        ColonyName.TRITON,
        ColonyName.CALLISTO,
        ColonyName.ENCELADUS,
        ColonyName.LUNA,
      ],
    });
    game.colonies = [game.colonies[0], new TestColony()];
  });

  it('cannot play without the Colonies expansion', () => {
    const [, playerWithoutColonies] = testGame(1, {coloniesExtension: false});
    expect(card.canPlay(playerWithoutColonies)).is.false;
  });

  it('cannot play with no tradeable colonies', () => {
    game.colonies = [];
    expect(card.canPlay(player)).is.false;
  });

  it('can play when a colony is tradeable, even with no fleets available', () => {
    player.colonies.setFleetSize(0);
    expect(card.canPlay(player)).is.true;
  });

  it('uses a free, neutral fleet until production even without personal fleets', () => {
    player.colonies.setFleetSize(0);
    const colony = game.colonies[1];
    cast(card.play(player), SelectColony).cb(colony);
    runAllActions(game);
    expect(colony.visitors).deep.eq([NEUTRAL_COLONY_OWNER]);
    expect(player.megaCredits).eq(5);
    expect(player.steel).eq(0);
    expect(player.colonies.usedTradeFleets).eq(0);
    expect(player.colonies.getFleetSize()).eq(0);
    card.onProductionPhase(player);
    expect(colony.visitors).to.be.empty;
    expect(player.colonies.getFleetSize()).eq(0);
  });

  it('gives the raider every settled colony bonus and no one else anything', () => {
    const colony = game.colonies[1];
    const other = game.players[1];
    colony.colonies.push(player.id, other.id);
    colony.trackPosition = 3;
    cast(card.play(player), SelectColony).cb(colony);
    runAllActions(game);
    expect(player.megaCredits).eq(7);
    expect(player.steel).eq(14);
    expect(other.steel).eq(0);
    expect(colony.trackPosition).eq(2);
  });

  it('returns a personal fleet only for an older saved game, exactly once', () => {
    player.colonies.setFleetSize(2); // the default 1 plus the 1 this card granted
    card.data = true;

    card.onProductionPhase(player);
    expect(player.colonies.getFleetSize()).to.eq(1);
    expect(card.data).is.false;

    // A second call (e.g. because Game.ts's end-of-generation resolution loop runs more than
    // once) must not remove a second fleet.
    player.colonies.setFleetSize(5);
    card.onProductionPhase(player);
    expect(player.colonies.getFleetSize()).to.eq(5);
  });
});
