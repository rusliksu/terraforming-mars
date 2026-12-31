import {expect} from 'chai';
import {SpaceBonus} from '@/common/boards/SpaceBonus';
import {SpaceType} from '@/common/boards/SpaceType';
import {CardName} from '@/common/cards/CardName';
import {Tag} from '@/common/cards/Tag';
import {CardResource} from '@/common/CardResource';
import {Payment} from '@/common/inputs/Payment';
import {NamedMoonSpaces} from '@/common/moon/NamedMoonSpaces';
import {Phase} from '@/common/Phase';
import {TileType} from '@/common/TileType';
import {PartyName} from '@/common/turmoil/PartyName';
import {MartianSamples} from '@/server/cards/corporatebetterments/MartianSamples';
import {Callisto} from '@/server/colonies/Callisto';
import {Triton} from '@/server/colonies/Triton';
import {newCard, newProjectCard} from '@/server/createCard';
import {SelectProjectCardToPlay} from '@/server/inputs/SelectProjectCardToPlay';
import {cardsToModel} from '@/server/models/ModelUtils';
import {MoonExpansion} from '@/server/moon/MoonExpansion';
import {testGame} from '@tests/TestGame';
import {addCity, runAllActions, setRulingParty, setTemperature, setVenusScaleLevel} from '@tests/TestingUtils';

