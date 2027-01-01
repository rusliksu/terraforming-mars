import {expect} from 'chai';
import {EPIC_OVAL_PARAMETERS} from '@/common/GlobalParameterConfig';
import {SelectProjectCardToPlay} from '../../src/server/inputs/SelectProjectCardToPlay';
import {LunaTradeStation} from '../../src/server/cards/moon/LunaTradeStation';
import {BotanicalExperience} from '../../src/server/cards/pathfinders/BotanicalExperience';
import {computeCardImpact} from '../../src/server/models/cardImpact';
import {CardImpactLine} from '../../src/common/models/CardImpact';
import {Tag} from '../../src/common/cards/Tag';
import {IGame} from '../../src/server/IGame';
import {TestPlayer} from '../TestPlayer';
import {testGame} from '../TestGame';
import {addCity, maxOutOceans, runAllActions, setOxygenLevel, setTemperature} from '@tests/TestingUtils';
import {Insects} from '../../src/server/cards/base/Insects';
import {PowerGrid} from '../../src/server/cards/base/PowerGrid';
import {Worms} from '../../src/server/cards/base/Worms';
import {TollStation} from '../../src/server/cards/base/TollStation';
import {TerraformingGanymede} from '../../src/server/cards/base/TerraformingGanymede';
import {IoMiningIndustries} from '../../src/server/cards/base/IoMiningIndustries';
import {Asteroid} from '../../src/server/cards/base/Asteroid';
import {DeimosDown} from '../../src/server/cards/base/DeimosDown';
import {MiningExpedition} from '../../src/server/cards/base/MiningExpedition';
import {NitrogenRichAsteroid} from '../../src/server/cards/base/NitrogenRichAsteroid';
import {Insulation} from '../../src/server/cards/base/Insulation';
import {HiredRaiders} from '../../src/server/cards/base/HiredRaiders';
import {Sabotage} from '../../src/server/cards/base/Sabotage';
import {Zeppelins} from '../../src/server/cards/base/Zeppelins';
import {MedicalLab} from '../../src/server/cards/base/MedicalLab';
import {MartianRails} from '../../src/server/cards/base/MartianRails';
import {RoboticWorkforce} from '../../src/server/cards/base/RoboticWorkforce';
import {Mine} from '../../src/server/cards/base/Mine';
import {ProtectedHabitats} from '../../src/server/cards/base/ProtectedHabitats';
import {Virus} from '../../src/server/cards/base/Virus';
import {Birds} from '../../src/server/cards/base/Birds';
import {Greenhouses} from '@/server/cards/base/Greenhouses';
import {Moss} from '@/server/cards/base/Moss';
import {NitrophilicMoss} from '@/server/cards/base/NitrophilicMoss';
import {Potatoes} from '@/server/cards/promo/Potatoes';
import {Microbitic} from '@/server/cards/sillyfication/Microbitic';
import {GuerillaEcologists} from '@/server/cards/underworld/GuerillaEcologists';
import {ViralEnhancers} from '@/server/cards/base/ViralEnhancers';
import {Manutech} from '@/server/cards/venusNext/Manutech';
import {PowerPlant} from '@/server/cards/base/PowerPlant';
import {ImportedGHG} from '@/server/cards/base/ImportedGHG';
import {OptimalAerobraking} from '@/server/cards/base/OptimalAerobraking';
import {Payment} from '@/common/inputs/Payment';
import {cardsToModel} from '@/server/models/ModelUtils';
import {ImmigrationShuttles} from '../../src/server/cards/base/ImmigrationShuttles';

