import {CardType} from '@/common/cards/CardType';
import {expect} from 'chai';
import {Tag} from '@/common/cards/Tag';
import {DevelopmentManager} from '@/server/cards/delta/DevelopmentManager';
import {SocialHeating} from '@/server/cards/delta/SocialHeating';
import {DeltaProjectExpansion} from '@/server/delta/DeltaProjectExpansion';
import {testGame} from '../../TestGame';
import {addCity, fakeCard} from '../../TestingUtils';

describe('SocialHeating', () => {
  it('uses the printed tag and card type', () => {
    const card = new SocialHeating();
    expect(card.type).eq(CardType.ACTIVE);
    expect(card.tags).deep.eq([Tag.BUILDING]);
  });

  it('requires a city of your own', () => {
    const [, player, opponent] = testGame(2);
    const card = new SocialHeating();
    addCity(opponent);
    expect(card.canPlay(player)).is.false;
    addCity(player);
    expect(card.canPlay(player)).is.true;
  });

  it('gains heat for a free step', () => {
    const [, player] = testGame(2, {expansions: {deltaProject: true}});
    player.playedCards.push(new SocialHeating());
    DeltaProjectExpansion.advance(player, 1, {energyCost: 0});
    expect(player.heat).eq(1);
  });

  it('gives heat but no advancement bonus when the second marker retreats', () => {
    const [, player] = testGame(2, {expansions: {deltaProject: true}});
    player.playedCards.push(new SocialHeating(), new DevelopmentManager());
    player.epsilonDampleData = {position: 6, jovianBonus: false};
    player.energy = 2;

    DeltaProjectExpansion.retreatEpsilon(player, 2);

    expect(player.heat).eq(2);
    expect(player.megaCredits).eq(0);
  });

  it('gives the owner one heat per step an opponent advances', () => {
    const [, player, opponent] = testGame(2, {expansions: {deltaProject: true}});
    player.playedCards.push(new SocialHeating(), new DevelopmentManager());
    opponent.playedCards.push(fakeCard({tags: [Tag.BUILDING, Tag.POWER, Tag.EARTH]}));
    opponent.energy = 3;
    DeltaProjectExpansion.advance(opponent, 3);
    expect(player.heat).eq(3);
    expect(player.megaCredits).eq(0);
    expect(opponent.heat).eq(0);
  });
});
