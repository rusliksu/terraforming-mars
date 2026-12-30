import {expect} from 'chai';
import {FlyingGarden} from '../../../src/server/cards/idesofmars/FlyingGarden';
import {IGame} from '../../../src/server/IGame';
import {Game} from '../../../src/server/Game';
import {Server} from '../../../src/server/models/ServerModel';
import {Board} from '../../../src/server/boards/Board';
import {SpaceType} from '../../../src/common/boards/SpaceType';
import {Tag} from '../../../src/common/cards/Tag';
import {Gardener} from '../../../src/server/milestones/Gardener';
import {Cultivator} from '../../../src/server/awards/Cultivator';
import {Landlord} from '../../../src/server/awards/Landlord';
import {Herbivores} from '../../../src/server/cards/base/Herbivores';
import {GreeneryEmbellishment} from '../../../src/server/cards/corporatebetterments/GreeneryEmbellishment';
import {VenusPhase2Expansion} from '../../../src/server/venusPhase2/VenusPhase2Expansion';
import {TestPlayer} from '../../TestPlayer';
import {testGame} from '../../TestGame';
import {setRulingParty, forcePartiesInPlay, runAllActions} from '../../TestingUtils';
import {PartyName} from '../../../src/common/turmoil/PartyName';
import {TileType} from '../../../src/common/TileType';
import {SpaceName} from '../../../src/common/boards/SpaceName';
import {SelectSpace} from '../../../src/server/inputs/SelectSpace';
import {cast} from '../../../src/common/utils/utils';
import {Resource} from '../../../src/common/Resource';

