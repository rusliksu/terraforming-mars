import {expect} from 'chai';
import {Banker} from '../../src/server/awards/Banker';
import {IAward} from '../../src/server/awards/IAward';
import {IGame} from '../../src/server/IGame';
import {Mayor} from '../../src/server/milestones/Mayor';
import {Resource} from '../../src/common/Resource';
import {TestPlayer} from '../TestPlayer';
import {testGame} from '../TestGame';
import {Server} from '../../src/server/models/ServerModel';
import {GlobalParameter} from '../../src/common/GlobalParameter';
import {MAX_AWARDS, MAX_MILESTONES} from '../../src/common/constants';
import {Phase} from '../../src/common/Phase';
import {MicroMills} from '../../src/server/cards/base/MicroMills';
import {EarthCatapult} from '../../src/server/cards/base/EarthCatapult';
import {Rogers} from '../../src/server/cards/ceos/Rogers';
import {OrOptions} from '../../src/server/inputs/OrOptions';
import {SelectCard} from '../../src/server/inputs/SelectCard';
import {SelectOption} from '../../src/server/inputs/SelectOption';
import {Builder} from '../../src/server/milestones/Builder';
import {GeneralistConglomerates} from '../../src/server/milestones/conglomerates/GeneralistConglomerates';
import {conglomeratesVariant} from '../../src/server/milestones/conglomerates/ConglomeratesMilestoneVariant';
import {CuttingEdgeTechnology} from '../../src/server/cards/promo/CuttingEdgeTechnology';
import {CuttingEdgeTechnologyRebalanced} from '../../src/server/cards/rebalanced/CuttingEdgeTechnologyRebalanced';
import {Xavier} from '../../src/server/cards/ceos/Xavier';
import {AdhaiHighOrbitConstructions} from '../../src/server/cards/pathfinders/AdhaiHighOrbitConstructions';
import {Birds} from '../../src/server/cards/base/Birds';
import {Fish} from '../../src/server/cards/base/Fish';
import {Vermin} from '../../src/server/cards/promo/Vermin';
import {PublicRelations} from '../../src/server/cards/idesofmars/PublicRelations';
import {addCity} from '../TestingUtils';
import {EinsteinRosenGateway} from '../../src/server/cards/solaris/EinsteinRosenGateway';
import {Stellatron} from '../../src/server/cards/solaris/Stellatron';
import {Asteroid} from '../../src/server/cards/base/Asteroid';
import {ICard} from '../../src/server/cards/ICard';
import {SpaceType} from '../../src/common/boards/SpaceType';
import {ShowVP} from '../../src/common/game/ShowVP';
import {Timer} from '../../src/common/Timer';
import {FakeClock} from '../common/FakeClock';

