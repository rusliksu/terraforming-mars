import {expect} from 'chai';
import {GeologicalExpedition} from '../../../src/server/cards/pathfinders/GeologicalExpedition';
import {NewHolland} from '../../../src/server/cards/extras/NewHolland';
import {IGame} from '../../../src/server/IGame';
import {TestPlayer} from '../../TestPlayer';
import {testGame} from '../../TestGame';
import {EmptyBoard} from '../../testing/EmptyBoard';
import {Space} from '../../../src/server/boards/Space';
import {SpaceBonus} from '../../../src/common/boards/SpaceBonus';
import {SpaceType} from '../../../src/common/boards/SpaceType';
import {IProjectCard} from '../../../src/server/cards/IProjectCard';
import {addCity, fakeCard, formatMessage, runAllActions} from '../../TestingUtils';
import {CardResource} from '../../../src/common/CardResource';
import {Units} from '../../../src/common/Units';
import {OrOptions} from '../../../src/server/inputs/OrOptions';
import {SelectSpace} from '../../../src/server/inputs/SelectSpace';
import {SpaceName} from '../../../src/common/boards/SpaceName';
import {TileType} from '../../../src/common/TileType';
import {cast} from '../../../src/common/utils/utils';
import {SelectResource} from '@/server/inputs/SelectResource';

