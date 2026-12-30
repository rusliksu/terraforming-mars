import {forcePartiesInPlay, setRulingParty} from '../../TestingUtils';
import {PartyName} from '../../../src/common/turmoil/PartyName';
import {expect} from 'chai';
import {testGame} from '../../TestGame';
import {TestPlayer} from '../../TestPlayer';
import {OrbitalPowerGrid} from '../../../src/server/cards/moon/OrbitalPowerGrid';
import {TileType} from '../../../src/common/TileType';
import {SpaceType} from '../../../src/common/boards/SpaceType';

describe('OrbitalPowerGrid', () => {
  let player: TestPlayer;
  let card: OrbitalPowerGrid;

  let restoreParties: () => void;

  afterEach(() => restoreParties());

  beforeEach(() => {
    restoreParties = forcePartiesInPlay(PartyName.MARS, PartyName.EMPOWER);
    [/* game */, player] = testGame(1, {expansions: {moon: true, turmoil: true, moreParties: true}});
    card = new OrbitalPowerGrid();
    setRulingParty(player.game, PartyName.EMPOWER);
  });

  it('requires Empower or two delegates there', () => {
    player.megaCredits = card.cost;
    setRulingParty(player.game, PartyName.MARS);
    expect(card.canPlay(player)).is.false;
    const party = player.game.turmoil!.getPartyByName(PartyName.EMPOWER);
    party.delegates.add(player);
    expect(card.canPlay(player)).is.false;
    party.delegates.add(player);
    expect(card.canPlay(player)).is.true;
  });

  it('play', () => {
    expect(player.production.energy).eq(0);

    const colonySpaces = player.game.board.spaces.filter((s) => s.spaceType === SpaceType.COLONY);
    colonySpaces[0].tile = {tileType: TileType.CITY};
    colonySpaces[1].tile = {tileType: TileType.CITY};

    card.play(player);

    expect(player.production.energy).eq(2);
  });

  it('play - ignore cities on mars', () => {
    expect(player.production.energy).eq(0);

    const colonySpaces = player.game.board.spaces.filter((s) => s.spaceType === SpaceType.COLONY);
    colonySpaces[0].tile = {tileType: TileType.CITY};
    colonySpaces[1].tile = {tileType: TileType.CITY};

    const landSpaces = player.game.board.getAvailableSpacesOnLand(player);
    landSpaces[0].tile = {tileType: TileType.CITY};
    landSpaces[1].tile = {tileType: TileType.CITY};
    landSpaces[2].tile = {tileType: TileType.CITY};

    card.play(player);

    expect(player.production.energy).eq(2);
  });
});

