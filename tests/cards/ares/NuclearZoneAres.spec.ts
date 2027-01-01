import {EmptyBoard} from '../../testing/EmptyBoard';
import {expect} from 'chai';
import {TileType} from '../../../src/common/TileType';
import {NuclearZoneAres} from '../../../src/server/cards/ares/NuclearZoneAres';
import {SelectSpace} from '../../../src/server/inputs/SelectSpace';
import {runAllActions} from '../../TestingUtils';
import {testGame} from '../../TestGame';
import {cast} from '../../../src/common/utils/utils';

describe('NuclearZoneAres', () => {
  it('Should play', () => {
    const card = new NuclearZoneAres();
    const [game, player] = testGame(2, {expansions: {ares: true}});
    card.play(player);
    runAllActions(game);
    const action = cast(player.popWaitingFor(), SelectSpace);
    const space = action.spaces[0];
    action.cb(space);
    expect(space.tile?.tileType).to.eq(TileType.NUCLEAR_ZONE);
    expect(card.getVictoryPoints(player)).to.eq(-2);
    expect(space.adjacency).deep.eq({bonus: [], cost: 2});
    expect(game.getTemperature()).to.eq(-26);
  });
  it('charges existing owners once each, capping the loss and excluding empty claims', () => {
    const [game, owner, other] = testGame(2, {expansions: {ares: true}});
    game.board = EmptyBoard.newInstance();
    const zone = game.board.getAvailableSpacesOnLand(owner).find((s) => game.board.getAdjacentSpaces(s).length === 6)!;
    const neighbors = game.board.getAdjacentSpaces(zone);
    for (const [i, p] of [owner, other, other].entries()) {
      neighbors[i].tile = {tileType: TileType.GREENERY};
      neighbors[i].player = p;
    }
    neighbors[3].player = owner;
    owner.megaCredits = 1;
    other.megaCredits = 5;
    new NuclearZoneAres().play(owner);
    runAllActions(game);
    cast(owner.popWaitingFor(), SelectSpace).cb(zone);
    runAllActions(game);
    expect(owner.megaCredits).eq(0);
    expect(other.megaCredits).eq(3);
    expect(zone.adjacency?.cost).eq(2);
  });
});
