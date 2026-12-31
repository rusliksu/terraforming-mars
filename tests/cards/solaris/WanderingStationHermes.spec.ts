import {expect} from 'chai';
import {WanderingStationHermes} from '../../../src/server/cards/solaris/WanderingStationHermes';
import {IGame} from '../../../src/server/IGame';
import {TestPlayer} from '../../TestPlayer';
import {testGame} from '../../TestGame';
import {setRulingParty, forcePartiesInPlay} from '../../TestingUtils';
import {PartyName} from '../../../src/common/turmoil/PartyName';

describe('WanderingStationHermes', () => {
  let card: WanderingStationHermes;
  let game: IGame;
  let player: TestPlayer;

  let restoreShuffle: () => void;

  beforeEach(() => {
    restoreShuffle = forcePartiesInPlay(PartyName.SPOME);
    card = new WanderingStationHermes();
    [game, player] = testGame(1, {expansions: {turmoil: true, moreParties: true, moon: true, pathfinders: true}});
  });

  afterEach(() => {
    restoreShuffle();
  });

  it('cannot play without Spome ruling or 2 delegates', () => {
    expect(card.canPlay(player)).is.false;
    setRulingParty(game, PartyName.SPOME);
    expect(card.canPlay(player)).is.true;
  });

  it('uses the lowest track, not the least common tag, and gives VP instead of TR', () => {
    const data = game.pathfindersData!;
    Object.assign(data, {earth: 1, mars: 2, moon: 3, jovian: 4, venus: 4});
    player.tagsForTest = {earth: 3, mars: 1, building: 1};
    const before = player.terraformRating;
    card.play(player);
    expect(player.production.megacredits).eq(3);
    expect(player.terraformRating).eq(before);
    expect(card.getVictoryPoints(player)).eq(1);
  });

  it('does not count the station twice when copying its production', () => {
    Object.assign(game.pathfindersData!, {earth: 3, mars: 2, moon: 2, jovian: 1, venus: 2});
    player.playedCards.push(card);
    expect(card.productionBox(player).megacredits).eq(1);
  });

  it('uses just the best tied planet and includes its own Jovian tag', () => {
    Object.assign(game.pathfindersData!, {earth: 2, mars: 1, moon: 2, jovian: 1, venus: 2});
    player.tagsForTest = {earth: 5, mars: 2, jovian: 2};
    card.play(player);
    expect(player.production.megacredits).eq(3);
  });
});