describe('Project payment effects', () => {
  function setup(name: CardName, tableau: Array<CardName> = [], moon = false) {
    const [game, player, opponent] = testGame(2, {
      skipInitialShuffling: true,
      expansions: {colonies: true, venus: true, prelude2: true, promo: true, moon},
    });
    game.phase = Phase.ACTION;
    player.megaCredits = 80;
    const project = newProjectCard(name);
    if (!project) {
      throw new Error('Missing project ' + name);
    }
    player.cardsInHand.push(project);
    for (const source of tableau) {
      player.playedCards.push(newCard(source));
    }
    const input = new SelectProjectCardToPlay(player, [project]).andThen(() => undefined);
    const preview = () => input.toModel(player).cards[0];
    const play = (megacredits: number) => {
      input.process({type: 'projectCard', card: name, payment: Payment.of({megacredits})});
      runAllActions(game);
    };
    return {game, player, opponent, project, preview, play};
  }

  it('balances automatic card-resource triggers once and only on a private playable project', () => {
    const {player, project, preview, play} = setup(CardName.IMPORTED_NITROGEN, [
      CardName.MEAT_INDUSTRY, CardName.TOPSOIL_CONTRACT, CardName.TARDIGRADES, CardName.PETS,
      CardName.TERRAFORMING_DEAL, CardName.OPTIMAL_AEROBRAKING, CardName.MEDIA_GROUP,
    ]);
    const before = player.stock.asUnits();
    const card = preview();
    expect(preview()).deep.eq(card);
    expect(player.stock.asUnits()).deep.eq(before);
    expect(player.resourcesOnCard(CardName.PETS)).eq(0);
    expect(player.resourcesOnCard(CardName.TARDIGRADES)).eq(0);
    expect(card.stockChanges?.map(({source, resource, amount}) => [source, resource, amount])).deep.members([
      [project.name, 'plants', 4],
      [CardName.TOPSOIL_CONTRACT, 'megacredits', 3],
      [CardName.MEAT_INDUSTRY, 'megacredits', 4],
      [CardName.TERRAFORMING_DEAL, 'megacredits', 2],
    ]);
    expect(card.playCost?.rebates.map(({source}) => source)).deep.members([CardName.OPTIMAL_AEROBRAKING, CardName.MEDIA_GROUP]);
    expect(card.boardChanges?.filter(({kind}) => kind === 'token').map(({resource, amount}) => [resource, amount]))
      .deep.members([[CardResource.ANIMAL, 2], [CardResource.MICROBE, 3]]);
    expect(card.boardChanges?.some(({kind}) => kind === 'tag')).eq(false);
    expect(card.stockChoices).eq(undefined);
    const disabled = new SelectProjectCardToPlay(player, [project], {enabled: [false]}).toModel(player).cards[0];
    for (const other of [disabled, cardsToModel(player, [project], {showCalculatedCost: true})[0]]) {
      expect(other.stockChanges).eq(undefined);
      expect(other.stockChoices).eq(undefined);
      expect(other.boardChanges).eq(undefined);
    }
    play(23);
    expect([player.megaCredits, player.plants, player.heat, player.terraformRating]).deep.eq([72, 4, 3, 21]);
    expect(player.resourcesOnCard(CardName.PETS)).eq(2);
    expect(player.resourcesOnCard(CardName.TARDIGRADES)).eq(3);
  });

  it('uses the fixed Noctis space and combines city triggers with printed production', () => {
    const {player, preview, play} = setup(CardName.NOCTIS_CITY, [CardName.THARSIS_REPUBLIC, CardName.ROVER_CONSTRUCTION]);
    player.production.add('energy', 3);
    const card = preview();
    expect(card.stockChanges?.map(({resource, amount}) => [resource, amount])).deep.members([
      ['megacredits', 2], ['megacredits', 3], ['plants', 2],
    ]);
    expect(card.boardChanges?.filter(({kind}) => kind === 'production').map(({resource, before, amount}) => [resource, before, amount]))
      .deep.members([['energy', 3, -1], ['megacredits', 0, 4]]);
    expect(card.boardChanges).to.deep.include({kind: 'cities', before: 0, amount: 1});
    expect(card.boardChanges).to.deep.include({kind: 'tag', tag: Tag.CITY, before: 0, amount: 1});
    expect(card.stockChoices).eq(undefined);
    play(18);
    expect([player.megaCredits, player.plants, player.production.energy, player.production.megacredits]).deep.eq([67, 2, 2, 4]);
  });

  it('caps Venus, TR and the three credit triggers at the remaining steps', () => {
    for (const [level, steps] of [[22, 3], [28, 1], [30, 0]]) {
      const {game, player, preview, play} = setup(CardName.GIANT_SOLAR_SHADE,
        [CardName.APHRODITE, CardName.VENUS_CONTRACT, CardName.TERRAFORMING_DEAL]);
      setVenusScaleLevel(game, level);
      const card = preview();
      expect(card.boardChanges?.find(({kind}) => kind === 'tr')?.amount ?? 0).eq(steps);
      expect(card.stockChanges?.reduce((total, entry) => total + entry.amount, 0) ?? 0).eq(7 * steps);
      play(27);
      expect([player.megaCredits, player.terraformRating]).deep.eq([53 + steps * 7, 20 + steps]);
    }
  });

  it('charges a shared choice cost once and leaves both different rewards outside the balance', () => {
    const {player, preview} = setup(CardName.VOLCANIC_MINERALS);
    player.heat = 8;
    const card = preview();
    expect(card.stockChanges).deep.eq([{source: card.name, resource: 'heat', amount: -4}]);
    expect(card.stockChoices?.[0].outcomes.map(({amounts}) => amounts)).deep.eq([
      [{resource: 'titanium', amount: 4}], [{resource: 'steel', amount: 6}],
    ]);
  });

  it('keeps ocean placement and its triggered rewards in the Asteroid Resources ocean option', () => {
    const {player, preview} = setup(CardName.ASTEROID_RESOURCES, [CardName.ARCTIC_ALGAE, CardName.TERRAFORMING_DEAL]);
    player.energy = 3;
    const card = preview();
    expect(card.stockChanges).deep.eq([{source: card.name, resource: 'energy', amount: -3}]);
    const options = card.stockChoices?.[0].outcomes;
    expect(options?.[0].amounts).deep.eq([
      {resource: 'steel', amount: 1, production: true}, {resource: 'titanium', amount: 1, production: true},
    ]);
    expect(options?.[1].amounts).to.deep.include({resource: 'tr', amount: 1});
    expect(options?.[1].amounts).to.deep.include({resource: 'plants', amount: 2, source: CardName.ARCTIC_ALGAE});
    expect(options?.[1].amounts).to.deep.include({resource: 'megacredits', amount: 2, source: CardName.TERRAFORMING_DEAL});
    expect(card.boardChanges?.some(({kind}) => kind === 'tr')).eq(false);
  });

  it('credits the guaranteed animal separately from the optional Viral Enhancers animal', () => {
    const {preview} = setup(CardName.PETS, [CardName.VIRAL_ENHANCERS, CardName.MEAT_INDUSTRY]);
    const card = preview();
    expect(card.stockChanges).deep.eq([{source: CardName.MEAT_INDUSTRY, resource: 'megacredits', amount: 2, rebate: true}]);
    expect(card.stockChoices?.[0].outcomes.map((option) => option.amounts.map(({resource, amount}) => [resource, amount])))
      .deep.eq([[['plants', 1]], [[CardResource.ANIMAL, 1], ['megacredits', 2]]]);
  });

  it('keeps the reserve separate and only offers real recipients for the heat exchange', () => {
    const {preview, player} = setup(CardName.LOCAL_HEAT_TRAPPING, [CardName.MEAT_INDUSTRY]);
    player.heat = 8;
    expect(preview().stockChanges).deep.eq([{source: CardName.LOCAL_HEAT_TRAPPING, resource: 'plants', amount: 4}]);
    player.playedCards.push(newCard(CardName.PETS));
    const card = preview();
    expect(card.reserveUnits?.heat).eq(5);
    expect(card.stockChanges).eq(undefined);
    expect(card.stockChoices?.[0].outcomes[1].amounts).to.deep.include({resource: 'megacredits', amount: 4, source: CardName.MEAT_INDUSTRY});
  });

  it('distinguishes a forced copy from different production choices', () => {
    const {preview, player} = setup(CardName.ROBOTIC_WORKFORCE, [CardName.MANUTECH]);
    expect(preview().stockChanges).deep.eq([{source: CardName.MANUTECH, resource: 'steel', amount: 1}]);
    player.playedCards.push(newCard(CardName.POWER_PLANT));
    const choice = preview();
    expect(choice.stockChanges).eq(undefined);
    expect(choice.stockChoices?.[0].outcomes.map((item) => item.label)).deep.members([CardName.MANUTECH, CardName.POWER_PLANT]);
  });

  it('does not turn a fleet, protection, card points or future discounts into stock', () => {
    const {player, preview} = setup(CardName.SKY_DOCKS, [CardName.EARTH_OFFICE, CardName.ACQUIRED_COMPANY]);
    const card = preview();
    expect(card.stockChanges).eq(undefined);
    expect(card.boardChanges).to.deep.include({kind: 'fleets', before: 1, amount: 1});
    expect(card.boardChanges).to.deep.include({kind: 'cardVp', amount: 2});
    expect(card.boardChanges?.find(({kind}) => kind === 'discount')?.amount).eq(1);
    expect(player.colonies.getFleetSize()).eq(1);
    const shields = setup(CardName.PROTECTED_HABITATS).preview().boardChanges;
    expect(shields?.filter((item) => item.kind === 'protection').map((item) => item.resource))
      .deep.members(['plants', CardResource.MICROBE, CardResource.ANIMAL]);
  });

  it('previews the limited Pharmacy Union loss after payment', () => {
    const {player, preview, play} = setup(CardName.TARDIGRADES, [CardName.PHARMACY_UNION]);
    player.megaCredits = 6;
    const card = preview();
    expect(card.stockChanges).deep.eq([{source: CardName.PHARMACY_UNION, resource: 'megacredits', amount: -4, afterPayment: 'limited'}]);
    expect(card.boardChanges).to.deep.include({
      kind: 'token', before: 0, amount: 1, resource: CardResource.DISEASE, source: CardName.PHARMACY_UNION,
    });
    play(4);
    expect(player.megaCredits).eq(0);
    expect(player.resourcesOnCard(CardName.PHARMACY_UNION)).eq(1);
  });

  it('quotes the amount that can be spent before optional actions disappear', () => {
    const {player, preview} = setup(CardName.MINE, [CardName.SMELTING_PODS]);
    player.steel = 5;
    const action = preview().stockChoices?.find(({source}) => source === CardName.SMELTING_PODS);
    expect(action?.maxPayment).deep.eq({resource: 'steel', amount: 1});
    expect(action?.outcomes[0].amounts).deep.eq([
      {resource: 'steel', amount: -4}, {resource: 'heat', amount: 2, production: true},
    ]);
    player.steel = 3;
    expect(preview().stockChoices).eq(undefined);
  });
  it('deducts a guaranteed Reds fee only when there is no separate choice of currency', () => {
    const [game, player] = testGame(2, {skipInitialShuffling: true, expansions: {turmoil: true}});
    setRulingParty(game, PartyName.REDS, 'rp01');
    player.megaCredits = 30;
    const project = newProjectCard(CardName.RELEASE_OF_INERT_GASES);
    if (!project) {
      throw new Error('Missing Release of Inert Gases');
    }
    player.cardsInHand.push(project);
    expect(player.canPlay(project)).eq(true);
    const input = new SelectProjectCardToPlay(player, [project]).andThen(() => undefined);
    const preview = () => input.toModel(player).cards[0];
    const fee = {resource: 'megacredits', amount: -6, source: 'Reds'};
    expect(preview().stockChanges).to.deep.include(fee);
    player.canUseHeatAsMegaCredits = true;
    player.heat = 3;
    expect(preview().stockChanges ?? []).not.to.deep.include(fee);
    expect(preview().stockChoices?.[0].outcomes[0].amounts).deep.eq([{resource: 'payment', amount: 6, source: 'Reds'}]);
    player.canUseHeatAsMegaCredits = false;
    input.process({type: 'projectCard', card: project.name, payment: Payment.of({megacredits: 14})});
    runAllActions(game);
    expect([player.megaCredits, player.terraformRating]).deep.eq([10, 22]);
  });

  it('counts both Ecology Research awards and their automatic rebates when both destinations exist', () => {
    const {player, preview, play} = setup(CardName.ECOLOGY_RESEARCH, [
      CardName.PETS, CardName.TARDIGRADES, CardName.MEAT_INDUSTRY, CardName.TOPSOIL_CONTRACT,
    ]);
    const card = preview();
    expect(card.stockChanges?.map(({source, amount}) => [source, amount])).deep.members([
      [CardName.MEAT_INDUSTRY, 2], [CardName.TOPSOIL_CONTRACT, 2],
    ]);
    expect(card.boardChanges?.filter(({kind}) => kind === 'token').map(({source, amount}) => [source, amount]))
      .deep.members([[CardName.PETS, 1], [CardName.TARDIGRADES, 2]]);
    play(21);
    expect([player.megaCredits, player.resourcesOnCard(CardName.PETS), player.resourcesOnCard(CardName.TARDIGRADES)]).deep.eq([63, 1, 2]);
  });

  it('promotes only the shared reward until Atmoscoop has just one legal track left', () => {
    const {game, player, preview, play} = setup(CardName.ATMOSCOOP,
      [CardName.RESEARCH, CardName.SEARCH_FOR_LIFE, CardName.APHRODITE, CardName.TERRAFORMING_DEAL]);
    const both = preview();
    expect(both.stockChanges).deep.eq([{source: CardName.TERRAFORMING_DEAL, resource: 'megacredits', amount: 4, rebate: true}]);
    expect(both.stockChoices?.[0].outcomes).deep.eq([
      {label: 'Temperature', amounts: []},
      {label: 'Venus', amounts: [{resource: 'megacredits', amount: 4, source: CardName.APHRODITE}]},
    ]);
    setTemperature(game, 8);
    const forced = preview();
    expect(forced.stockChoices).eq(undefined);
    expect(forced.stockChanges?.map(({source, amount}) => [source, amount]))
      .deep.members([[CardName.TERRAFORMING_DEAL, 4], [CardName.APHRODITE, 4]]);
    play(22);
    expect([player.megaCredits, player.terraformRating]).deep.eq([66, 22]);
  });

  it('includes the minimum Venus Tradeship purchase and limits the remaining choice by stock', () => {
    const {player, preview} = setup(CardName.VENUS_TRADESHIP, [CardName.FLOATING_HABS, CardName.AERIAL_MAPPERS]);
    const card = preview();
    expect(card.stockChanges).deep.eq([{source: card.name, resource: 'megacredits', amount: -2}]);
    expect(card.boardChanges?.find(({kind}) => kind === 'token')?.amount).eq(1);
    expect(card.stockChoices?.[0].outcomes.map((item) => item.amounts)).deep.eq([
      [], [{resource: 'megacredits', amount: -2}, {resource: CardResource.FLOATER, amount: 1}],
    ]);
    player.megaCredits = 3;
    expect(preview().stockChoices).eq(undefined);
  });

  it('quotes the data change on both sides of Cost Index without flipping it during preview', () => {
    const {player, preview, play} = setup(CardName.MINE, [CardName.COST_INDEX]);
    expect(preview().boardChanges?.find(({kind}) => kind === 'token')?.amount).eq(4);
    expect(player.resourcesOnCard(CardName.COST_INDEX)).eq(0);
    play(4);
    expect(player.resourcesOnCard(CardName.COST_INDEX)).eq(4);
    const project = newProjectCard(CardName.DUST_SEALS);
    if (!project) {
      throw new Error('Missing Dust Seals');
    }
    player.cardsInHand.push(project);
    const input = new SelectProjectCardToPlay(player, [project]).andThen(() => undefined);
    const card = input.toModel(player).cards[0];
    expect(card.boardChanges).to.deep.include({kind: 'token', resource: CardResource.DATA, amount: -2, before: 4, source: CardName.COST_INDEX});
    expect(card.playCost?.rebates).deep.eq([{source: CardName.COST_INDEX, resources: [{resource: 'megacredits', amount: 5}]}]);
    input.process({type: 'projectCard', card: project.name, payment: Payment.of({megacredits: 2})});
    runAllActions(player.game);
    expect([player.megaCredits, player.resourcesOnCard(CardName.COST_INDEX)]).deep.eq([79, 2]);
  });

  it('keeps self-targeted production loss conditional when another city owner can be selected', () => {
    const {player, opponent, preview} = setup(CardName.POTHOLE);
    addCity(player, '09');
    expect(preview().boardChanges?.find(({kind}) => kind === 'production')?.amount).eq(-1);
    addCity(opponent, '31');
    const card = preview();
    expect(card.boardChanges?.some(({kind}) => kind === 'production')).eq(false);
    expect(card.stockChoices?.[0].outcomes.map((item) => item.amounts)).deep.eq([[], [{resource: 'megacredits', amount: -1, production: true}]]);
  });
  it('uses the actual mining spaces for both production and placement income', () => {
    const {game, player, preview, play} = setup(CardName.MINING_RIGHTS, [CardName.MANUTECH]);
    const options = preview().stockChoices?.find((choice) => choice.source === CardName.MINING_RIGHTS)?.outcomes;
    expect(options?.map((row) => row.amounts[0].resource)).deep.members(['steel', 'titanium']);
    const spaces = game.board.getAvailableSpacesOnLand(player);
    for (const space of spaces) {
      space.bonus = [];
    }
    const only = spaces[0];
    only.bonus = [SpaceBonus.TITANIUM];
    const fixed = preview();
    expect(fixed.boardChanges?.find(({kind}) => kind === 'production')).to.deep.include({resource: 'titanium', amount: 1});
    expect(fixed.stockChanges?.filter(({resource}) => resource === 'titanium').map(({source, amount}) => [source, amount]))
      .deep.members([['Placement bonus', 1], [CardName.MANUTECH, 1]]);
    play(9);
    player.process({type: 'space', spaceId: only.id});
    runAllActions(game);
    expect([player.titanium, player.production.titanium]).deep.eq([2, 1]);
  });

  it('distinguishes the mandatory first swap from additional steel the player chooses to exchange', () => {
    const {player, opponent, preview} = setup(CardName.SWAPEROO);
    player.steel = 3;
    opponent.titanium = 4;
    const card = preview();
    expect(card.stockChanges?.map(({resource, amount}) => [resource, amount])).deep.eq([['steel', -1], ['titanium', 1]]);
    expect(card.stockChoices?.[0].outcomes[0].amounts).deep.eq([
      {resource: 'steel', amount: -2, upTo: true}, {resource: 'titanium', amount: 2, upTo: true},
    ]);
    opponent.titanium = 1;
    expect(preview().stockChoices).eq(undefined);
  });

  it('shows the forced corruption transfer when no blackmail target can choose to pay', () => {
    const {player, opponent, preview} = setup(CardName.CORPORATE_BLACKMAIL);
    player.underworldData.corruption = 1;
    opponent.underworldData.corruption = 3;
    opponent.megaCredits = 9;
    expect(preview().boardChanges).to.deep.include({kind: 'corruption', before: 1, amount: 2});
    opponent.megaCredits++;
    expect(preview().boardChanges?.some(({kind}) => kind === 'corruption')).eq(false);
    expect(preview().stockChoices?.[0].outcomes.map(({amounts}) => amounts[0].amount)).deep.eq([10, 2]);
  });

  it('deducts a card resource alongside the Soil Enrichment plant gain', () => {
    const {player, preview, play} = setup(CardName.SOIL_ENRICHMENT);
    const target = newCard(CardName.TARDIGRADES);
    target.resourceCount = 2;
    player.playedCards.push(target);
    const card = preview();
    expect(card.stockChanges).deep.eq([{resource: 'plants', amount: 5, source: card.name}]);
    expect(card.boardChanges).to.deep.include({kind: 'token', resource: CardResource.MICROBE, source: target.name, before: 2, amount: -1});
    play(6);
    expect([target.resourceCount, player.plants]).deep.eq([1, 5]);
  });

  it('moves a colony bonus into the balance only when the destination is known', () => {
    const {game, player, preview, play} = setup(CardName.TRADING_COLONY, [CardName.MANUTECH]);
    const triton = new Triton();
    game.colonies = [new Callisto(), triton];
    const open = preview();
    expect(open.stockChanges).eq(undefined);
    expect(open.boardChanges).to.deep.include({kind: 'colonies', before: 0, amount: 1});
    const options = open.stockChoices?.[0].outcomes;
    expect(options?.map((row) => row.label)).deep.eq(['Callisto', 'Triton']);
    expect(options?.[0].amounts).deep.eq([
      {resource: 'energy', amount: 1, production: true}, {resource: 'energy', amount: 1, source: CardName.MANUTECH},
    ]);
    game.colonies = [triton];
    const fixed = preview();
    expect(fixed.stockChoices).eq(undefined);
    expect(fixed.stockChanges).deep.eq([{resource: 'titanium', amount: 3, source: 'Triton'}]);
    play(18);
    player.process({type: 'colony', colonyName: triton.name});
    runAllActions(game);
    expect([player.titanium, player.getColoniesCount()]).deep.eq([3, 1]);
  });

  it('counts the two returned events even before selecting their names for Astra Mechanica', () => {
    const {game, player, preview, play} = setup(CardName.ASTRA_MECHANICA, [CardName.BRIBED_COMMITTEE, CardName.INVENTION_CONTEST]);
    const card = preview();
    expect(card.boardChanges).to.deep.include({kind: 'hand', before: 1, amount: 1});
    expect(card.boardChanges).to.deep.include({kind: 'event', before: 2, amount: -2});
    play(7);
    player.process({type: 'card', cards: [CardName.INVENTION_CONTEST, CardName.BRIBED_COMMITTEE]});
    runAllActions(game);
    expect([player.cardsInHand.length, player.getPlayedEventsCount()]).deep.eq([2, 0]);
  });

  it('deducts the played card before counting guaranteed selections or random reveals', () => {
    const charity = setup(CardName.CHARITY_DONATION);
    expect(charity.preview().boardChanges?.some(({kind}) => kind === 'hand')).eq(false);
    const cartel = setup(CardName.COMPANY_CARTEL);
    expect(cartel.preview().boardChanges).to.deep.include({kind: 'hand', before: 1, amount: 1});
    const reveal = setup(CardName.INGEGNERI_SPAZIALI).preview();
    expect(reveal.boardChanges).to.deep.include({kind: 'hand', before: 1, amount: -1});
    expect(reveal.stockChoices?.[0].outcomes[0].amounts).deep.eq([{resource: 'cards', amount: 10, upTo: true}]);
  });

  it('keeps research purchases optional and uses the individual card price and buying power', () => {
    const {player, opponent, preview} = setup(CardName.RESEARCH_PHASE);
    player.megaCredits = 9;
    opponent.megaCredits = 6;
    player.cardCost = 4;
    const card = preview();
    expect(card.stockChanges).eq(undefined);
    expect(card.boardChanges).to.deep.include({kind: 'hand', before: 1, amount: -1});
    expect(card.stockChoices).deep.eq([{
      source: CardName.RESEARCH_PHASE, count: 2,
      outcomes: [{amounts: [{resource: 'payment', amount: 4}, {resource: 'cards', amount: 1}]}, {amounts: []}],
    }]);
    player.cardCost = 0;
    expect(preview().stockChoices?.[0]).deep.eq({
      source: CardName.RESEARCH_PHASE, count: 4, outcomes: [{amounts: [{resource: 'cards', amount: 1}]}, {amounts: []}],
    });
  });

  it('reserves the Asteroid Fragmentation inputs only once and keeps payment titanium separate', () => {
    const {player, preview, play} = setup(CardName.ASTEROID_FRAGMENTATION);
    player.heat = 6;
    player.steel = 3;
    player.titanium = 4;
    const card = preview();
    expect(card.reserveUnits).to.include({heat: 6, steel: 3, titanium: 3});
    expect(card.stockChanges).eq(undefined);
    play(3);
    expect([player.heat, player.steel, player.titanium, player.terraformRating]).deep.eq([0, 0, 1, 23]);
  });

  it('copies the complete Space Robots production box including its decrease', () => {
    const {player, preview} = setup(CardName.SPACE_ROBOTS, [CardName.LUNA_RESORT, CardName.MANUTECH]);
    player.production.override({energy: 1});
    const card = preview();
    expect(card.boardChanges?.filter(({kind}) => kind === 'production').map(({resource, amount}) => [resource, amount]))
      .deep.members([['energy', -1], ['megacredits', 3]]);
    expect(card.stockChanges?.map(({source, resource, amount}) => [source, resource, amount])).deep.eq([[CardName.MANUTECH, 'megacredits', 3]]);
    expect(card.stockChoices).eq(undefined);
  });

  it('separates the Martian Samples resource choice from fixed space bonuses', () => {
    const {game, player, preview} = setup(CardName.NOCTIS_CITY);
    player.production.add('energy', 1);
    const samples = new MartianSamples();
    player.playedCards.push(samples);
    const id = game.board.noctisCitySpaceId;
    if (id === undefined) {
      throw new Error('Tharsis should have a Noctis space');
    }
    samples.data.push(id);
    const card = preview();
    expect(card.stockChanges?.map(({resource, amount}) => [resource, amount])).deep.eq([['plants', 2]]);
    expect(card.stockChoices?.[0].outcomes[0].amounts[0]).to.include({resource: 'any', amount: 1, source: samples.name});
    expect(samples.data).deep.eq([id]);
  });

  it('pays the Moon road and habitat triggers only for the corresponding tile', () => {
    const sources = [CardName.LUNAR_DUST_PROCESSING_PLANT, CardName.SUBTERRANEAN_HABITATS];
    const road = setup(CardName.ARISTARCHUS_ROAD_NETWORK, sources, true);
    const habitat = setup(CardName.HABITAT_14, sources, true);
    habitat.player.production.override({energy: 1});
    for (const [test, source, resource] of [[road, sources[0], 'steel'], [habitat, sources[1], 'titanium']] as const) {
      const card = test.preview();
      expect(card.stockChanges?.filter((item) => item.source === sources[0] || item.source === sources[1]))
        .deep.eq([{source, resource, amount: 1}]);
    }
  });

  it('counts lunar steel from both neighbors of a fixed mine before the project is paid', () => {
    const {game, player, preview, play} = setup(CardName.MARE_IMBRIUM_MINE, [], true);
    const moon = MoonExpansion.getMoonData(game).moon;
    const mine = moon.getSpaceOrThrow(NamedMoonSpaces.MARE_IMBRIUM);
    const [station, hub] = moon.getAdjacentSpaces(mine).filter((space) => space.spaceType === SpaceType.LAND);
    station.tile = {tileType: TileType.LUNA_TRAIN_STATION};
    hub.tile = {tileType: TileType.LUNA_MINING_HUB};

    expect(preview().stockChanges).deep.members([
      {source: CardName.LUNA_TRAIN_STATION, resource: 'steel', amount: 1},
      {source: CardName.LUNA_MINING_HUB, resource: 'steel', amount: 1},
    ]);
    expect(player.steel).eq(0);
    play(22);
    expect(player.steel).eq(2);
  });

  it('keeps lunar steel conditional until all remaining road spaces pay it', () => {
    const {game, player, preview} = setup(CardName.ARISTARCHUS_ROAD_NETWORK, [], true);
    const moon = MoonExpansion.getMoonData(game).moon;
    moon.getSpaceOrThrow('m17').tile = {tileType: TileType.LUNA_TRAIN_STATION};
    const open = preview();
    expect(open.stockChanges?.filter((item) => item.resource === 'steel') ?? []).is.empty;
    expect(open.stockChoices?.find((choice) => choice.source === 'Moon placement')?.outcomes[0].amounts)
      .to.deep.include({source: CardName.LUNA_TRAIN_STATION, resource: 'steel', amount: 1, upTo: true});

    // m18 touches the station. The distant m03 pays one printed steel instead.
    for (const space of moon.getAvailableSpacesOnLand(player)) {
      if (space.id !== 'm18' && space.id !== 'm03') {
        space.tile = {tileType: TileType.MOON_ROAD};
      }
    }
    const limited = preview();
    expect(limited.stockChanges?.filter((item) => item.resource === 'steel')).deep.eq([
      {source: 'Moon placement', resource: 'steel', amount: 1},
    ]);
    const possible = limited.stockChoices?.find((choice) => choice.source === 'Moon placement');
    expect(possible?.outcomes[0].amounts.map((item) => item.resource)).deep.eq(['cards']);
  });

  it('counts each road once for Heavy Duty Rovers even when it touches two mines', () => {
    const {game, player, preview, play} = setup(CardName.HEAVY_DUTY_ROVERS, [], true);
    const moon = game.moonData?.moon;
    if (!moon) {
      throw new Error('Missing Moon board');
    }
    moon.getSpaceOrThrow('m06').tile = {tileType: TileType.MOON_ROAD};
    moon.getSpaceOrThrow('m02').tile = {tileType: TileType.MOON_MINE};
    moon.getSpaceOrThrow('m07').tile = {tileType: TileType.MOON_MINE};
    expect(preview().stockChanges).to.deep.include({source: CardName.HEAVY_DUTY_ROVERS, resource: 'megacredits', amount: 4});
    play(12);
    expect(player.megaCredits).eq(72);
  });
});
