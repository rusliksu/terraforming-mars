import {expect} from 'chai';
import {CardName} from '@/common/cards/CardName';
import {CardResource} from '@/common/CardResource';
import {CardType} from '@/common/cards/CardType';
import {Tag} from '@/common/cards/Tag';
import {Payment} from '@/common/inputs/Payment';
import {ColonyName} from '@/common/colonies/ColonyName';
import {cardsToModel} from '@/server/models/ModelUtils';
import {Phase} from '@/common/Phase';
import {PartyName} from '@/common/turmoil/PartyName';
import {newCard} from '@/server/createCard';
import {SelectProjectCardToPlay} from '@/server/inputs/SelectProjectCardToPlay';
import {projectRebates} from '@/server/models/projectRebates';
import {TechnologyDemonstration} from '@/server/cards/base/TechnologyDemonstration';
import {GMOContract} from '@/server/cards/turmoil/GMOContract';
import {AriAdore} from '@/server/cards/sillyfication/AriAdore';
import {InSpire} from '@/server/cards/pathfinders/InSpire';
import {testGame} from '../TestGame';
import {fakeCard, runAllActions, setRulingParty} from '../TestingUtils';

describe('Project rebates', () => {
  it('uses the printed price for CrediCor and still collects the full discounted cost', () => {
    const [game, player] = testGame(1);
    player.playedCards.push(newCard(CardName.CREDICOR), newCard(CardName.EARTH_CATAPULT), newCard(CardName.RESEARCH_OUTPOST));
    player.megaCredits = 17;
    player.titanium = 3;
    const project = fakeCard({cost: 20, tags: [Tag.SPACE]});
    const input = new SelectProjectCardToPlay(player, [project]).andThen(() => undefined);
    const [model] = input.toModel(player).cards;
    expect(model.calculatedCost).eq(17);
    expect(model.playCost).deep.eq({
      base: 20,
      changes: [{source: CardName.EARTH_CATAPULT, amount: -2}, {source: CardName.RESEARCH_OUTPOST, amount: -1}],
      rebates: [{source: CardName.CREDICOR, resources: [{resource: 'megacredits', amount: 4}]}],
    });
    expect(projectRebates(player, fakeCard({cost: 19}))).empty;
    const play = (megacredits: number) => input.process({
      type: 'projectCard', card: project.name, payment: Payment.of({megacredits, titanium: 3}),
    });
    expect(() => play(4)).to.throw(/Did not spend enough/);
    expect(player.megaCredits).eq(17);
    play(8);
    expect(player.megaCredits).eq(9);
    expect(player.titanium).eq(0);
    runAllActions(game);
    expect(player.megaCredits).eq(13);
  });

  it('collects only applicable sources on private choices, including colony discounts and city taxes', () => {
    const [, player, opponent] = testGame(2);
    player.playedCards.push(newCard(CardName.SPACE_STATION));
    player.colonies.cardDiscount = 1;
    opponent.playedCards.push(newCard(CardName.BLOCKHOUSE));
    const city = fakeCard({cost: 15, tags: [Tag.CITY]});
    const [regular] = cardsToModel(player, [city], {showCalculatedCost: true});
    const [choice] = new SelectProjectCardToPlay(player, [city]).toModel(player).cards;
    expect(regular.playCost).eq(undefined);
    expect(regular.calculatedCost).eq(17);
    expect(choice.calculatedCost).eq(regular.calculatedCost);
    expect(choice.playCost?.changes).deep.eq([
      {source: ColonyName.IAPETUS, amount: -1},
      {source: CardName.BLOCKHOUSE, amount: 3},
    ]);
  });

  it('matches the actual returns from a space event, even at a zero price', () => {
    const [game, player] = testGame(1);
    player.playedCards.push(...[CardName.EARTH_CATAPULT, CardName.RESEARCH_OUTPOST, CardName.SPACE_STATION,
      CardName.MEDIA_GROUP, CardName.OPTIMAL_AEROBRAKING, CardName.PALLADIN_SHIPPING].map(newCard));
    const card = new TechnologyDemonstration();
    const [model] = new SelectProjectCardToPlay(player, [card]).toModel(player).cards;
    expect(model.calculatedCost).eq(0);
    expect(model.playCost?.rebates).deep.eq([
      {source: CardName.MEDIA_GROUP, resources: [{resource: 'megacredits', amount: 3}]},
      {source: CardName.OPTIMAL_AEROBRAKING, resources: [{resource: 'megacredits', amount: 3}, {resource: 'heat', amount: 3}]},
      {source: CardName.PALLADIN_SHIPPING, resources: [{resource: 'titanium', amount: 1}]},
    ]);
    expect(projectRebates(player, fakeCard({tags: [Tag.SPACE]}))).empty;
    player.playCard(card);
    runAllActions(game);
    expect([player.megaCredits, player.heat, player.titanium]).deep.eq([6, 3, 1]);
  });

  it('counts tags on the project itself and leaves unavailable projects alone', () => {
    const [, player] = testGame(1);
    const card = new GMOContract();
    const [model, disabled] = new SelectProjectCardToPlay(player, [card, new TechnologyDemonstration()], {enabled: [true, false]}).toModel(player).cards;
    expect(model.playCost?.rebates).deep.eq([{source: card.name, resources: [{resource: 'megacredits', amount: 2}]}]);
    expect(disabled.playCost).eq(undefined);
    expect(player.playedCards).has.length(0);
  });

  it('excludes optional rewards from Splice and Viral Enhancers but retains the owner payment', () => {
    const [, player, opponent] = testGame(2);
    player.playedCards.push(newCard(CardName.VIRAL_ENHANCERS));
    opponent.playedCards.push(newCard(CardName.SPLICE));
    const storage = fakeCard({tags: [Tag.MICROBE], resourceType: CardResource.MICROBE});
    expect(projectRebates(player, storage)).empty;
    expect(projectRebates(player, fakeCard({tags: [Tag.MICROBE, Tag.MICROBE]}))).deep.eq([
      {source: CardName.VIRAL_ENHANCERS, resources: [{resource: 'plants', amount: 2}]},
      {source: CardName.SPLICE, resources: [{resource: 'megacredits', amount: 4}]},
    ]);
    expect(projectRebates(opponent, storage)).deep.eq([
      {source: CardName.SPLICE, resources: [{resource: 'megacredits', amount: 2}]},
    ]);
  });

  it('checks remaining SpireTech resources without spending them during previews', () => {
    const [, player] = testGame(1);
    const spire = newCard(CardName.SPIRE_TECH);
    player.playedCards.push(spire);
    const card = fakeCard({tags: [Tag.SPACE], type: CardType.EVENT});
    expect(projectRebates(player, card)).empty;
    spire.resourceCount = 1;
    expect(projectRebates(player, card)).deep.eq([
      {source: spire.name, resources: [{resource: 'megacredits', amount: 1}, {resource: 'titanium', amount: 1}]},
    ]);
    expect(spire.resourceCount).eq(1);
  });

  it('uses the current side of Cost Index without flipping it or consuming its data', () => {
    const [game, player] = testGame(1);
    const index = newCard(CardName.COST_INDEX);
    player.playedCards.push(index);
    const cheap = fakeCard({cost: 5});
    expect(projectRebates(player, cheap)).empty;
    player.playCard(fakeCard({cost: 9}));
    runAllActions(game);
    expect(projectRebates(player, fakeCard({cost: 0}))).empty;
    expect(projectRebates(player, fakeCard({cost: 9}))).empty;
    expect(projectRebates(player, cheap)).deep.eq([
      {source: index.name, resources: [{resource: 'megacredits', amount: 5}]},
    ]);
    expect(index.resourceCount).eq(9);
    player.playCard(cheap);
    runAllActions(game);
    expect([index.resourceCount, player.megaCredits]).deep.eq([4, 5]);
  });

  it('shows only the front-side payment from Cutout Networks to its owner', () => {
    const [game, player, opponent] = testGame(2);
    player.playedCards.push(newCard(CardName.CUTOUT_NETWORKS));
    const drop = fakeCard({name: CardName.DEAD_DROP, type: CardType.EVENT});
    expect(projectRebates(opponent, drop)).empty;
    expect(projectRebates(player, drop)).deep.eq([
      {source: CardName.CUTOUT_NETWORKS, resources: [{resource: 'megacredits', amount: 5}]},
    ]);
    player.onCardPlayed(drop);
    runAllActions(game);
    expect(player.megaCredits).eq(5);
    expect(projectRebates(player, drop)).empty;
  });

  it('counts each newly seen Ari-Adore tag in order without changing its history', () => {
    const [, player] = testGame(1);
    const ari = new AriAdore();
    player.playedCards.push(ari);
    ari.allTags.add(Tag.PLANT);
    const tags = [Tag.SPACE, Tag.SPACE, Tag.PLANT, Tag.EARTH, Tag.WILD];
    const project = fakeCard({tags});
    expect(projectRebates(player, fakeCard({tags, type: CardType.EVENT}))).empty;
    expect(projectRebates(player, fakeCard({tags: [Tag.CLONE]}))).empty;
    expect(projectRebates(player, project)).deep.eq([
      {source: ari.name, resources: [{resource: 'megacredits', amount: 5}]},
    ]);
    expect(ari.allTags.size).eq(1);
    player.playCard(project);
    expect(player.megaCredits).eq(5);
  });

  it('excludes optional Ecotec plants on existing and incoming microbe storage', () => {
    const [, player] = testGame(1);
    player.playedCards.push(newCard(CardName.ECOTEC));
    const plant = fakeCard({tags: [Tag.PLANT]});
    const microbes = fakeCard({tags: [Tag.MICROBE], resourceType: CardResource.MICROBE});
    expect(projectRebates(player, plant)).deep.eq([
      {source: CardName.ECOTEC, resources: [{resource: 'plants', amount: 1}]},
    ]);
    expect(projectRebates(player, microbes)).empty;
    player.playedCards.push(microbes);
    expect(projectRebates(player, plant)).empty;
  });

  it('counts only forced withdrawals from InSpire', () => {
    const [game, player] = testGame(1);
    const inspire = new InSpire();
    player.playedCards.push(inspire);
    inspire.data = {steel: 1, titanium: 2};
    const space = fakeCard({tags: [Tag.SPACE]});
    expect(projectRebates(player, fakeCard({tags: [Tag.BUILDING]}))).empty;
    expect(projectRebates(player, fakeCard({tags: [Tag.BUILDING, Tag.BUILDING]}))).deep.eq([
      {source: inspire.name, resources: [{resource: 'steel', amount: 1}]},
    ]);
    expect(projectRebates(player, space)).deep.eq([
      {source: inspire.name, resources: [{resource: 'titanium', amount: 1}]},
    ]);
    expect(inspire.data).deep.eq({steel: 1, titanium: 2});
    player.playCard(space);
    runAllActions(game);
    expect(player.titanium).eq(1);
    expect(projectRebates(player, space)).empty;
  });

  it('counts the ruling policy once for a building with two building tags', () => {
    const [game, player] = testGame(2, {expansions: {turmoil: true}});
    game.phase = Phase.ACTION;
    setRulingParty(game, PartyName.MARS, 'mp02');
    const card = fakeCard({tags: [Tag.BUILDING, Tag.BUILDING]});
    expect(projectRebates(player, card)).deep.eq([
      {source: PartyName.MARS, resources: [{resource: 'megacredits', amount: 2}]},
    ]);
    game.phase = Phase.RESEARCH;
    expect(projectRebates(player, card)).empty;
  });
});