describe('ServerModel', () => {
  it('shows the current contribution of each variable card only to viewers who can see VP', () => {
    const [game, player] = testGame(2, {showVP: 'yours', expansions: {solaris: true, colonies: true, venus: true}});
    const gateway = new EinsteinRosenGateway();
    player.playedCards.push(new EarthCatapult(), gateway);
    expect(Server.getPlayer(player, 'self').tableau.map((c) => c.currentVictoryPoints)).deep.eq([undefined, 3]);
    player.playedCards.push(new Asteroid(), new Stellatron());
    player.cardsInHand.push(new EinsteinRosenGateway());
    const view = Server.getPlayerModel(player);
    expect(view.thisPlayer.tableau.map((c) => c.currentVictoryPoints)).deep.eq([undefined, 6, undefined, 6]);
    expect(view.cardsInHand[0].currentVictoryPoints).is.undefined;
    for (const viewer of ['opponent', 'spectator'] as const) {
      expect(Server.getPlayer(player, viewer).tableau.every((c) => c.currentVictoryPoints === undefined)).is.true;
    }
    game.phase = Phase.END;
    expect(Server.getPlayer(player, 'spectator').tableau[1].currentVictoryPoints).eq(6);
  });

  it('shows the actual Vermin penalty after applying Public Relations', () => {
    const [, player] = testGame(2, {showVP: 'all'});
    const vermin = new Vermin();
    player.playedCards.push(vermin);
    addCity(player);
    player.addResourceTo(vermin, 9);
    expect(Server.getPlayer(player, 'self').tableau[0].currentVictoryPoints).eq(-1);
    player.playedCards.push(new PublicRelations());
    expect(Server.getPlayer(player, 'self').tableau[0].currentVictoryPoints).eq(0);
  });

  it('matches scores by card when the blue action prompt has a different order than the tableau', () => {
    const [, player] = testGame(2, {showVP: 'all'});
    const empty = new Birds();
    const full = new Fish();
    full.resourceCount = 3;
    player.playedCards.push(empty, full);
    player.setWaitingFor(new OrOptions(
      new SelectCard<ICard>('Action', 'Use', [full, empty], {selectBlueCardAction: true}),
      new SelectCard('Other cards', 'Select', [empty], {played: false})));
    const view = Server.getPlayerModel(player);
    expect(view.thisPlayer.tableau.map((c) => c.currentVictoryPoints)).deep.eq([0, 3]);
    const prompt = view.waitingFor;
    if (prompt?.type !== 'or' || prompt.options[0].type !== 'card' || prompt.options[1].type !== 'card') {
      throw new Error('Expected two card prompts');
    }
    expect(prompt.options[0].cards.map((c) => c.currentVictoryPoints)).deep.eq([3, 0]);
    expect(prompt.options[1].cards[0].currentVictoryPoints).is.undefined;
  });

  it('omits VP from the blue action prompt when the owner cannot see scores', () => {
    const [, player] = testGame(2, {showVP: 'none'});
    const birds = new Birds();
    player.playedCards.push(birds);
    player.setWaitingFor(new SelectCard('Action', 'Use', [birds], {selectBlueCardAction: true}));
    const view = Server.getPlayerModel(player);
    expect(view.thisPlayer.tableau[0].currentVictoryPoints).is.undefined;
    if (view.waitingFor?.type !== 'card') {
      throw new Error('Expected a card prompt');
    }
    expect(view.waitingFor.cards[0].currentVictoryPoints).is.undefined;
  });

  it('lists playable actions only for the owner and removes used actions', () => {
    const [, player] = testGame(2);
    const birds = new Birds();
    player.playedCards.push(birds);
    expect(Server.getPlayer(player, 'self').availableBlueCardActions).deep.eq([birds.name]);
    expect(Server.getPlayer(player, 'opponent').availableBlueCardActions).is.undefined;
    expect(Server.getPlayer(player, 'spectator').availableBlueCardActions).is.undefined;
    player.actionsThisGeneration.add(birds.name);
    expect(Server.getPlayer(player, 'self').availableBlueCardActions).deep.eq([]);
  });

  it('exposes the game id in player and spectator view models', () => {
    const [game, player] = testGame(2);
    const playerModel = Server.getPlayerModel(player);
    const spectatorModel = Server.getSpectatorModel(game);
    expect(playerModel.gameId).eq(game.id);
    expect(spectatorModel.gameId).eq(game.id);
    expect(playerModel.gameId).matches(/^g/);
    expect(playerModel.game.gameId).eq(game.id);
  });
  it('projects conditional discounts from canonical methods without changing payable prices or pending input', () => {
    const [, player] = testGame(2);
    const technology: ICard = new CuttingEdgeTechnology();
    const rebalanced = new CuttingEdgeTechnologyRebalanced();
    const xavier = new Xavier();
    const adhai = new AdhaiHighOrbitConstructions();
    player.playedCards.push(technology, rebalanced, xavier, adhai);
    const birds = new Birds();
    const asteroid = new Asteroid();
    const prompt = new SelectOption('Confirm selection');
    player.setWaitingFor(prompt);
    const fixedSources = [{source: technology.name, amount: 2, condition: 'requirements'},
      {source: rebalanced.name, amount: 2, condition: 'requirements'}];
    for (const resources of [0, 1, 2, 5]) {
      adhai.resourceCount = resources;
      const prices = [player.getCardCost(birds), player.getCardCost(asteroid)];
      const expected = resources < 2 ? fixedSources :
        [...fixedSources, {source: adhai.name, amount: resources === 2 ? 1 : 2, condition: 'spaceWithoutPlanetaryTags'}];
      expect(Server.getPlayer(player, true).conditionalDiscounts).deep.eq(expected);
      expect([player.getCardCost(birds), player.getCardCost(asteroid)]).deep.eq(prices);
      expect(player.getWaitingFor()).eq(prompt);
      expect(adhai.resourceCount).eq(resources);
      expect(xavier.isDisabled).is.false;
    }
    xavier.isDisabled = true;
    expect(Server.getPlayer(player, true).conditionalDiscounts).deep.eq([
      ...fixedSources, {source: xavier.name, amount: 1, condition: 'requirements'},
      {source: adhai.name, amount: 2, condition: 'spaceWithoutPlanetaryTags'},
    ]);
    technology.getCardDiscount = () => 7;
    expect(Server.getPlayer(player, true).conditionalDiscounts?.find((discount) => discount.source === technology.name)?.amount).eq(7);
  });

  it('keeps conditional badges independent of private hands and identical for player and spectator projections', () => {
    const [game, player] = testGame(2);
    player.playedCards.push(new CuttingEdgeTechnology());
    const expected = Server.getPlayer(player, true).conditionalDiscounts;
    player.cardsInHand.push(new Asteroid());
    expect(Server.getPlayer(player, false).conditionalDiscounts).deep.eq(expected);
    player.cardsInHand.push(new Birds());
    expect(Server.getPlayer(player, true).conditionalDiscounts).deep.eq(expected);
    expect(Server.getSpectatorModel(game).players.find((publicPlayer) => publicPlayer.color === player.color)?.conditionalDiscounts).deep.eq(expected);
  });

  it('projects existing milestone display thresholds without changing scores or claimability', () => {
    const [game] = testGame(2);
    const Builder12 = conglomeratesVariant('Builder12', 'Have 12 building tags in play', () => new Builder());
    game.milestones = [new Builder(), new Builder12(), new GeneralistConglomerates()];
    const expected = game.milestones.map((milestone) => game.players.map((player) => ({
      color: player.color, score: milestone.getScore(player), claimable: milestone.canClaim(player),
    })));
    const names = game.milestones.map((milestone) => milestone.name);
    const models = Server.getMilestones(game);
    expect(models[0]).to.have.property('threshold', 8);
    expect(models[1]).to.have.property('threshold', 12);
    expect(models[2]).to.have.property('threshold', undefined);
    expect(models.map((model) => model.scores)).deep.eq(expected);
    expect(game.milestones.map((milestone) => milestone.name)).deep.eq(names);
  });

  it('keeps values on milestones and awards after every spot is taken', () => {
    const [game, player] = testGame(2);
    for (const milestone of game.milestones.slice(0, MAX_MILESTONES)) {
      game.claimedMilestones.push({milestone, player});
    }
    const unclaimedMilestones = Server.getMilestones(game).filter((model) => model.playerName === undefined);
    expect(unclaimedMilestones).is.not.empty;
    for (const model of unclaimedMilestones) {
      // The remaining milestones keep their per-player values so the panel can dim them,
      // but nobody can claim them anymore.
      expect(model.scores.map((score) => score.color)).deep.eq(game.players.map((model) => model.color));
      expect(model.scores.every((score) => !score.claimable)).is.true;
    }

    for (const award of game.awards.slice(0, MAX_AWARDS)) {
      game.fundedAwards.push({award, player});
    }
    const unfundedAwards = Server.getAwards(game).filter((model) => model.playerName === undefined);
    expect(unfundedAwards).is.not.empty;
    for (const model of unfundedAwards) {
      expect(model.scores.map((score) => score.color)).deep.eq(game.players.map((model) => model.color));
    }
  });

  it('identifies the pending input across reads and replaces its identity for an identical new prompt', () => {
    const [game, player, other] = testGame(2);
    player.setWaitingFor(new SelectOption('Confirm selection'));
    const first = Server.getPlayerModel(player);
    expect(first.waitingForId).to.be.a('string');
    other.megaCredits++;
    expect(Server.getPlayerModel(player).waitingForId).eq(first.waitingForId);
    expect(player.getWaitingFor()).to.not.eq(undefined);

    player.popWaitingFor();
    expect(Server.getPlayerModel(player).waitingForId).eq(undefined);
    player.setWaitingFor(new SelectOption('Confirm selection'));
    const next = Server.getPlayerModel(player);
    expect(next.waitingFor).deep.eq(first.waitingFor);
    expect(next.waitingForId).not.eq(first.waitingForId);
    expect(Server.getSpectatorModel(game)).not.to.have.property('waitingForId');
  });

  it('advertises the current Astra replay exclusions in both public models', () => {
    const [game, player] = testGame(2);
    const exclusions = ['Patent Manipulation', 'Hostile Takeover'];
    expect(Server.getSimpleGameModel(game).astraMechanicaReplayTargetExclusions).deep.eq(exclusions);
    expect(Server.getPlayerModel(player).game.astraMechanicaReplayTargetExclusions).deep.eq(exclusions);
  });

  let player: TestPlayer;
  let player2: TestPlayer;
  let game: IGame;

  function createTestGame(showVP: ShowVP | boolean, undoStepOption = false) {
    [game, player, player2] = testGame(2, {
      showVP: typeof showVP === 'boolean' ? (showVP ? 'all' : 'yours') : showVP,
      undoStepOption,
    });
    // Claim milestone
    const milestone = new Mayor();

    game.claimedMilestones.push({
      player: player,
      milestone: milestone,
    });

    // Fund awards
    const award: IAward = new Banker();
    game.fundAward(player, award);

    // Set second player to win Banker award
    player2.production.add(Resource.MEGACREDITS, 10);

    // Our testing player will be 2nd Banker in the game
    player.production.add(Resource.MEGACREDITS, 7);
  }

  it('Should always return current player\'s VP', () => {
    createTestGame('yours');
    const response = Server.getPlayerModel(player);
    expect(response.thisPlayer.victoryPointsBreakdown.total).eq(25);
    expect(response.thisPlayer.victoryPointsBreakdown.milestones).eq(5);
    expect(response.players[0].victoryPointsBreakdown.total).eq(25);
    expect(response.players[1].victoryPointsBreakdown.total).eq(0);
  });

  it('Should return all players\' VP', () => {
    createTestGame('all');
    const response = Server.getPlayerModel(player);
    expect(response.thisPlayer.victoryPointsBreakdown.total).eq(25);
    expect(response.players[0].victoryPointsBreakdown.total).eq(25);
    expect(response.players[0].victoryPointsBreakdown.milestones).eq(5);
    expect(response.players[1].victoryPointsBreakdown.total).eq(25);
    expect(response.players[1].victoryPointsBreakdown.awards).eq(5);
  });

  it('Should hide VP for every player, including the current one, when showVP is none', () => {
    createTestGame('none');
    const response = Server.getPlayerModel(player);
    expect(response.thisPlayer.victoryPointsBreakdown.total).eq(0);
    expect(response.players[0].victoryPointsBreakdown.total).eq(0);
    expect(response.players[1].victoryPointsBreakdown.total).eq(0);
  });

  it('Should show another player\'s Escape Velocity penalty while their VP is hidden', () => {
    [game, player, player2] = testGame(2, {
      showVP: 'yours',
      escapeVelocity: {thresholdMinutes: 3, bonusSectionsPerAction: 0, penaltyPeriodMinutes: 1, penaltyVPPerPeriod: 1},
    });
    Reflect.set(Timer, 'lastStoppedAt', 0);
    const clock = new FakeClock();
    player2.timer = Timer.newInstance(clock);
    player2.timer.enable();
    player2.timer.start();
    clock.millis = 5 * 60 * 1000;

    const other = Server.getPlayerModel(player).players[1];
    expect(other.victoryPointsBreakdown.escapeVelocity).eq(-2);
    expect(other.victoryPointsBreakdown.total).eq(0);
  });

  it('Should return VP for every player at game end when showVP is none', () => {
    createTestGame('none');
    game.phase = Phase.END;
    const response = Server.getPlayerModel(player);
    expect(response.thisPlayer.victoryPointsBreakdown.total).eq(25);
    expect(response.players[1].victoryPointsBreakdown.total).eq(25);
  });

  it('Should hide all players\' VP when spectator', () => {
    createTestGame('yours');
    const response = Server.getSpectatorModel(game);
    expect(response.players[0].victoryPointsBreakdown.total).eq(0);
    expect(response.players[1].victoryPointsBreakdown.total).eq(0);
  });

  it('Should hide player hands from spectator when private hands are enabled', () => {
    createTestGame('yours');
    player.cardsInHand.push(new MicroMills());

    const response = Server.getSpectatorModel(game);

    expect(response.players[0].spectatorCards).eq(undefined);
  });

  it('Should hide player hands from spectator when private hands are disabled', () => {
    [game, player, player2] = testGame(2, {privateHands: false});
    player.cardsInHand.push(new MicroMills());
    player.draftedCards.push(new EarthCatapult());
    player.dealtProjectCards.push(new EarthCatapult());
    player2.cardsInHand.push(new EarthCatapult());

    const response = Server.getSpectatorModel(game);

    expect(response.players[0].spectatorCards).eq(undefined);
    expect(response.players[1].spectatorCards).eq(undefined);
  });

  it('Should hide player hands from spectator at game end', () => {
    [game, player, player2] = testGame(2);
    player.cardsInHand.push(new MicroMills());
    player2.cardsInHand.push(new EarthCatapult());
    game.phase = Phase.END;

    const response = Server.getSpectatorModel(game);

    expect(response.players[0].spectatorCards).eq(undefined);
    expect(response.players[1].spectatorCards).eq(undefined);
  });

  it('Should include globalParameterSteps at game end', () => {
    createTestGame('yours');
    // Simulate players contributing to global parameters
    player.globalParameterSteps[GlobalParameter.TEMPERATURE] = 5;
    player.globalParameterSteps[GlobalParameter.OXYGEN] = 3;
    player.globalParameterSteps[GlobalParameter.OCEANS] = 2;

    player2.globalParameterSteps[GlobalParameter.TEMPERATURE] = 2;
    player2.globalParameterSteps[GlobalParameter.OXYGEN] = 6;

    game.phase = Phase.END;

    const response = Server.getPlayerModel(player);

    // Current player should always see their globalParameterSteps
    expect(response.thisPlayer.globalParameterSteps[GlobalParameter.TEMPERATURE]).eq(5);
    expect(response.thisPlayer.globalParameterSteps[GlobalParameter.OXYGEN]).eq(3);
    expect(response.thisPlayer.globalParameterSteps[GlobalParameter.OCEANS]).eq(2);

    // Other players' globalParameterSteps should be visible at game end
    const otherPlayer = response.players.find((p) => p.id === player2.id);
    expect(otherPlayer).is.not.undefined;
    expect(otherPlayer!.globalParameterSteps[GlobalParameter.TEMPERATURE]).eq(2);
    expect(otherPlayer!.globalParameterSteps[GlobalParameter.OXYGEN]).eq(6);
  });

  it('Should not include globalParameterSteps during game', () => {
    createTestGame('yours');
    player.globalParameterSteps[GlobalParameter.TEMPERATURE] = 5;
    player2.globalParameterSteps[GlobalParameter.OXYGEN] = 3;

    game.phase = Phase.ACTION;

    const response = Server.getPlayerModel(player);

    // Current player should see their own steps
    expect(response.thisPlayer.globalParameterSteps[GlobalParameter.TEMPERATURE]).eq(5);

    // Other players' steps should be empty during game (player id is undefined during game)
    const otherPlayer = response.players.find((p) => p.color === player2.color && p.name === player2.name);
    expect(otherPlayer).is.not.undefined;
    expect(Object.keys(otherPlayer!.globalParameterSteps).length).eq(0);
  });

  it('Should include globalParameterSteps when showOtherPlayersVP is true', () => {
    createTestGame('all');
    player.globalParameterSteps[GlobalParameter.TEMPERATURE] = 4;
    player2.globalParameterSteps[GlobalParameter.OXYGEN] = 7;

    game.phase = Phase.ACTION;

    const response = Server.getPlayerModel(player);

    // With showOtherPlayersVP, all players' steps should be visible
    expect(response.thisPlayer.globalParameterSteps[GlobalParameter.TEMPERATURE]).eq(4);

    const otherPlayer = response.players.find((p) => p.color === player2.color && p.name === player2.name);
    expect(otherPlayer).is.not.undefined;
    expect(otherPlayer!.globalParameterSteps[GlobalParameter.OXYGEN]).eq(7);
  });

  it('Should expose game inputSeq for shadow correlation', () => {
    createTestGame('yours');
    game.shadowInputSeq = 12;

    const response = Server.getPlayerModel(player);

    expect(response.game.inputSeq).eq(12);
  });

  it('exposes current-generation CEO effect state', () => {
    createTestGame('yours');
    const rogers = new Rogers();
    player.playedCards.push(rogers);

    rogers.opgActionIsActive = true;
    let response = Server.getPlayerModel(player);
    expect(response.thisPlayer.tableau.find((card) => card.name === rogers.name)?.opgActionIsActive).eq(true);

    rogers.opgActionIsActive = false;
    response = Server.getPlayerModel(player);
    expect(response.thisPlayer.tableau.find((card) => card.name === rogers.name)?.opgActionIsActive).eq(false);
  });

  it('exposes stable PlayerInput annotations to machine-controlled clients', () => {
    [game, player] = testGame(1);
    const waitingFor = new OrOptions(
      new SelectOption('Surrender this game and start a bot'),
      new SelectOption('Continue playing'),
    ).annotate('surrender-confirmation');

    const response = Server.getWaitingFor(player, waitingFor);

    expect(response).not.to.be.undefined;
    expect(response!.annotation).eq('surrender-confirmation');
  });

  it('exposes annotations on nested machine-controlled options', () => {
    [game, player] = testGame(1);
    const waitingFor = new OrOptions(
      new SelectOption('Surrender').annotate('surrender-action'),
      new SelectOption('Continue'),
    );

    const response = Server.getWaitingFor(player, waitingFor);

    expect(response).not.to.be.undefined;
    if (response?.type !== 'or') {
      throw new Error('Expected an OrOptions response');
    }
    expect(response.options[0].annotation).eq('surrender-action');
    expect(response.options[1].annotation).eq(undefined);
  });

  it('gives a prompt a stable identity that changes when the prompt changes', () => {
    [game, player] = testGame(1);
    const prompt = new SelectOption('First option');

    const firstId = Server.getWaitingFor(player, prompt)?.promptId;
    expect(firstId).not.to.be.undefined;
    expect(Server.getWaitingFor(player, prompt)?.promptId).eq(firstId);
    expect(Server.getWaitingFor(player, new SelectOption('Second option'))?.promptId).not.eq(firstId);
  });

  it('exposes bot control for original and surrendered bot seats', () => {
    [game, player, player2] = testGame(2);
    game.setBotPlayerIds([player.id]);
    game.surrenderedPlayerIds.add(player2.id);

    const response = Server.getPlayerModel(player);

    expect(response.players.find((p) => p.color === player.color)?.isBotControlled).is.true;
    expect(response.players.find((p) => p.color === player2.color)?.isBotControlled).is.true;
  });

  it('exposes step-back capability only to the journal actor', () => {
    createTestGame('yours', true);
    game.actionReplayState = {
      rootSnapshot: game.serialize(),
      entries: [{
        actorId: player.id,
        promptFingerprint: 'prompt:root',
        input: {type: 'option'},
      }],
      currentActorId: player.id,
      currentPromptFingerprint: 'prompt:current',
      resetBeforeNextInput: false,
    };

    expect(Server.getPlayerModel(player).canStepBack).is.true;
    expect(Server.getPlayerModel(player2).canStepBack).is.false;
  });
  it('reports the sizes of the decks in the game', () => {
    [game] = testGame(2, {expansions: {prelude: true, turmoil: true}});
    game.preludeDeck.discardPile.push(...game.preludeDeck.drawPile.splice(0, 1));

    const model = Server.getGameModel(game).otherDeckSizes;

    expect(model.corporations).deep.eq({drawPile: game.corporationDeck.drawPile.length, discardPile: 0});
    expect(model.preludes).deep.eq({drawPile: game.preludeDeck.drawPile.length, discardPile: 1});
    expect(model.ceos).is.undefined;
    expect(model.globalEvents).deep.eq({
      drawPile: game.turmoil!.globalEventDealer.deck.drawPile.length,
      discardPile: game.turmoil!.globalEventDealer.deck.discardPile.length,
    });
  });

  it('labels Mars spaces with their printed coordinates', () => {
    const [, player] = testGame(2);
    const spaces = Server.getPlayerModel(player).game.spaces;

    expect(spaces.find((space) => space.id === '03')?.a9).eq('A1');
    expect(spaces.filter((space) => space.spaceType === SpaceType.COLONY).every((space) => space.a9 === undefined)).is.true;
  });

  it('highlights Venus Phase 2\'s Stratopolis/Maxwell Base reserved spots before their tile is placed', () => {
    const [venusGame, venusPlayer] = testGame(2, {venusPhase2Expansion: true, venusNextExtension: true});
    game = venusGame;
    const response = Server.getPlayerModel(venusPlayer);
    const venusPhase2 = response.game.venusPhase2;
    expect(venusPhase2).is.not.undefined;

    const stratopolis = venusPhase2!.spaces.find((s) => s.id === '298');
    const maxwellBase = venusPhase2!.spaces.find((s) => s.id === '299');
    expect(stratopolis?.highlight).eq('venusReserved');
    expect(maxwellBase?.highlight).eq('venusReserved');
  });

  it('sends the Discord ids of seat owners', () => {
    [game, player, player2] = testGame(2, {experiment: {auth: true}});
    player.user = 'discord:111';

    const players = Server.getPlayerModel(player2).players;

    expect(players.find((p) => p.color === player.color)?.discordId).eq('111');
    expect(players.find((p) => p.color === player2.color)?.discordId).is.undefined;
  });

  it('hides Discord ids from spectators', () => {
    [game, player, player2] = testGame(2, {experiment: {auth: true}});
    player.user = 'discord:111';

    expect(Server.getSpectatorModel(game).players.find((p) => p.color === player.color)?.discordId).is.undefined;
  });

  it('sends MarsBot after the other players', () => {
    [game, player] = testGame(1, {automa: true, showVP: 'all'});

    for (const model of [Server.getPlayerModel(player), Server.getSpectatorModel(game)]) {
      expect(model.players.map((p) => p.color)).deep.eq([player.color, 'bronze']);
    }
  });
});