describe('FlyingGarden', () => {
  let card: FlyingGarden;
  let game: IGame;
  let player: TestPlayer;
  let other: TestPlayer;

  let restoreShuffle: () => void;

  beforeEach(() => {
    restoreShuffle = forcePartiesInPlay(PartyName.SPOME);
    card = new FlyingGarden();
    [game, player, other] = testGame(2, {turmoilExtension: true, idesOfMarsExpansion: true, morePartiesExpansion: true, moonExpansion: true});
  });

  afterEach(() => {
    restoreShuffle();
  });

  it('cannot play without Spome ruling or 2 delegates, or without an off-world city', () => {
    player.megaCredits = 20;
    player.production.add(Resource.ENERGY, 1);
    expect(card.canPlay(player)).is.false;

    setRulingParty(game, PartyName.SPOME);
    expect(card.canPlay(player)).is.false; // still no off-world city

    game.simpleAddTile(player, game.board.getSpaceOrThrow(SpaceName.GANYMEDE_COLONY), {tileType: TileType.CITY});
    expect(card.canPlay(player)).is.true;
  });

  it('offers only off-world cities, even with no free land on Mars', () => {
    player.production.add(Resource.ENERGY, 1);
    setRulingParty(game, PartyName.SPOME);
    const city = game.board.getSpaceOrThrow(SpaceName.GANYMEDE_COLONY);
    const phobos = game.board.getSpaceOrThrow(SpaceName.PHOBOS_SPACE_HAVEN);
    game.simpleAddTile(other, city, {tileType: TileType.CITY});
    game.simpleAddTile(player, phobos, {tileType: TileType.CITY});
    const land = game.board.getAvailableSpacesOnLand(player);
    for (const space of land) {
      space.tile = {tileType: TileType.CITY};
    }

    expect(card.tags).to.deep.eq([Tag.SPACE, Tag.PLANT]);
    expect(card.canPlay(player)).is.true;
    const input = cast(card.play(player), SelectSpace);
    expect(input.spaces).to.have.members([city, phobos]);
    expect(() => input.process({type: 'space', spaceId: land[0].id})).to.throw();
    input.process({type: 'space', spaceId: city.id});
    const garden = game.board.getSpaceOrThrow(SpaceName.FLYING_GARDEN);
    expect(garden.spaceType).eq(SpaceType.COLONY);
    expect(garden.player).eq(player);
    expect(garden.tile?.tileType).eq(TileType.GREENERY);
    expect(city.player).eq(other);
    expect(city.tile?.tileType).eq(TileType.CITY);
    expect(game.board.getAdjacentSpaces(city)).deep.eq([garden]);
    expect(game.board.getAdjacentSpaces(garden)).deep.eq([city]);
    expect(game.board.getAdjacentSpaces(phobos)).is.empty;
    const model = Server.getSpaces(game.board).find((s) => s.id === city.id);
    expect(model?.color).eq(other.color);
    expect(model?.flyingGarden).to.include({id: garden.id, color: player.color, tileType: TileType.GREENERY});
    expect(game.board.getAvailableSpacesOnLand(player)).is.empty;
    expect(player.production.energy).eq(0);
    expect(player.production.plants).eq(1);
  });

  it('counts as a greenery for effects, awards and milestones without raising oxygen or TR', () => {
    const city = game.board.getSpaceOrThrow(SpaceName.GANYMEDE_COLONY);
    game.simpleAddTile(other, city, {tileType: TileType.CITY});
    player.production.add(Resource.ENERGY, 1);
    const animals = new Herbivores();
    player.playedCards.push(animals);
    const oxygen = game.getOxygenLevel();
    const tr = player.terraformRating;
    const land = game.board.getAvailableSpacesOnLand(player);

    cast(card.play(player), SelectSpace).cb(city);
    runAllActions(game);

    expect(game.getOxygenLevel()).eq(oxygen);
    expect(player.terraformRating).eq(tr);
    expect(game.board.getAvailableSpacesOnLand(player)).to.have.members(land);
    expect(animals.resourceCount).eq(1);
    expect(new Cultivator().getScore(player)).eq(1);
    expect(new Gardener().getScore(player)).eq(1);
    expect(new Landlord().getScore(player)).eq(1);
    expect(new Cultivator().getScore(other)).eq(0);
    const income = player.production.megacredits;
    new GreeneryEmbellishment().play(player);
    expect(player.production.megacredits).eq(income + 2);
    expect(card.getVictoryPoints(player)).eq(2);
    expect(player.getVictoryPoints().greenery).eq(1);
    expect(player.getVictoryPoints().city).eq(0);
    expect(other.getVictoryPoints().city).eq(1);
    expect(other.getVictoryPoints().greenery).eq(0);
  });

  it('scores both tile points for the same owner, exactly once across reloads', () => {
    const city = game.board.getSpaceOrThrow(SpaceName.PHOBOS_SPACE_HAVEN);
    game.simpleAddTile(player, city, {tileType: TileType.CITY});
    player.production.add(Resource.ENERGY, 1);
    cast(card.play(player), SelectSpace).cb(city);

    for (let i = 0; i < 2; i++) {
      game = Game.deserialize(JSON.parse(JSON.stringify(game.serialize())));
      const owner = game.getPlayerById(player.id);
      const garden = game.board.getSpaceOrThrow(SpaceName.FLYING_GARDEN);
      const phobos = game.board.getSpaceOrThrow(city.id);
      expect(game.board.getAdjacentSpaces(garden)).deep.eq([phobos]);
      expect(game.board.getAdjacentSpaces(phobos)).deep.eq([garden]);
      expect(game.board.getGreeneries(owner)).deep.eq([garden]);
      expect(owner.getVictoryPoints().greenery).eq(1);
      expect(owner.getVictoryPoints().city).eq(1);
      expect(card.bespokeCanPlay(owner)).is.false;
    }
  });

  it('connects to a Venus Phase 2 city, with separate owners and no duplicate VP on reload', () => {
    [game, player, other] = testGame(2, {venusPhase2Expansion: true, idesOfMarsExpansion: true});
    const surface = VenusPhase2Expansion.venusPhase2Data(game).venusSurface;
    const city = surface.getAvailableSpacesForLand(other)[0];
    VenusPhase2Expansion.addCloudCityTile(other, city.id);
    player.production.add(Resource.ENERGY, 1);
    const input = cast(card.play(player), SelectSpace);
    expect(input.spaces).deep.eq([city]);
    input.cb(city);
    const income = player.production.megacredits;
    new GreeneryEmbellishment().play(player);
    expect(player.production.megacredits).eq(income + 2);

    for (let i = 0; i < 2; i++) {
      const venus = VenusPhase2Expansion.venusPhase2Data(game).venusSurface;
      const cloudCity = venus.getSpaceOrThrow(city.id);
      const garden = game.board.getSpaceOrThrow(SpaceName.FLYING_GARDEN);
      expect(venus.getAdjacentSpaces(cloudCity).filter(Board.isGreenerySpace)).deep.eq([garden]);
      expect(game.board.getAdjacentSpaces(garden)).deep.eq([cloudCity]);
      const model = Server.getSpaces(venus).find((s) => s.id === city.id);
      expect(model?.flyingGarden?.id).eq(garden.id);
      expect(game.getPlayerById(other.id).getVictoryPoints().city).eq(1);
      expect(game.getPlayerById(player.id).getVictoryPoints().greenery).eq(1);
      game = Game.deserialize(JSON.parse(JSON.stringify(game.serialize())));
    }
  });
});
