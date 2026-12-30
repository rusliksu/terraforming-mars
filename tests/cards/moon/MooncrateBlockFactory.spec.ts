import {expect} from 'chai';
import {testGame} from '../../TestGame';
import {Payment} from '../../../src/common/inputs/Payment';
import {MoonExpansion} from '../../../src/server/moon/MoonExpansion';
import {MooncrateBlockFactory} from '../../../src/server/cards/moon/MooncrateBlockFactory';
import {MoonRoadStandardProject} from '../../../src/server/cards/moon/MoonRoadStandardProject';
import {CityStandardProject} from '../../../src/server/cards/base/standardProjects/CityStandardProject';

describe('MooncrateBlockFactory', () => {
  it('requires an owned lunar mine', () => {
    const [, player, other] = testGame(2, {expansions: {moon: true}});
    const card = new MooncrateBlockFactory();
    MoonExpansion.addMineTile(other, 'm02');
    expect(card.canPlay(player)).is.false;
    MoonExpansion.addMineTile(player, 'm03');
    expect(card.canPlay(player)).is.true;
  });

  it('refunds 4 M€ only after the full lunar project price has been paid', () => {
    const [, player] = testGame(1, {expansions: {moon: true}});
    player.playedCards.push(new MooncrateBlockFactory());
    const road = new MoonRoadStandardProject();
    player.steel = 1;
    player.megaCredits = road.cost - 1;
    expect(road.getAdjustedCost(player)).eq(road.cost);
    expect(road.canAct(player)).is.false;
    player.megaCredits++;
    expect(road.canAct(player)).is.true;
    road.payAndExecute(player, Payment.of({megacredits: road.cost}));
    expect(player.megaCredits).eq(4);
    new CityStandardProject().onStandardProject(player);
    expect(player.megaCredits).eq(4);
  });
});
