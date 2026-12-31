import {forcePartiesInPlay, setRulingParty} from '../../TestingUtils';
import {PartyName} from '../../../src/common/turmoil/PartyName';
import {expect} from 'chai';
import {IGame} from '../../../src/server/IGame';
import {testGame} from '../../TestGame';
import {MoonData} from '../../../src/server/moon/MoonData';
import {MoonExpansion} from '../../../src/server/moon/MoonExpansion';
import {TestPlayer} from '../../TestPlayer';
import {MiningRobotsManufCenter} from '../../../src/server/cards/moon/MiningRobotsManufCenter';

describe('MiningRobotsManufCenter', () => {
  let game: IGame;
  let player: TestPlayer;
  let moonData: MoonData;
  let card: MiningRobotsManufCenter;

  let restoreParties: () => void;

  afterEach(() => restoreParties());

  beforeEach(() => {
    restoreParties = forcePartiesInPlay(PartyName.MARS, PartyName.TRANSHUMANISTS);
    [game, player] = testGame(1, {expansions: {moon: true, turmoil: true, moreParties: true}});
    moonData = MoonExpansion.moonData(game);
    card = new MiningRobotsManufCenter();
    setRulingParty(player.game, PartyName.TRANSHUMANISTS);
  });

  it('requires Transhumanists or two delegates there', () => {
    player.megaCredits = card.cost;
    setRulingParty(player.game, PartyName.MARS);
    expect(card.canPlay(player)).is.false;
    const party = player.game.turmoil!.getPartyByName(PartyName.TRANSHUMANISTS);
    party.delegates.add(player);
    expect(card.canPlay(player)).is.false;
    party.delegates.add(player);
    expect(card.canPlay(player)).is.true;
  });

  it('play', () => {
    player.titanium = 3;
    expect(player.terraformRating).eq(14);
    expect(moonData.miningRate).eq(0);

    card.play(player);

    expect(player.titanium).eq(3);
    expect(player.terraformRating).eq(16);
    expect(moonData.miningRate).eq(2);
  });
});

