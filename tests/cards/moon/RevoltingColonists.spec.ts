import {PartyName} from '../../../src/common/turmoil/PartyName';
import {expect} from 'chai';
import {IGame} from '../../../src/server/IGame';
import {IPlayer} from '../../../src/server/IPlayer';
import {runAllActions, forcePartiesInPlay, setRulingParty} from '../../TestingUtils';
import {TestPlayer} from '../../TestPlayer';
import {RevoltingColonists} from '../../../src/server/cards/moon/RevoltingColonists';
import {MoonExpansion} from '../../../src/server/moon/MoonExpansion';
import {MoonData} from '../../../src/server/moon/MoonData';
import {TileType} from '../../../src/common/TileType';
import {testGame} from '../../TestGame';

describe('RevoltingColonists', () => {
  let game: IGame;
  let player1: TestPlayer;
  let player2: TestPlayer;
  let player3: TestPlayer;
  let card: RevoltingColonists;
  let moonData: MoonData;

  let restoreParties: () => void;

  afterEach(() => restoreParties());

  beforeEach(() => {
    restoreParties = forcePartiesInPlay(PartyName.MARS, PartyName.POPULISTS);
    [game, player1, player2, player3] = testGame(3, {expansions: {moon: true, turmoil: true, moreParties: true}});
    card = new RevoltingColonists();
    setRulingParty(game, PartyName.POPULISTS);
    moonData = MoonExpansion.moonData(game);
  });

  it('requires Populists or two delegates there', () => {
    player1.megaCredits = card.cost;
    setRulingParty(player1.game, PartyName.MARS);
    expect(card.canPlay(player1)).is.false;
    const party = player1.game.turmoil!.getPartyByName(PartyName.POPULISTS);
    party.delegates.add(player1);
    expect(card.canPlay(player1)).is.false;
    party.delegates.add(player1);
    expect(card.canPlay(player1)).is.true;
  });

  it('play', () => {
    const spaces = moonData.moon.getAvailableSpacesOnLand(player1);

    const assignTile = function(idx: number, player: IPlayer) {
      spaces[idx].tile = {tileType: TileType.MOON_HABITAT};
      spaces[idx].player = player;
    };

    assignTile(0, player1);
    player1.megaCredits = 10;

    assignTile(1, player2);
    assignTile(2, player2);
    player2.megaCredits = 2;

    assignTile(3, player3);
    assignTile(4, player3);
    assignTile(5, player3);
    player3.megaCredits = 20;

    card.play(player1);
    runAllActions(player1.game);

    expect(player1.megaCredits).eq(7);
    expect(player2.megaCredits).eq(0);
    expect(player3.megaCredits).eq(11);
  });
});

