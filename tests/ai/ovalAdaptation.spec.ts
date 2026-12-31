import {expect} from 'chai';
import {testGame} from '../TestGame';
import {fakeCard, setOxygenLevel, setTemperature} from '../TestingUtils';
import {EPIC_OVAL_PARAMETERS} from '../../src/common/GlobalParameterConfig';
import {TileType} from '../../src/common/TileType';
import {BoardName} from '../../src/common/boards/BoardName';
import {blankCustomBoard} from '../../src/common/boards/CustomBoardDefinition';
import {SpaceType} from '../../src/common/boards/SpaceType';
import {IGame} from '../../src/server/IGame';
import {stepsLeft, terraformingProgress, isTemperatureMaxed, remainingProductionPhases, lastGenerationLikelihood} from '../../src/server/ai/gameProgress';
import {openBonusValue} from '../../src/server/ai/bonusRace';
import {closingWindowFactor, maximumExceeded, requirementOutlook} from '../../src/server/ai/requirementOutlook';
import {remainingAtRecentPace, stepsInLastGeneration} from '../../src/server/ai/recentPace';
import {spaceValue} from '../../src/server/ai/spaceValue';
import {quickResponse} from '../../src/server/ai/quickResponse';
import {chooseResponse} from '../../src/server/ai/chooseResponse';
import {Moss} from '../../src/server/cards/base/Moss';
import {DustSeals} from '../../src/server/cards/base/DustSeals';
import {PlaceMoonHabitatTile} from '../../src/server/moon/PlaceMoonHabitatTile';
import {SelectSpace} from '../../src/server/inputs/SelectSpace';
import {cast} from '../../src/common/utils/utils';

/** A configured oval-like board with numeric ids and 21 real ocean cells. */
function ovalGame(): ReturnType<typeof testGame> {
  const board = blankCustomBoard(19, 'Oval AI test');
  for (let i = 0; i < 21; i++) {
    board.spaces[i].spaceType = SpaceType.OCEAN;
  }
  return testGame(2, {
    boardName: BoardName.CUSTOM,
    customBoard: board,
    globalParameters: EPIC_OVAL_PARAMETERS,
    expansions: {moon: true},
  });
}

function setOceans(game: IGame, count: number): void {
  const spaces = game.board.spaces.filter((space) => space.spaceType === SpaceType.OCEAN);
  expect(spaces.length).eq(21);
  for (let i = 0; i < spaces.length; i++) {
    spaces[i].tile = i < count ? {tileType: TileType.OCEAN} : undefined;
  }
  expect(game.board.getOceanSpaces().length).eq(count);
}