describe('GeologicalExpedition', () => {
  let card: GeologicalExpedition;
  let player: TestPlayer;
  let game: IGame;
  let space: Space;
  let microbeCard: IProjectCard;
  let scienceCard: IProjectCard;

  beforeEach(() => {
    card = new GeologicalExpedition();
    [game, player] = testGame(1);
    game.board = EmptyBoard.newInstance();
    space = game.board.getAvailableSpacesOnLand(player)[0];
    microbeCard = fakeCard({resourceType: CardResource.MICROBE});
    scienceCard = fakeCard({resourceType: CardResource.SCIENCE});
    player.playedCards.push(card, microbeCard, scienceCard);
  });

  it('no bonuses, gain 1 steel', () => {
    game.addCity(player, space);

    expect(player.stock.asUnits()).deep.eq(Units.of({steel: 1}));
    expect(microbeCard.resourceCount).eq(0);
    expect(scienceCard.resourceCount).eq(0);
    expect(game.gameLog.map(formatMessage)).contains('blue gained 1:r:steel: because of Geological Expedition');
    cast(player.getWaitingFor(), undefined);
  });

  it('City tile on a space colony, no bonus', () => {
    addCity(player, SpaceName.GANYMEDE_COLONY);

    expect(game.board.getSpaceOrThrow(SpaceName.GANYMEDE_COLONY).tile?.tileType).eq(TileType.CITY);

    expect(player.stock.asUnits()).deep.eq(Units.EMPTY);
    expect(microbeCard.resourceCount).eq(0);
    expect(scienceCard.resourceCount).eq(0);
    cast(player.getWaitingFor(), undefined);
  });

  it('one resource, gain it', () => {
    space.bonus = [SpaceBonus.TITANIUM];
    game.addCity(player, space);

    expect(player.stock.asUnits()).deep.eq(Units.of({titanium: 2}));
    expect(microbeCard.resourceCount).eq(0);
    expect(scienceCard.resourceCount).eq(0);
    expect(game.gameLog.map(formatMessage)).contains('blue gained 1:r:titanium: because of Geological Expedition');
    cast(player.getWaitingFor(), undefined);
  });

  it('one resource, one non-resource', () => {
    player.cardsInHand = [];
    space.bonus = [SpaceBonus.HEAT, SpaceBonus.DRAW_CARD];
    game.addCity(player, space);

    expect(player.cardsInHand).has.length(1);
    expect(player.stock.asUnits()).deep.eq(Units.of({heat: 2}));
    expect(microbeCard.resourceCount).eq(0);
    expect(scienceCard.resourceCount).eq(0);
    cast(player.getWaitingFor(), undefined);
  });

  it('one non-resource, no bonus', () => {
    player.cardsInHand = [];
    space.bonus = [SpaceBonus.DRAW_CARD];
    game.addCity(player, space);

    expect(player.cardsInHand).has.length(1);
    expect(player.stock.asUnits()).deep.eq(Units.EMPTY);
    cast(player.getWaitingFor(), undefined);
  });

  it('three identical resources', () => {
    space.bonus = [SpaceBonus.HEAT, SpaceBonus.HEAT, SpaceBonus.HEAT];
    game.addCity(player, space);

    expect(player.stock.asUnits()).deep.eq(Units.of({heat: 4}));
    cast(player.getWaitingFor(), undefined);
  });

  it('card resource', () => {
    space.bonus = [SpaceBonus.SCIENCE];
    game.addCity(player, space);
    runAllActions(game);

    expect(player.stock.asUnits()).deep.eq(Units.EMPTY);
    expect(microbeCard.resourceCount).eq(0);
    expect(scienceCard.resourceCount).eq(2);
  });

  it('does not grant covered ocean bonuses', () => {
    const oceanSpace = game.board.getAvailableSpacesOnLand(player)[0];
    oceanSpace.spaceType = SpaceType.OCEAN;
    oceanSpace.bonus = [SpaceBonus.PLANT];

    game.simpleAddTile(player, space, {tileType: TileType.OCEAN});

    game.addTile(player, oceanSpace, {tileType: TileType.OCEAN_FARM, covers: oceanSpace.tile});

    expect(oceanSpace.tile?.tileType).eq(TileType.OCEAN_FARM);
    expect(oceanSpace.tile?.covers?.tileType).eq(TileType.OCEAN);

    // Covering an existing tile doesn't grant the space bonus, nor does it give the consolation steel.
    expect(player.plants).eq(0);
    expect(player.steel).eq(0);
  });

  it('grants a bonus when replacing an Ares hazard', () => {
    [game, player] = testGame(1, {aresExtension: true, aresHazards: false});
    game.board = EmptyBoard.newInstance();
    player.megaCredits = 8;
    player.playedCards.push(card);

    const hazardSpace = game.board.getAvailableSpacesForCity(player)[0];
    hazardSpace.bonus = [SpaceBonus.PLANT];
    hazardSpace.tile = {tileType: TileType.DUST_STORM_MILD, protectedHazard: false};

    game.addCity(player, hazardSpace);

    expect(hazardSpace.tile?.tileType).eq(TileType.CITY);
    expect(hazardSpace.tile?.covers).is.undefined;
    expect(player.plants).eq(1);
  });

  it('does not grant covered ocean bonuses for New Holland', () => {
    const newHolland = new NewHolland();
    [game, player] = testGame(1);
    player.popWaitingFor();

    const oceanSpace = game.board.spaces.filter((space) => {
      return space.bonus.length === 1 && space.bonus[0] === SpaceBonus.PLANT && space.spaceType === SpaceType.OCEAN;
    })[0];

    game.addOcean(player, oceanSpace);
    expect(player.plants).eq(1);
    player.plants = 0;
    player.playedCards.push(card);

    cast(newHolland.play(player), undefined);
    runAllActions(game);
    const action = cast(player.popWaitingFor(), SelectSpace);
    action.cb(oceanSpace);
    runAllActions(game);

    expect(oceanSpace.tile?.tileType).eq(TileType.NEW_HOLLAND);
    expect(oceanSpace.tile?.covers?.tileType).eq(TileType.OCEAN);
    expect(player.plants).eq(0);
    cast(player.getWaitingFor(), undefined);
  });

  it('variety', () => {
    space.bonus = [SpaceBonus.MICROBE, SpaceBonus.PLANT, SpaceBonus.HEAT];
    game.addCity(player, space);

    expect(player.stock.asUnits()).deep.eq(Units.of({plants: 1, heat: 1}));

    runAllActions(game);
    const orOptions = cast(player.getWaitingFor(), OrOptions);
    expect(orOptions.options).has.length(3);
    orOptions.options[0].cb();
    runAllActions(game);

    expect(player.stock.asUnits()).deep.eq(Units.of({plants: 1, heat: 1}));
    expect(microbeCard.resourceCount).eq(2);
    expect(scienceCard.resourceCount).eq(0);

    orOptions.options[1].cb();
    runAllActions(game);

    expect(player.stock.asUnits()).deep.eq(Units.of({plants: 2, heat: 1}));
    expect(microbeCard.resourceCount).eq(2);
    expect(scienceCard.resourceCount).eq(0);

    orOptions.options[2].cb();
    runAllActions(game);

    expect(player.stock.asUnits()).deep.eq(Units.of({plants: 2, heat: 2}));
    expect(microbeCard.resourceCount).eq(2);
    expect(scienceCard.resourceCount).eq(0);
  });

  it('standard resource, choose it again', () => {
    space.bonus = [SpaceBonus.STANDARD_RESOURCE];
    game.addCity(player, space);
    runAllActions(game);

    // The space's bonus, then the additional one from this card.
    cast(player.popWaitingFor(), SelectResource).process({type: 'resource', resource: 'titanium'});
    runAllActions(game);
    cast(player.popWaitingFor(), SelectResource).process({type: 'resource', resource: 'plants'});

    expect(player.stock.asUnits()).deep.eq(Units.of({titanium: 1, plants: 1}));
    cast(player.getWaitingFor(), undefined);
  });
});
