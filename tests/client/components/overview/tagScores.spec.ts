import {expect} from 'chai';
import {SpecialTags} from '@/client/cards/SpecialTags';
import {buildTagDetails} from '@/client/components/overview/playerTagDetails';
import {CardName} from '@/common/cards/CardName';
import {Tag} from '@/common/cards/Tag';
import {Phase} from '@/common/Phase';
import {TileType} from '@/common/TileType';
import {fakeGameModel, fakePublicPlayerModel, fakeViewModel} from '../testHelpers';

describe('Player tag scoring', () => {
  function scenario(points: Array<[CardName, number]>) {
    const player = fakePublicPlayerModel({
      tableau: points.map(([name]) => ({name})),
      victoryPointsBreakdown: {detailsCards: points.map(([cardName, victoryPoint]) => ({cardName, victoryPoint}))},
    });
    const view = fakeViewModel({players: [player], thisPlayer: player, game: fakeGameModel({mode: 'multiplayer'})});
    const score = (tag: Tag | SpecialTags) => buildTagDetails(player, view).tagsInOrder.find((entry) => entry.name === tag)?.score;
    return {player, view, score};
  }

  it('sums the played Galactic multipliers without predicting another card', () => {
    const {player, view, score} = scenario([[CardName.EINSTEIN_ROSEN_GATEWAY, 6], [CardName.STELLATRON, 6]]);
    view.game.tags = [Tag.GALACTIC];
    player.tags[Tag.GALACTIC] = 2;
    const galactic = score(Tag.GALACTIC)!;
    expect(galactic).to.include({total: 12, next: undefined, nextLabel: undefined});
    expect(galactic.sources.map((row) => row.current)).deep.eq([6, 6]);
  });

  it('sums only the variable VP from cards scoring Jovian tags', () => {
    const {player, score} = scenario([
      [CardName.GANYMEDE_COLONY, 4], [CardName.WATER_IMPORT_FROM_EUROPA, 4], [CardName.ASTEROID_MINING, 2], [CardName.SATURN_SYSTEMS, 0],
    ]);
    player.tags[Tag.JOVIAN] = 4;
    const jovian = score(Tag.JOVIAN)!;
    expect(jovian).to.include({total: 8, next: undefined, points: 2});
    expect(jovian.sources.map((row) => row.current)).deep.eq([4, 4]);
    expect(score(Tag.SPACE)).eq(undefined);
  });

  for (const run of [
    {count: 3, expected: {total: 4, needed: 1}},
    {count: 4, expected: {total: 6, needed: 2}},
  ]) {
    it('combines full and half points at ' + run.count + ' Jovian tags', () => {
      const {player, score} = scenario([[CardName.GANYMEDE_COLONY, run.count], [CardName.FIRST_MISSION_TO_GANYMEDE, Math.floor(run.count / 2)]]);
      player.tags[Tag.JOVIAN] = run.count;
      const jovian = score(Tag.JOVIAN)!;
      expect(jovian.total).eq(run.expected.total);
      expect(jovian.sources[1].remaining).eq(run.expected.needed);
    });
  }

  for (const run of [
    {count: 4, expected: {total: 6, needed: 2}},
    {count: 5, expected: {total: 6, needed: 1}},
  ]) {
    it('rounds each of the three Venus cards independently at ' + run.count + ' tags', () => {
      const {player, score} = scenario([[CardName.CULTIVATION_OF_VENUS, 2], [CardName.VENERA_BASE, 2], [CardName.TROPOSPHERIC_CITY, 2]]);
      player.tags[Tag.VENUS] = run.count;
      const venus = score(Tag.VENUS)!;
      expect(venus).to.include({total: run.expected.total, halfPoints: 3, next: undefined});
      expect(venus.sources.map((row) => row.remaining)).deep.eq(Array(3).fill(run.expected.needed));
    });
  }

  it('counts cities on both boards, with a separate conditional bonus for adjacent cities', () => {
    const {player, view, score} = scenario([[CardName.IMMIGRATION_SHUTTLES, 1], [CardName.COMMERCIAL_DISTRICT, 2], [CardName.ROOFTOP_GARDENS_OF_NOCTIS, 1]]);
    player.citiesCount = 1;
    view.game = fakeGameModel({
      spaces: [{tileType: TileType.CITY}, {tileType: TileType.CAPITAL}, {tileType: TileType.CITY}, {tileType: TileType.OCEAN_CITY}, {tileType: TileType.OCEAN}],
      venusPhase2: {spaces: [{tileType: TileType.VENUS_CLOUD_CITY}]},
    });
    const cities = score(SpecialTags.CITY_COUNT)!;
    expect(cities).to.include({total: 4, next: 2, adjacent: 1, asterisk: true});
    expect(cities.sources[0]).to.include({count: 5, remaining: 1});
    expect(cities.sources[1]).to.include({scope: 'Adjacent cities', current: 2});
    expect(score(Tag.CITY)).eq(undefined);
  });

  it('distinguishes all colonies including neutral ones from the player’s own', () => {
    const {player, view, score} = scenario([[CardName.SPACE_PORT_COLONY, 1], [CardName.TRADE_AGREEMENTS, 1]]);
    player.coloniesCount = 1;
    view.game = fakeGameModel({colonies: [{colonies: ['neutral', 'red']}, {colonies: ['blue']}]});
    const colonies = score(SpecialTags.COLONY_COUNT)!;
    expect(colonies).to.include({total: 2, next: 2});
    expect(colonies.sources.map((row) => row.count)).deep.eq([3, 1]);
  });

  it('uses the played-event counter for the archive', () => {
    const {player, score} = scenario([[CardName.HISTORICAL_VIDEOGRAPHIC_ARCHIVE, 1]]);
    player.tags[Tag.EVENT] = 5;
    expect(score(Tag.EVENT)).to.include({total: 1, next: undefined});
    expect(score(Tag.EVENT)?.sources[0].remaining).eq(1);
  });

  it('shows an active Vermin penalty even when the scoring player does not own it', () => {
    const {player, score} = scenario([[CardName.VERMIN, -2]]);
    player.tableau = [];
    player.citiesCount = 2;
    expect(score(SpecialTags.CITY_COUNT)).to.include({total: -2, next: -1});
  });

  it('counts only the relevant Agricola tier, excluding wild and event tags', () => {
    const {player, view, score} = scenario([[CardName.AGRICOLA_INC, -2]]);
    view.game.tags = [Tag.SCIENCE, Tag.ANIMAL, Tag.WILD, Tag.EVENT];
    player.tags[Tag.SCIENCE] = 2;
    expect(score(Tag.SCIENCE)).to.include({total: 0, next: undefined});
    expect(score(Tag.ANIMAL)).to.include({total: -2, next: undefined});
    expect(score(Tag.WILD)).eq(undefined);
    expect(score(Tag.EVENT)).eq(undefined);
  });

  it('keeps printed rules without revealing totals, progress or deltas to a spectator or opponent', () => {
    const {player, view, score} = scenario([[CardName.FIRST_MISSION_TO_GANYMEDE, 2]]);
    player.tags[Tag.JOVIAN] = 5;
    view.thisPlayer = undefined;
    expect(score(Tag.JOVIAN)).to.include({total: undefined, next: undefined});
    expect(score(Tag.JOVIAN)!.sources[0]).deep.eq({name: CardName.FIRST_MISSION_TO_GANYMEDE, each: 1, per: 2, scope: undefined});
    view.thisPlayer = fakePublicPlayerModel({color: 'red'});
    expect(score(Tag.JOVIAN)?.total).eq(undefined);
    view.thisPlayer = player;
    view.game.gameOptions.showVP = 'none';
    expect(score(Tag.JOVIAN)?.total).eq(undefined);
    view.game.phase = Phase.END;
    expect(score(Tag.JOVIAN)).to.include({total: 2, next: undefined});
  });
});
