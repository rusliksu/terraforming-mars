import {expect} from 'chai';

import {InputResponse} from '../../../src/common/inputs/InputResponse';
import {CardName} from '../../../src/common/cards/CardName';
import {Phase} from '../../../src/common/Phase';
import {GlobalParameter} from '../../../src/common/GlobalParameter';
import {Payment} from '../../../src/common/inputs/Payment';
import {Game} from '../../../src/server/Game';
import {
  prepareActionReplayEntry,
  recordAcceptedActionReplayEntry,
  stepBackActionInput,
} from '../../../src/server/game/ActionReplay';
import {ArcticAlgae} from '../../../src/server/cards/base/ArcticAlgae';
import {BiomassCombustors} from '../../../src/server/cards/base/BiomassCombustors';
import {Comet} from '../../../src/server/cards/base/Comet';
import {GiantIceAsteroid} from '../../../src/server/cards/base/GiantIceAsteroid';
import {ProjectEden} from '../../../src/server/cards/prelude2/ProjectEden';
import {HiTechLab} from '../../../src/server/cards/promo/HiTechLab';
import {InSpire} from '../../../src/server/cards/pathfinders/InSpire';
import {Satellites} from '../../../src/server/cards/base/Satellites';
import {cast} from '../../../src/common/utils/utils';
import {testGame} from '../../TestGame';
import {hasRevealedHiddenInformation} from '../../../src/server/game/hasRevealedHiddenInformation';