describe('cardImpact', () => {
  let game: IGame;
  let player: TestPlayer;
  let opponent: TestPlayer;

  beforeEach(() => {
    [game, player, opponent] = testGame(2);
  });

  function impact(card: Parameters<typeof computeCardImpact>[1]): ReadonlyArray<CardImpactLine> {
    return computeCardImpact(player, card) ?? [];
  }

  it('previews immediate stock separately from rebates and only on a playable project', () => {
    player.megaCredits = 44;
    player.heat = 5;
    const aerobraking = new OptimalAerobraking();
    player.playedCards.push(aerobraking);
    const asteroid = new Asteroid();
    const choice = new SelectProjectCardToPlay(player, [asteroid, new DeimosDown()], {enabled: [true, false]}).andThen(() => undefined);
    const [card, disabled] = choice.toModel(player).cards;
    expect(card.stockChanges).deep.eq([{source: asteroid.name, resource: 'titanium', amount: 2}]);
    expect(card.playCost?.rebates).deep.eq([{source: aerobraking.name, resources: [
      {resource: 'megacredits', amount: 3}, {resource: 'heat', amount: 3},
    ]}]);
    expect(disabled.stockChanges).eq(undefined);
    expect(cardsToModel(player, [asteroid], {showCalculatedCost: true})[0].stockChanges).eq(undefined);
    expect([player.megaCredits, player.titanium, player.heat]).deep.eq([44, 0, 5]);
    choice.process({type: 'projectCard', card: asteroid.name, payment: Payment.of({megacredits: 14})});
    runAllActions(game);
    expect([player.megaCredits, player.titanium, player.heat]).deep.eq([33, 2, 8]);
  });

  it('includes counted stock but excludes production, repeatable actions and attack choices', () => {
    addCity(player);
    addCity(opponent);
    opponent.megaCredits = 10;
    const cards = [new Greenhouses(), new Mine(), new MartianRails(), new HiredRaiders()];
    const models = new SelectProjectCardToPlay(player, cards).toModel(player).cards;
    expect(models.map((card) => card.stockChanges)).deep.eq([
      [{source: cards[0].name, resource: 'plants', amount: 2}], undefined, undefined, undefined,
    ]);
  });

  it('deducts plants consumed during play even when Viral Enhancers pays the last plant', () => {
    maxOutOceans(player, 3);
    player.megaCredits = 20;
    player.plants = 1;
    player.playedCards.push(new ViralEnhancers());
    const moss = new NitrophilicMoss();
    const choice = new SelectProjectCardToPlay(player, [moss]).andThen(() => undefined);
    const [model] = choice.toModel(player).cards;
    expect(model.stockChanges).deep.eq([{source: moss.name, resource: 'plants', amount: -2}]);
    expect(model.playCost?.rebates[0].resources).deep.eq([{resource: 'plants', amount: 1}]);
    choice.process({type: 'projectCard', card: moss.name, payment: Payment.of({megacredits: 8})});
    runAllActions(game);
    expect(player.plants).eq(0);
    const others = [new Moss(), new Potatoes(), new Microbitic(), new GuerillaEcologists()];
    const models = new SelectProjectCardToPlay(player, others).toModel(player).cards;
    expect(models.map((card) => card.stockChanges?.[0].amount)).deep.eq([-1, -2, -2, -4]);
  });

  it('counts immediate Manutech stock once, including track bonuses but excluding optional production', () => {
    const manutech = new Manutech();
    // Robotic Workforce can now choose between two different production boxes.
    player.playedCards.push(manutech, new PowerPlant());
    const gas = new ImportedGHG();
    setTemperature(game, -26);
    const cards = [gas, new Asteroid(), new Insulation(), new RoboticWorkforce()];
    const models = new SelectProjectCardToPlay(player, cards).toModel(player).cards;
    expect(models[0].stockChanges).deep.eq([
      {source: gas.name, resource: 'heat', amount: 3},
      {source: manutech.name, resource: 'heat', amount: 1},
    ]);
    expect(models[1].stockChanges).deep.include({source: manutech.name, resource: 'heat', amount: 1});
    expect(models[2].stockChanges).eq(undefined);
    expect(models[3].stockChanges).eq(undefined);
  });

  it('counts wild tags into "per tag" production and matches the real play', () => {
    setOxygenLevel(game, 6);
    player.tagsForTest = {[Tag.PLANT]: 2, [Tag.WILD]: 1};
    const card = new Insects();
    const [line] = impact(card);
    expect(line.basis).deep.eq({type: 'count', count: {kind: 'tag', tag: Tag.PLANT, own: 2, wild: 1, self: 0, others: false}});
    expect(line.gains).deep.eq([{resource: 'plants', amount: 3, production: true}]);

    card.play(player);
    runAllActions(game);
    expect(player.production.plants).eq(3);
  });

  it('counts the card itself when the text says "including this"', () => {
    player.tagsForTest = {[Tag.POWER]: 2};
    const card = new PowerGrid();
    const [line] = impact(card);
    expect(line.basis).deep.eq({type: 'count', count: {kind: 'tag', tag: Tag.POWER, own: 2, wild: 0, self: 1, others: false}});
    expect(line.gains).deep.eq([{resource: 'energy', amount: 3, production: true}]);
    card.play(player);
    expect(player.production.energy).eq(3);
  });

  it('divides with per and rounds down', () => {
    setOxygenLevel(game, 4);
    player.tagsForTest = {[Tag.MICROBE]: 3};
    const card = new Worms();
    const [line] = impact(card);
    expect(line.basis).deep.include({per: 2});
    expect(line.gains).deep.eq([{resource: 'plants', amount: 2, production: true}]);
    card.play(player);
    expect(player.production.plants).eq(2);
  });

  it('counts opponents\' tags raw (their wild tags do not count)', () => {
    opponent.tagsForTest = {[Tag.SPACE]: 3, [Tag.WILD]: 2};
    const [line] = impact(new TollStation());
    expect(line.basis).deep.eq({type: 'count', count: {kind: 'tag', tag: Tag.SPACE, own: 3, wild: 0, self: 0, others: true}});
    expect(line.gains).deep.eq([{resource: 'megacredits', amount: 3, production: true}]);
  });

  it('works out TR of Terraforming Ganymede with wild tags like its play code', () => {
    player.tagsForTest = {[Tag.JOVIAN]: 1, [Tag.WILD]: 1};
    const card = new TerraformingGanymede();
    const [line] = impact(card);
    expect(line.gains).deep.eq([{resource: 'tr', amount: 3}]);
    const before = player.terraformRating;
    card.play(player);
    expect(player.terraformRating - before).eq(3);
  });

  it('counts victory points without wild tags, like final scoring', () => {
    player.tagsForTest = {[Tag.JOVIAN]: 2, [Tag.WILD]: 1};
    const lines = impact(new IoMiningIndustries());
    expect(lines).has.length(1); // The fixed production is printed and left out
    expect(lines[0].basis).deep.eq({type: 'count', count: {kind: 'tag', tag: Tag.JOVIAN, own: 2, wild: 0, self: 1, others: false}});
    expect(lines[0].gains).deep.eq([{resource: 'vp', amount: 3}]);
  });

  it('leaves out effects that are printed on the card', () => {
    expect(impact(new Zeppelins())).has.length(1); // only the cities on Mars, not the fixed VP
    player.tagsForTest = {[Tag.BUILDING]: 7};
    const lines = impact(new MedicalLab());
    expect(lines).has.length(1);
    expect(lines[0].gains).deep.eq([{resource: 'megacredits', amount: 4, production: true}]);
  });

  it('shows the temperature bonuses crossed and matches the real play', () => {
    setTemperature(game, -26);
    const card = new DeimosDown();
    const bonus = impact(card).find((line) => line.basis.type === 'trackBonus');
    expect(bonus?.basis).deep.eq({type: 'trackBonus', parameter: 'temperature', values: [-24, -20]});
    expect(bonus?.gains).deep.eq([{resource: 'heat', amount: 2, production: true}]);
    card.play(player);
    runAllActions(game);
    expect(player.production.heat).eq(2);
  });

  it('only previews a bonus when the actual EPIC step crosses its threshold', () => {
    [game, player] = testGame(2, {globalParameters: EPIC_OVAL_PARAMETERS});
    setOxygenLevel(game, 5);
    setTemperature(game, -26);
    const bonus = () => impact(new MiningExpedition()).find((line) => line.basis.type === 'trackBonus');
    expect(bonus()).is.undefined;
    setOxygenLevel(game, 5.5);
    expect(bonus()?.gains).deep.eq([{resource: 'temperature', amount: 1}, {resource: 'tr', amount: 1}]);
    setTemperature(game, -25);
    expect(bonus()?.gains).to.deep.include({resource: 'heat', amount: 1, production: true});
  });

  it('uses whole EPIC track steps for the payment balance and the Manutech payout', () => {
    [game, player] = testGame(2, {globalParameters: EPIC_OVAL_PARAMETERS});
    const card = new MiningExpedition();
    const manutech = new Manutech();
    player.playedCards.push(manutech);
    player.cardsInHand.push(card);
    player.megaCredits = card.cost;
    const input = new SelectProjectCardToPlay(player, [card]).andThen(() => undefined);
    const preview = (oxygen: number, temperature: number) => {
      setOxygenLevel(game, oxygen);
      setTemperature(game, temperature);
      const model = input.toModel(player).cards[0];
      const tr = model.boardChanges?.find(({kind}) => kind === 'tr')?.amount;
      const heat = model.stockChanges?.find(({source, resource}) => source === manutech.name && resource === 'heat')?.amount ?? 0;
      return {tr, heat};
    };

    expect(preview(14.5, -25)).deep.eq({tr: 1, heat: 0});
    expect(preview(5, -26)).deep.eq({tr: 1, heat: 0});
    expect(preview(5.5, -26)).deep.eq({tr: 2, heat: 0});
    const expected = preview(5.5, -25);
    expect(expected).deep.eq({tr: 2, heat: 1});

    const before = player.terraformRating;
    input.process({type: 'projectCard', card: card.name, payment: Payment.of({megacredits: card.cost})});
    runAllActions(game);
    expect({tr: player.terraformRating - before, heat: player.heat}).deep.eq(expected);
  });

  it('follows the oxygen bonus into a temperature step and its own bonus', () => {
    setOxygenLevel(game, 7);
    setTemperature(game, -26);
    const bonus = impact(new MiningExpedition()).find((line) => line.basis.type === 'trackBonus');
    expect(bonus?.gains).deep.eq([
      {resource: 'temperature', amount: 1},
      {resource: 'tr', amount: 1},
      {resource: 'heat', amount: 1, production: true},
    ]);
  });

  it('skips a lunar count when the Moon board is absent', () => {
    expect(impact(new LunaTradeStation())).deep.eq([]);
  });

  it('previews reduced plant loss only on selectable projects without changing stock', () => {
    opponent.plants = 5;
    opponent.playedCards.push(new BotanicalExperience());
    const input = new SelectProjectCardToPlay(player, [new DeimosDown(), new Asteroid()], {enabled: [true, false]});
    const [enabled, disabled] = input.toModel(player).cards;
    expect(enabled.impact?.find((line) => line.basis.type === 'attack')?.targets?.[0].amount).eq(3);
    expect(disabled.impact).is.undefined;
    expect(opponent.plants).eq(5);
  });

  it('removes only what the opponent has and respects protection', () => {
    opponent.plants = 5;
    let line = impact(new DeimosDown()).find((l) => l.basis.type === 'attack');
    expect(line?.basis).deep.eq({type: 'attack', resource: 'plants', max: 8});
    expect(line?.targets).deep.eq([{player: {color: opponent.color, name: opponent.name}, amount: 5}]);

    opponent.playedCards.push(new ProtectedHabitats());
    line = impact(new Asteroid()).find((l) => l.basis.type === 'attack');
    expect(line?.targets).deep.eq([{player: {color: opponent.color, name: opponent.name}, amount: 0, protected: true}]);
  });

  it('keeps one line per attack option however many players there are', () => {
    const [game5, me, ...others] = testGame(5);
    others.forEach((other, index) => other.steel = index + 1);
    const lines = computeCardImpact(me, new Sabotage()) ?? [];
    expect(lines).has.length(1); // Only steel: nobody has titanium or M€
    expect(lines[0].targets?.map((t) => t.amount)).deep.eq([1, 2, 3, 4]);
    others[0].steel = 0;
    const [withEmpty] = computeCardImpact(me, new Sabotage()) ?? [];
    expect(withEmpty.targets?.map((t) => t.empty === true)).deep.eq([true, false, false, false]); // Keeps its column
    expect(game5.gameMode).to.eq('multiplayer');
  });

  it('applies the plant-tag threshold of Nitrogen-Rich Asteroid with wild tags', () => {
    player.tagsForTest = {[Tag.PLANT]: 2, [Tag.WILD]: 1};
    const card = new NitrogenRichAsteroid();
    const line = impact(card).find((l) => l.basis.type === 'threshold');
    expect(line?.gains).deep.eq([{resource: 'plants', amount: 4, production: true}]);
    card.play(player);
    runAllActions(game);
    expect(player.production.plants).eq(4);
  });

  it('offers the whole heat production for Insulation', () => {
    player.production.override({heat: 4});
    const [line] = impact(new Insulation());
    expect(line.basis).deep.eq({type: 'upTo', resource: 'heat', production: true, max: 4});
  });

  it('lists steal and removal options with the amount each opponent would lose', () => {
    opponent.steel = 3;
    opponent.megaCredits = 14;
    const raids = impact(new HiredRaiders());
    expect(raids.map((l) => [l.basis, l.targets?.map((t) => t.amount)])).deep.eq([
      [{type: 'attack', resource: 'steel', max: 2}, [2]],
      [{type: 'attack', resource: 'megacredits', max: 3}, [3]],
    ]);
    const sabotage = impact(new Sabotage());
    expect(sabotage.map((l) => l.targets?.map((t) => t.amount))).deep.eq([[3], [7]]);
  });

  it('shows animals Virus can take from one card', () => {
    const birds = new Birds();
    opponent.playedCards.push(birds);
    birds.resourceCount = 3;
    const line = impact(new Virus()).find((l) => l.basis.type === 'attack' && l.basis.resource === 'Animal');
    expect(line?.targets?.map((t) => t.amount)).deep.eq([2]);
  });

  it('counts the action of Martian Rails and the VP per 3 cities', () => {
    addCity(opponent);
    addCity(player);
    const [rails] = impact(new MartianRails());
    expect(rails.basis).deep.include({action: true});
    expect(rails.gains).deep.eq([{resource: 'megacredits', amount: 2}]);
    addCity(opponent);
    const [shuttles] = impact(new ImmigrationShuttles());
    expect(shuttles.gains).deep.eq([{resource: 'vp', amount: 1}]);
  });

  it('lists every card Robotic Workforce can copy, without ranking them', () => {
    player.playedCards.push(new Mine());
    const lines = impact(new RoboticWorkforce());
    expect(lines.map((l) => [l.basis, l.gains])).deep.eq([[{type: 'card', card: 'Mine'}, [{resource: 'steel', amount: 1, production: true}]]]);
  });
});
