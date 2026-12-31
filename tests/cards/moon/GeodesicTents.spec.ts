import {forcePartiesInPlay, setRulingParty} from '../../TestingUtils';
import {PartyName} from '../../../src/common/turmoil/PartyName';
import {expect} from 'chai';
import {testGame} from '../../TestGame';
import {TestPlayer} from '../../TestPlayer';
import {GeodesicTents} from '../../../src/server/cards/moon/GeodesicTents';
import {PlaceMoonHabitatTile} from '../../../src/server/moon/PlaceMoonHabitatTile';

describe('GeodesicTents', () => {
  let player: TestPlayer;
  let card: GeodesicTents;

  let restoreParties: () => void;

  afterEach(() => restoreParties());

  beforeEach(() => {
    restoreParties = forcePartiesInPlay(PartyName.MARS, PartyName.SPOME);
    [/* game */, player] = testGame(1, {expansions: {moon: true, turmoil: true, moreParties: true}});
    card = new GeodesicTents();
    setRulingParty(player.game, PartyName.SPOME);
  });

  it('requires Spome or two delegates there', () => {
    player.megaCredits = card.cost;
    player.production.override({energy: 1});
    setRulingParty(player.game, PartyName.MARS);
    expect(card.canPlay(player)).is.false;
    const party = player.game.turmoil!.getPartyByName(PartyName.SPOME);
    party.delegates.add(player);
    expect(card.canPlay(player)).is.false;
    party.delegates.add(player);
    expect(card.canPlay(player)).is.true;
    player.production.override({energy: 0});
    expect(card.canPlay(player)).is.false;
  });

  it('play', () => {
    player.titanium = 1;
    player.production.override({energy: 1});

    card.play(player);

    expect(player.titanium).eq(1);
    expect(player.production.energy).eq(0);
    expect(player.production.plants).eq(1);

    expect(player.game.deferredActions.peek()!).is.instanceOf(PlaceMoonHabitatTile);
  });
});