describe('ActionReplay', () => {
  it('only applies the solo colony production penalty once when undoing the initial purchase', () => {
    const [game, player] = testGame(1, {
      expansions: {colonies: true},
      customCorporationsList: [CardName.ECOLINE, CardName.HELION],
      skipInitialCardSelection: false,
      undoStepOption: true,
    });
    const input: InputResponse = {type: 'initialCards', responses: [
      {type: 'card', cards: [CardName.ECOLINE]},
      {type: 'card', cards: []},
    ]};
    const entry = prepareActionReplayEntry(game, player.id, input);
    player.process(input);
    recordAcceptedActionReplayEntry(game, entry!);

    const restored = stepBackActionInput(game, player.id).players[0];
    expect(restored.getWaitingFor()?.type).eq('initialCards');
    expect(restored.production.megacredits).eq(-2);
  });

  it('keeps the root snapshot unchanged after live state mutates', () => {
    const [rawGame, player, otherPlayer] = testGame(2, {skipInitialCardSelection: true});
    const game = rawGame as Game;
    game.generation = 2;
    game.phase = Phase.ACTION;
    game.activePlayer = player;
    player.takeAction(false);

    expect(prepareActionReplayEntry(game, player.id, {type: 'option'})).not.eq(undefined);
    const rootSnapshot = game.actionReplayState?.rootSnapshot;
    const rootPlayer = rootSnapshot?.players.find((candidate) => candidate.id === player.id);
    expect(rootSnapshot).not.eq(undefined);
    expect(rootPlayer).not.eq(undefined);

    const expected = {
      logLength: rootSnapshot!.gameLog.length,
      oceanSteps: rootPlayer!.globalParameterSteps[GlobalParameter.OCEANS],
      removingPlayers: [...rootPlayer!.removingPlayers],
    };

    game.log('Mutation after replay root capture');
    player.onGlobalParameterIncrease(GlobalParameter.OCEANS, 1);
    player.removingPlayers.push(otherPlayer.id);

    expect({
      logLength: rootSnapshot!.gameLog.length,
      oceanSteps: rootPlayer!.globalParameterSteps[GlobalParameter.OCEANS],
      removingPlayers: rootPlayer!.removingPlayers,
    }).deep.eq(expected);
  });

  it('does not double-count Giant Ice Asteroid globals after stepping back to its second ocean', () => {
    const [rawGame, player, otherPlayer] = testGame(2, {skipInitialCardSelection: true});
    const game = rawGame as Game;
    game.generation = 2;
    game.phase = Phase.ACTION;
    game.activePlayer = player;
    player.megaCredits = 100;
    otherPlayer.plants = 6;
    player.cardsInHand.push(new GiantIceAsteroid());
    player.takeAction(false);

    const accept = (input: InputResponse) => {
      const entry = prepareActionReplayEntry(game, player.id, input);
      expect(entry).not.eq(undefined);
      player.process(input);
      recordAcceptedActionReplayEntry(game, entry!);
    };

    const actionPrompt = player.getWaitingFor()?.toModel(player);
    if (actionPrompt?.type !== 'or') {
      throw new Error('Expected action prompt');
    }
    const playCardIndex = actionPrompt.options.findIndex((option) => option.type === 'projectCard');
    expect(playCardIndex).gte(0);
    accept({
      type: 'or',
      index: playCardIndex,
      response: {
        type: 'projectCard',
        card: CardName.GIANT_ICE_ASTEROID,
        payment: Payment.of({megacredits: 36}),
      },
    });

    const firstOceanPrompt = player.getWaitingFor()?.toModel(player);
    if (firstOceanPrompt?.type !== 'space') {
      throw new Error('Expected first ocean prompt');
    }
    accept({type: 'space', spaceId: firstOceanPrompt.spaces[0]});

    const secondOceanPrompt = player.getWaitingFor()?.toModel(player);
    if (secondOceanPrompt?.type !== 'space') {
      throw new Error('Expected second ocean prompt');
    }
    accept({type: 'space', spaceId: secondOceanPrompt.spaces[0]});

    expect(game.board.getOceanSpaces()).has.length(2);
    expect(player.globalParameterSteps[GlobalParameter.TEMPERATURE]).eq(2);
    expect(player.globalParameterSteps[GlobalParameter.OCEANS]).eq(2);

    const replayed = stepBackActionInput(game, player.id);
    const replayedPlayer = replayed.getPlayerById(player.id);
    const replayedPrompt = replayedPlayer.getWaitingFor()?.toModel(replayedPlayer);
    if (replayedPrompt?.type !== 'space') {
      throw new Error('Expected replayed second ocean prompt');
    }

    expect(replayed.board.getOceanSpaces()).has.length(1);
    expect(replayedPlayer.globalParameterSteps[GlobalParameter.TEMPERATURE]).eq(2);
    expect(replayedPlayer.globalParameterSteps[GlobalParameter.OCEANS]).eq(1);

    const rewound = stepBackActionInput(replayed, replayedPlayer.id);
    const rewoundPlayer = rewound.getPlayerById(player.id);
    const rewoundActionPrompt = rewoundPlayer.getWaitingFor()?.toModel(rewoundPlayer);
    if (rewoundActionPrompt?.type !== 'or') {
      throw new Error('Expected replayed action prompt');
    }

    expect(rewound.board.getOceanSpaces()).has.length(0);
    expect(rewoundPlayer.globalParameterSteps[GlobalParameter.TEMPERATURE]).eq(0);
    expect(rewoundPlayer.globalParameterSteps[GlobalParameter.OCEANS]).eq(0);

    const acceptReplayed = (input: InputResponse) => {
      const entry = prepareActionReplayEntry(rewound, rewoundPlayer.id, input);
      expect(entry).not.eq(undefined);
      rewoundPlayer.process(input);
      recordAcceptedActionReplayEntry(rewound, entry!);
    };
    const replayedCardIndex = rewoundActionPrompt.options.findIndex((option) => option.type === 'projectCard');
    expect(replayedCardIndex).gte(0);
    acceptReplayed({
      type: 'or',
      index: replayedCardIndex,
      response: {
        type: 'projectCard',
        card: CardName.GIANT_ICE_ASTEROID,
        payment: Payment.of({megacredits: 36}),
      },
    });

    const replayedFirstOcean = rewoundPlayer.getWaitingFor()?.toModel(rewoundPlayer);
    if (replayedFirstOcean?.type !== 'space') {
      throw new Error('Expected replayed first ocean prompt');
    }
    acceptReplayed({type: 'space', spaceId: replayedFirstOcean.spaces[replayedFirstOcean.spaces.length - 1]});

    const replayedSecondOcean = rewoundPlayer.getWaitingFor()?.toModel(rewoundPlayer);
    if (replayedSecondOcean?.type !== 'space') {
      throw new Error('Expected replayed second ocean prompt');
    }
    acceptReplayed({type: 'space', spaceId: replayedSecondOcean.spaces[replayedSecondOcean.spaces.length - 1]});

    expect(rewound.board.getOceanSpaces()).has.length(2);
    expect(rewoundPlayer.globalParameterSteps[GlobalParameter.TEMPERATURE]).eq(2);
    expect(rewoundPlayer.globalParameterSteps[GlobalParameter.OCEANS]).eq(2);
  });

  it('starts a fresh journal after an earlier prompt could not be replayed', () => {
    const [rawGame, player, otherPlayer] = testGame(2, {skipInitialCardSelection: true});
    const game = rawGame as Game;
    game.generation = 2;
    game.phase = Phase.ACTION;
    game.activePlayer = player;
    player.preludeCardsInHand.push(new ProjectEden());
    player.cardsInHand.push(new ArcticAlgae(), new BiomassCombustors(), new Comet());
    player.takeAction(false);

    const input: InputResponse = {type: 'card', cards: [CardName.PROJECT_EDEN]};
    expect(prepareActionReplayEntry(game, player.id, input)).not.eq(undefined);
    expect(prepareActionReplayEntry(game, otherPlayer.id, {type: 'option'})).eq(undefined);
    expect(game.actionReplayState).eq(null);

    expect(prepareActionReplayEntry(game, player.id, input)).not.eq(undefined);
    expect(game.actionReplayState).not.eq(null);
  });

  it('returns Project Eden to its effect-choice screen without undoing the prelude', () => {
    const [rawGame, player] = testGame(2, {skipInitialCardSelection: true});
    const game = rawGame as Game;
    game.generation = 2;
    game.phase = Phase.ACTION;
    game.activePlayer = player;
    player.preludeCardsInHand.push(new ProjectEden());
    player.cardsInHand.push(new ArcticAlgae(), new BiomassCombustors(), new Comet());
    player.takeAction(false);

    const rootPrompt = player.getWaitingFor()?.toModel(player);
    const rootSnapshot = game.serialize();
    const restoredRoot = Game.deserialize(rootSnapshot, {simulation: true});
    const restoredRootPlayer = restoredRoot.getPlayerById(player.id);
    expect(restoredRootPlayer.getWaitingFor()?.toModel(restoredRootPlayer)).deep.eq(rootPrompt);
    const accept = (input: InputResponse) => {
      const entry = prepareActionReplayEntry(game, player.id, input);
      expect(entry).not.eq(undefined);
      player.process(input);
      recordAcceptedActionReplayEntry(game, entry!);
    };

    accept({type: 'card', cards: [CardName.PROJECT_EDEN]});

    const choosePart = player.getWaitingFor()?.toModel(player);
    expect(choosePart?.type).eq('or');
    const cityIndex = choosePart?.type === 'or' ?
      choosePart.options.findIndex((option) => option.title === 'Place a city') : -1;
    expect(cityIndex).gte(0);
    accept({type: 'or', index: cityIndex, response: {type: 'option'}});

    const cityPrompt = player.getWaitingFor()?.toModel(player);
    expect(cityPrompt?.type).eq('space');
    if (cityPrompt?.type !== 'space') {
      throw new Error('Expected city placement prompt');
    }
    accept({type: 'space', spaceId: cityPrompt.spaces[0]});
    expect(game.board.spaces.some((space) => space.player?.id === player.id)).is.true;

    const expectedCurrentFingerprint = game.actionReplayState?.currentPromptFingerprint;
    expect(expectedCurrentFingerprint).not.eq(undefined);
    game.actionReplayState!.currentPromptFingerprint = 'stale-prompt';
    expect(() => stepBackActionInput(game, player.id)).to.throw('no longer matches');
    expect(game.board.spaces.some((space) => space.player?.id === player.id)).is.true;
    game.actionReplayState!.currentPromptFingerprint = expectedCurrentFingerprint!;

    const replayed = stepBackActionInput(game, player.id);
    const replayedPlayer = replayed.getPlayerById(player.id);
    const replayedPrompt = replayedPlayer.getWaitingFor()?.toModel(replayedPlayer);

    expect(replayedPrompt?.type).eq('or');
    if (replayedPrompt?.type !== 'or') {
      throw new Error('Expected Project Eden effect-choice prompt');
    }
    expect(replayedPrompt.options.map((option) => option.title)).to.include('Place a city');
    expect(replayedPlayer.playedCards.has(CardName.PROJECT_EDEN)).is.true;
    expect(replayed.board.spaces.some((space) => space.player?.id === player.id)).is.false;
    expect(replayed.simulationMode).is.false;
    expect(replayed.actionReplayState?.entries).length(1);
  });

  it('returns Hi-Tech Lab to the same revealed-card choice after a card was selected', () => {
    const [rawGame, player] = testGame(2, {skipInitialCardSelection: true, undoOption: true});
    const game = rawGame as Game;
    game.generation = 2;
    game.phase = Phase.ACTION;
    game.simulationMode = true;
    game.activePlayer = player;
    player.energy = 3;
    player.playedCards.push(new HiTechLab());
    player.takeAction(false);

    const accept = (input: InputResponse) => {
      const entry = prepareActionReplayEntry(game, player.id, input);
      expect(entry).not.eq(undefined);
      player.process(input);
      recordAcceptedActionReplayEntry(game, entry!);
    };

    const rootPrompt = player.getWaitingFor()?.toModel(player);
    const actionCardIndex = rootPrompt?.type === 'or' ?
      rootPrompt.options.findIndex((option) => option.title === 'Perform an action from a played card') : -1;
    expect(actionCardIndex).gte(0);
    accept({
      type: 'or',
      index: actionCardIndex,
      response: {type: 'card', cards: [CardName.HI_TECH_LAB]},
    });
    accept({type: 'amount', amount: 3});

    const revealedPrompt = player.getWaitingFor()?.toModel(player);
    if (revealedPrompt?.type !== 'card') {
      throw new Error('Expected revealed-card choice');
    }
    const revealedCards = revealedPrompt.cards.map((card) => card.name);
    const selectedCard = revealedCards[0];
    accept({type: 'card', cards: [selectedCard]});
    expect(player.cardsInHand.some((card) => card.name === selectedCard)).is.true;

    const replayed = stepBackActionInput(game, player.id);
    const replayedPlayer = replayed.getPlayerById(player.id);
    const replayedPrompt = replayedPlayer.getWaitingFor()?.toModel(replayedPlayer);

    expect(replayedPrompt?.type).eq('card');
    if (replayedPrompt?.type !== 'card') {
      throw new Error('Expected replayed card choice');
    }
    expect(replayedPrompt.cards.map((card) => card.name)).deep.eq(revealedCards);
    expect(replayedPlayer.cardsInHand.some((card) => card.name === selectedCard)).is.false;
    expect(replayedPlayer.energy).eq(0);
    expect(hasRevealedHiddenInformation(game, replayed, player, {
      restoredPromptCardsAreKnown: true,
    })).is.false;

    const beforeReveal = stepBackActionInput(replayed, player.id);
    expect(beforeReveal.getPlayerById(player.id).getWaitingFor()?.toModel(beforeReveal.getPlayerById(player.id)).type)
      .eq('amount');
    expect(hasRevealedHiddenInformation(replayed, beforeReveal, replayedPlayer, {
      restoredPromptCardsAreKnown: true,
    })).is.true;
  });

  it('keeps resources banked on InSpire when stepping back the card that paid them out', () => {
    const [rawGame, player] = testGame(2, {skipInitialCardSelection: true});
    const game = rawGame as Game;
    game.generation = 2;
    game.phase = Phase.ACTION;
    game.activePlayer = player;
    player.megaCredits = 100;

    const inSpire = new InSpire();
    inSpire.data = {titanium: 1};
    player.playedCards.push(inSpire);
    player.cardsInHand.push(new Satellites());
    player.takeAction(false);

    const accept = (input: InputResponse) => {
      const entry = prepareActionReplayEntry(game, player.id, input);
      expect(entry).not.eq(undefined);
      player.process(input);
      recordAcceptedActionReplayEntry(game, entry!);
    };

    const actionPrompt = player.getWaitingFor()?.toModel(player);
    if (actionPrompt?.type !== 'or') {
      throw new Error('Expected action prompt');
    }
    const playCardIndex = actionPrompt.options.findIndex((option) => option.type === 'projectCard');
    expect(playCardIndex).gte(0);
    accept({
      type: 'or',
      index: playCardIndex,
      response: {
        type: 'projectCard',
        card: CardName.SATELLITES,
        payment: Payment.of({megacredits: 10}),
      },
    });

    const inspirePrompt = player.getWaitingFor()?.toModel(player);
    if (inspirePrompt?.type !== 'or') {
      throw new Error('Expected InSpire choice');
    }
    expect(inspirePrompt.options.map((option) => option.title))
      .deep.eq(['Add titanium to InSpire', 'Take titanium from InSpire']);
    accept({type: 'or', index: 1, response: {type: 'option'}});
    expect(player.titanium).eq(1);
    expect(inSpire.data).deep.eq({titanium: 0});

    const rewound = stepBackActionInput(game, player.id);
    const rewoundPlayer = rewound.getPlayerById(player.id);
    const rewoundInSpire = cast(rewoundPlayer.playedCards.get(CardName.IN_SPIRE), InSpire);

    expect(rewoundInSpire.data).deep.eq({titanium: 1});
    expect(rewoundPlayer.titanium).eq(0);
  });
});