describe('AI accounting on the EPIC oval', () => {
  it('counts all 90 track steps and uses the configured maximum temperature', () => {
    const [game] = ovalGame();
    setTemperature(game, -30);
    setOxygenLevel(game, 0);
    setOceans(game, 0);
    expect(stepsLeft(game)).eq(90);
    expect(terraformingProgress(game)).eq(0);
    expect(isTemperatureMaxed(game)).eq(false);
    expect(remainingProductionPhases(game)).greaterThan(0);
    expect(lastGenerationLikelihood(game)).eq(0);

    setTemperature(game, 4);
    setOxygenLevel(game, 12);
    setOceans(game, 15);
    expect(stepsLeft(game)).eq(17);
    expect(terraformingProgress(game)).lessThan(1);
    expect(game.marsIsTerraformed()).eq(false);
    expect(remainingProductionPhases(game)).greaterThan(0);

    setTemperature(game, 8);
    setOxygenLevel(game, 14);
    setOceans(game, 20);
    expect(stepsLeft(game)).closeTo(4, 1e-9);
    expect(isTemperatureMaxed(game)).eq(false);
    expect(terraformingProgress(game)).lessThan(1);
    expect(lastGenerationLikelihood(game)).eq(0.3);

    setTemperature(game, 9);
    setOxygenLevel(game, 15);
    setOceans(game, 21);
    expect(stepsLeft(game)).eq(0);
    expect(terraformingProgress(game)).eq(1);
    expect(isTemperatureMaxed(game)).eq(true);
    expect(lastGenerationLikelihood(game)).eq(1);
    expect(game.marsIsTerraformed()).eq(true);
  });

  it('keeps the original 42-step accounting for games without overrides', () => {
    const [game] = testGame(2);
    expect(stepsLeft(game)).eq(42);
    setTemperature(game, 8);
    expect(isTemperatureMaxed(game)).eq(true);
  });

  it('reads bonus thresholds and step sizes from the configured tracks', () => {
    const [game, , opponent] = ovalGame();
    opponent.heat = 8;
    opponent.plants = 8;
    opponent.megaCredits = 0;
    setTemperature(game, -25);
    setOxygenLevel(game, 3);
    expect(openBonusValue(opponent, 10, 5)).eq(5);
    setTemperature(game, -26);
    expect(openBonusValue(opponent, 10, 5)).eq(0);
    setTemperature(game, -1);
    expect(openBonusValue(opponent, 10, 5)).eq(12);
    setTemperature(game, -2);
    expect(openBonusValue(opponent, 10, 5)).eq(0);

    setTemperature(game, -15);
    setOxygenLevel(game, 5.5);
    expect(openBonusValue(opponent, 10, 5)).eq(10);
    setOxygenLevel(game, 6);
    expect(openBonusValue(opponent, 10, 5)).eq(0);
    setOxygenLevel(game, 7);
    expect(openBonusValue(opponent, 10, 5)).eq(0);
  });

  it('scores the next oxygen step by half-percent steps, including a chained temperature bonus', () => {
    const [game, , opponent] = ovalGame();
    opponent.heat = 0;
    opponent.plants = 8;
    opponent.megaCredits = 0;
    setTemperature(game, -25);
    setOxygenLevel(game, 5.5);
    // One oxygen step at 6 % raises temperature onto −24 °C: TR + the heat-production bonus (15).
    // Independently, the next direct temperature step would give the same heat bonus with chance 0.3 (1.5).
    expect(openBonusValue(opponent, 10, 5)).eq(16.5);
  });

  it('uses the scaled ocean threshold and slope for card valuations', () => {
    const [game, player] = ovalGame();
    setTemperature(game, -30);
    setOxygenLevel(game, 0);
    const moss = new Moss();
    const dustSeals = new DustSeals();
    let previousOutlook = 0;
    for (let oceans = 3; oceans <= 5; oceans++) {
      setOceans(game, oceans);
      const outlook = requirementOutlook(moss, player);
      expect(outlook).within(0, 0.9);
      expect(outlook).greaterThan(previousOutlook);
      previousOutlook = outlook;
      expect(closingWindowFactor(dustSeals, player, 1)).eq(1);
    }
    setOceans(game, 6);
    expect(requirementOutlook(moss, player)).eq(1);
    expect(closingWindowFactor(dustSeals, player, 1)).closeTo(4 / 7, 1e-9);
    setOceans(game, 7);
    expect(maximumExceeded(dustSeals, player)).eq(true);
  });

  it('keeps the closing-window factor positive while a maximum oxygen requirement is legal', () => {
    const [game, player] = ovalGame();
    const card = fakeCard({requirements: [{oxygen: 8, max: true}]});
    setTemperature(game, -10);
    setOxygenLevel(game, 7.5);
    expect(closingWindowFactor(card, player, 1)).closeTo(0.8, 1e-9);
    setOxygenLevel(game, 8.5);
    expect(closingWindowFactor(card, player, 1)).eq(1); // max already exceeded: outlookOf returns 0 separately
    expect(maximumExceeded(card, player)).eq(true);
  });

  it('counts half-degree oxygen and one-degree temperature as one step each in recent pace', () => {
    const [game] = ovalGame();
    game.globalsPerGeneration = [
      {temperature: -10, oxygen: 4, oceans: 3},
      {temperature: -9, oxygen: 4.5, oceans: 4},
    ];
    expect(stepsInLastGeneration(game)).eq(3);
    expect(remainingAtRecentPace(game, 9)).eq(2);
  });
});

describe('AI placement on the Moon with a custom numeric-id Mars board', () => {
  it('quick response scores Moon spaces on the Moon board without using Mars adjacency', () => {
    const [game, player] = ovalGame();
    const moon = game.moonData?.moon;
    expect(moon).not.eq(undefined);
    const spaces = moon!.getAvailableSpacesOnLand(player);
    expect(spaces.length).greaterThan(0);
    for (const space of spaces) {
      expect(Number.isFinite(spaceValue(space, 'other', player))).eq(true);
    }
    const input = cast(new PlaceMoonHabitatTile(player).execute(), SelectSpace);
    const response = quickResponse(input, player);
    expect(response.type).eq('space');
    if (response.type === 'space') {
      expect(input.spaces.some((space) => space.id === response.spaceId)).eq(true);
    }
  });

  it('normal response places a Moon habitat on an oval game', () => {
    const [game, player] = ovalGame();
    const input = cast(new PlaceMoonHabitatTile(player).execute(), SelectSpace);
    const response = chooseResponse(input, player, 'normal');
    expect(response.type).eq('space');
    if (response.type === 'space') {
      expect(input.spaces.some((space) => space.id === response.spaceId)).eq(true);
    }
    input.process(response);
    expect(game.moonData?.habitatRate).eq(1);
  });
});
