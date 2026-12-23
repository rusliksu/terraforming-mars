import {expect} from 'chai';
import {EnergyIndustryStandardProject} from '../../../src/server/cards/industries/EnergyIndustryStandardProject';
import {TestPlayer} from '../../TestPlayer';
import {testGame} from '../../TestGame';
import {IGame} from '../../../src/server/IGame';
import {formatMessage, runAllActions, fakeCard} from '../../TestingUtils';
import {Payment} from '../../../src/common/inputs/Payment';
import {SelectSpace} from '../../../src/server/inputs/SelectSpace';
import {Tag} from '../../../src/common/cards/Tag';
import {TileType} from '../../../src/common/TileType';
import {cast} from '../../../src/common/utils/utils';

describe('EnergyIndustryStandardProject', () => {
  let card: EnergyIndustryStandardProject;
  let player: TestPlayer;
  let game: IGame;

  beforeEach(() => {
    [game, player] = testGame(1, {industriesExpansion: true});
    card = new EnergyIndustryStandardProject();
    player.megaCredits = card.cost;
    player.playedCards.push(fakeCard({tags: [Tag.POWER]}));
  });

  it('costs 10 M€', () => {
    expect(card.cost).eq(10);
  });

  it('places a tile and raises energy production', () => {
    card.payAndExecute(player, Payment.of({megacredits: card.cost}));
    runAllActions(game);

    const placeTile = cast(player.popWaitingFor(), SelectSpace);
    const space = placeTile.spaces[0];
    cast(placeTile.cb(space), undefined);

    expect(space.tile?.tileType).eq(TileType.INDUSTRY_ENERGY);
    expect(player.production.energy).eq(1);
    expect(player.industryTilesPlaced).eq(1);
    expect(game.gameLog.map(formatMessage)).includes(`${player.color} gained 1:p:energy:`);
  });
});
