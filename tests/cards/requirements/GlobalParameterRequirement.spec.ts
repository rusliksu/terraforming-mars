import {expect} from 'chai';
import {DEFAULT_GLOBAL_PARAMETERS, EPIC_OVAL_PARAMETERS} from '@/common/GlobalParameterConfig';
import {Payment} from '@/common/inputs/Payment';
import {TileType} from '@/common/TileType';
import {Birds} from '@/server/cards/base/Birds';
import {Inventrix} from '@/server/cards/corporation/Inventrix';
import {ThinkTank} from '@/server/cards/pathfinders/ThinkTank';
import {CardRequirements} from '@/server/cards/requirements/CardRequirements';
import {AeronGenomics} from '@/server/cards/underworld/AeronGenomics';
import {SelectProjectCardToPlay} from '@/server/inputs/SelectProjectCardToPlay';
import {testGame} from '../../TestGame';
import {fakeCard, setOxygenLevel, setTemperature, setVenusScaleLevel} from '../../TestingUtils';

describe('GlobalParameterRequirement', () => {
  it('scales ocean requirements only in games that opt in', () => {
    const min = CardRequirements.compile([{oceans: 3}]);
    const max = CardRequirements.compile([{oceans: 3, max: true}]);
    for (const {config, threshold} of [
      {config: undefined, threshold: 3},
      {config: {...DEFAULT_GLOBAL_PARAMETERS, oceans: {max: 21}}, threshold: 3},
      {config: EPIC_OVAL_PARAMETERS, threshold: 6},
    ]) {
      const [game, player] = testGame(2, {globalParameters: config});
      const spaces = game.board.getAvailableSpacesForOcean(player);
      const card = fakeCard();
      for (let count = 1; count <= threshold + 1; count++) {
        spaces[count - 1].tile = {tileType: TileType.OCEAN};
        expect(min.satisfies(player, card), `min at ${count} oceans (threshold ${threshold})`).eq(count >= threshold);
        expect(max.satisfies(player, card), `max at ${count} oceans (threshold ${threshold})`).eq(count <= threshold);
      }
    }
  });

  it('relaxes a six-ocean minimum and maximum by two tiles and charges for the next tile', () => {
    const [game, player] = testGame(2, {globalParameters: EPIC_OVAL_PARAMETERS, expansions: {pathfinders: true}});
    const spaces = game.board.getAvailableSpacesForOcean(player);
    const min = CardRequirements.compile([{oceans: 3}]);
    const max = CardRequirements.compile([{oceans: 3, max: true}]);
    const thinkTank = new ThinkTank();
    player.playedCards.push(new Inventrix(), thinkTank);

    for (const space of spaces.slice(0, 3)) {
      space.tile = {tileType: TileType.OCEAN};
    }
    expect(min.satisfies(player, fakeCard())).is.false;
    thinkTank.resourceCount = 1;
    const minCard = fakeCard();
    expect(min.satisfies(player, minCard)).is.true;
    expect(minCard.additionalProjectCosts).deep.eq({thinkTankResources: 1});

    spaces[3].tile = {tileType: TileType.OCEAN};
    const minAtBoundary = fakeCard();
    expect(min.satisfies(player, minAtBoundary)).is.true;
    expect(minAtBoundary.additionalProjectCosts).is.undefined;

    for (const space of spaces.slice(4, 8)) {
      space.tile = {tileType: TileType.OCEAN};
    }
    const maxAtBoundary = fakeCard();
    expect(max.satisfies(player, maxAtBoundary)).is.true;
    expect(maxAtBoundary.additionalProjectCosts).is.undefined;

    spaces[8].tile = {tileType: TileType.OCEAN};
    const maxCard = fakeCard();
    expect(max.satisfies(player, maxCard)).is.true;
    expect(maxCard.additionalProjectCosts).deep.eq({thinkTankResources: 1});
    thinkTank.resourceCount = 0;
    expect(max.satisfies(player, fakeCard())).is.false;
  });

  for (const run of [
    {name: 'temperature', descriptor: {temperature: -10}, set: setTemperature, nominal: [-11, -10, -9], relaxed: [-13, -12, -8, -7]},
    {name: 'oxygen', descriptor: {oxygen: 8}, set: setOxygenLevel, nominal: [7.5, 8, 8.5], relaxed: [6.5, 7, 9, 9.5]},
    {name: 'Venus', descriptor: {venus: 8}, set: setVenusScaleLevel, nominal: [6, 8, 10], relaxed: [2, 4, 12, 14]},
  ] as const) {
    it(`uses nominal ${run.name} requirements and relaxes them by two track steps`, () => {
      const [game, player] = testGame(2, {globalParameters: EPIC_OVAL_PARAMETERS, expansions: {venus: true}});
      const min = CardRequirements.compile([run.descriptor]);
      const max = CardRequirements.compile([{...run.descriptor, max: true}]);
      const card = fakeCard();
      const [below, threshold, above] = run.nominal;
      for (const [level, minExpected, maxExpected] of [[below, false, true], [threshold, true, true], [above, true, false]] as const) {
        run.set(game, level);
        expect(min.satisfies(player, card), `min at ${level}`).eq(minExpected);
        expect(max.satisfies(player, card), `max at ${level}`).eq(maxExpected);
      }

      player.playedCards.push(new Inventrix());
      const [minOutside, minBoundary, maxBoundary, maxOutside] = run.relaxed;
      run.set(game, minOutside);
      expect(min.satisfies(player, card)).is.false;
      run.set(game, minBoundary);
      expect(min.satisfies(player, card)).is.true;
      run.set(game, maxBoundary);
      expect(max.satisfies(player, card)).is.true;
      run.set(game, maxOutside);
      expect(max.satisfies(player, card)).is.false;
    });
  }

  it('pays one resource per half-percent of missing oxygen for an animal project', () => {
    const [game, player] = testGame(2, {globalParameters: EPIC_OVAL_PARAMETERS, expansions: {underworld: true, pathfinders: true}});
    const birds = new Birds();
    const aeron = new AeronGenomics();
    const thinkTank = new ThinkTank();
    player.playedCards.push(aeron, thinkTank);
    player.cardsInHand.push(birds);
    player.production.plants = 2;
    player.megaCredits = birds.cost;
    setOxygenLevel(game, 11.5);
    aeron.resourceCount = 1;
    thinkTank.resourceCount = 1;
    expect(birds.canPlay(player)).is.false;

    thinkTank.resourceCount = 3;
    const select = new SelectProjectCardToPlay(player);
    expect(select.cards).includes(birds);
    expect(birds.additionalProjectCosts).deep.eq({aeronGenomicsResources: 1, thinkTankResources: 2});
    select.process({type: 'projectCard', card: birds.name, payment: Payment.of({megacredits: birds.cost})});
    expect(aeron.resourceCount).eq(0);
    expect(thinkTank.resourceCount).eq(1);
  });
});
