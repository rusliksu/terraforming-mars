import {availableTurnUndo} from '@/server/game/TurnUndo';
import {randomUUID} from 'node:crypto';
import {getAutomationCompatibility} from '../bot/AutomationCompatibility';
import {resolveGlobalParameters} from '@/common/GlobalParameterConfig';
import {CardModel} from '../../common/models/CardModel';
import {Color} from '../../common/Color';
import {IGame} from '../IGame';
import {GameOptions} from '../game/GameOptions';
import {SimpleGameModel} from '../../common/models/SimpleGameModel';
import {GameOptionsModel} from '../../common/models/GameOptionsModel';
import {Board} from '../boards/Board';
import {Space} from '../boards/Space';
import {IPlayer} from '../IPlayer';
import {PlayerInput} from '../PlayerInput';
import {PlayerInputModel} from '../../common/models/PlayerInputModel';
import {PlayerViewModel, Protection, PublicPlayerModel} from '../../common/models/PlayerModel';
import {SpaceHighlight, SpaceModel} from '../../common/models/SpaceModel';
import {TileType} from '../../common/TileType';
import {Phase} from '../../common/Phase';
import {Resource} from '../../common/Resource';
import {ClaimedMilestoneModel, MilestoneScore} from '../../common/models/ClaimedMilestoneModel';
import {CONGLOMERATES_MILESTONE_NUMBERS} from '../../common/ma/ConglomeratesMilestoneNumbers';
import {publicConditionalDiscounts} from './publicConditionalDiscounts';
import {BaseMilestone} from '../milestones/IMilestone';
import {FundedAwardModel, AwardScore} from '../../common/models/FundedAwardModel';
import {getTurmoilModel} from '../models/TurmoilModel';
import {getConglomeratesModel} from '../models/ConglomeratesModel';
import {ConglomeratesExpansion} from '../conglomerates/ConglomeratesExpansion';
import {SpectatorModel} from '../../common/models/SpectatorModel';
import {GameModel, OtherDeckSizesModel} from '../../common/models/GameModel';
import {createPathfindersModel} from './PathfindersModel';
import {MoonModel} from '../../common/models/MoonModel';
import {VenusPhase2Model} from '../../common/models/VenusPhase2Model';
import {VENUS_STRATOPOLIS, VENUS_MAXWELL_BASE} from '../venusPhase2/VenusSurfaceBoard';
import {VenusPhase2Expansion} from '../venusPhase2/VenusPhase2Expansion';
import {CardName} from '../../common/cards/CardName';
import {AwardScorer} from '../awards/AwardScorer';
import {PlayerId, SpaceId} from '../../common/Types';
import {runId} from '../utils/server-ids';
import {cardsToModel, coloniesToModel} from './ModelUtils';
import {toName} from '../../common/utils/utils';
import {MAX_MILESTONES} from '../../common/constants';
import {getOceanPlacementContext} from './OceanPlacementContext';
import {projectFinalGreenery} from './finalGreeneryPresentation';
import {AstraMechanica} from '../cards/promo/AstraMechanica';
import {promptIdForModel} from './promptId';
import {aiHandOf} from '../aiFeedback/aiHandView';
import {escapeVelocityPenalty} from '../game/calculateVictoryPoints';
import {providerId} from '@/server/server/auth/AuthUser';

/* Who a player model is for: the player themselves, another player in the game, or a spectator. */
type Viewer = 'self' | 'opponent' | 'spectator';

export class Server {
  private static readonly FANMADE_CATALOG_REVISION = 'fanmade:rebalanced-v1';
  private static readonly inputIds = new WeakMap<PlayerInput, string>();

  private static getWaitingForId(input: PlayerInput | undefined): string | undefined {
    if (input === undefined) {
      return undefined;
    }
    let id = this.inputIds.get(input);
    if (id === undefined) {
      id = randomUUID();
      this.inputIds.set(input, id);
    }
    return id;
  }

  public static getSimpleGameModel(game: IGame, options?: {
    botPlayers?: Array<PlayerId>;
  }): SimpleGameModel {
    return {
      automationCompatibility: getAutomationCompatibility(game.gameOptions),
      fanmadeCatalogRevision: Server.FANMADE_CATALOG_REVISION,
      astraMechanicaReplayTargetExclusions: AstraMechanica.UNUSABLE_CARDS,
      activePlayer: game.activePlayer.color,
      botPlayers: options?.botPlayers,
      id: game.id,
      name: game.name,
      phase: game.phase,
      players: game.playersInGenerationOrder.map((player) => ({
        color: player.color,
        id: player.id,
        isBotControlled: this.isBotControlled(game, player.id),
        isSurrendered: game.surrenderedPlayerIds.has(player.id),
        name: player.name,
      })),
      spectatorId: game.spectatorId,
      gameOptions: this.getGameOptionsAsModel(game.gameOptions),
      mode: game.gameMode,
      lastSoloGeneration: game.lastSoloGeneration(),
      expectedPurgeTimeMs: game.expectedPurgeTimeMs(),
      createdTimeMs: game.createdTime.getTime(),
    };
  }

  private static getOtherDeckSizes(game: IGame): OtherDeckSizesModel {
    const options = game.gameOptions;
    const sizes = (deck: {drawPile: ReadonlyArray<unknown>, discardPile: ReadonlyArray<unknown>}) => ({
      drawPile: deck.drawPile.length,
      discardPile: deck.discardPile.length,
    });
    const dealer = game.turmoil?.globalEventDealer;
    return {
      corporations: sizes(game.corporationDeck),
      preludes: options.expansions.prelude ? sizes(game.preludeDeck) : undefined,
      ceos: options.expansions.ceo ? sizes(game.ceoDeck) : undefined,
      globalEvents: dealer === undefined ? undefined : sizes(dealer.deck),
    };
  }

  public static getGameModel(game: IGame): GameModel {
    const turmoil = getTurmoilModel(game);

    return {
      automationCompatibility: getAutomationCompatibility(game.gameOptions),
      fanmadeCatalogRevision: Server.FANMADE_CATALOG_REVISION,
      astraMechanicaReplayTargetExclusions: AstraMechanica.UNUSABLE_CARDS,
      aresData: game.aresData,
      awards: this.getAwards(game),
      colonies: coloniesToModel(game, game.colonies, false, true),
      conglomerates: getConglomeratesModel(game),
      deckSize: game.projectDeck.drawPile.length,
      discardPileSize: game.projectDeck.discardPile.length,
      otherDeckSizes: this.getOtherDeckSizes(game),
      discardedColonies: game.discardedColonies.map(toName),
      expectedPurgeTimeMs: game.expectedPurgeTimeMs(),
      gameAge: game.gameAge,
      gameId: game.id,
      inputSeq: game.shadowInputSeq,
      gameOptions: this.getGameOptionsAsModel(game.gameOptions),
      generation: game.getGeneration(),
      globalsPerGeneration: game.gameIsOver() ? game.globalsPerGeneration : [],
      highOrbitMarket: game.gameOptions.expansions.highOrbit ? game.highOrbitMarket : undefined,
      mode: game.gameMode,
      isSoloModeWin: game.isSoloModeWin(),
      isTerraformed: game.marsIsTerraformed(),
      lastSoloGeneration: game.lastSoloGeneration(),
      milestones: this.getMilestones(game),
      moon: this.getMoonModel(game),
      name: game.name,
      oceans: game.board.getOceanSpaces().length,
      oxygenLevel: game.getOxygenLevel(),
      passedPlayers: game.getPassedPlayers(),
      pathfinders: createPathfindersModel(game),
      phase: game.phase,
      spaces: this.getSpaces(game.board, game.gagarinBase, game.stJosephCathedrals, game.nomadSpace),
      spectatorId: game.spectatorId,
      step: game.lastSaveId,
      temperature: game.getTemperature(),
      tags: game.tags,
      turmoil: turmoil,
      undoCount: game.undoCount,
      venusScaleLevel: game.getVenusScaleLevel(),
      venusPhase2: this.getVenusPhase2Model(game),
    };
  }

  /** The players in generation order, then MarsBot's player if there is one. */
  private static getViewModelPlayers(game: IGame): ReadonlyArray<IPlayer> {
    const players = game.playersInGenerationOrder;
    return game.marsBotPlayer === undefined ? players : [...players, game.marsBotPlayer];
  }

  public static getPlayerModel(player: IPlayer): PlayerViewModel {
    const game = player.game;
    const waitingFor = player.getWaitingFor();

    const players: Array<PublicPlayerModel> = this.getViewModelPlayers(game).map((p) =>
      this.getPlayer(p, p.color === player.color ? 'self' : 'opponent', {}, player));

    const thisPlayerIndex = players.findIndex((p) => p.color === player.color);
    const thisPlayer: PublicPlayerModel = players[thisPlayerIndex];

    const rv: PlayerViewModel = {
      gameId: game.id,
      canStepBack: game.gameOptions.undoStepOption === true &&
        game.actionReplayState !== undefined &&
        game.actionReplayState !== null &&
        game.actionReplayState.entries.length > 0 &&
        game.actionReplayState.currentActorId === player.id,
      canUndoResearchPurchase: player.canUndoResearchPurchase(),
      turnUndoId: availableTurnUndo(player)?.id,
      turnMayBeTakenBack: game.turnUndo && game.activePlayer === player &&
        availableTurnUndo(game.getPlayerById(game.turnUndo.playerId)) !== undefined,
      cardsInHand: cardsToModel(player, player.cardsInHand, {showCalculatedCost: true}),
      ceoCardsInHand: cardsToModel(player, Array.from(player.ceoCardsInHand)),
      dealtCorporationCards: cardsToModel(player, player.dealtCorporationCards),
      dealtPreludeCards: cardsToModel(player, player.dealtPreludeCards),
      dealtCeoCards: cardsToModel(player, player.dealtCeoCards),
      dealtProjectCards: cardsToModel(player, player.dealtProjectCards),
      draftedCards: cardsToModel(player, player.draftedCards, {showCalculatedCost: true}),
      game: this.getGameModel(player.game),
      id: player.id,
      color: player.color,
      pickedCorporationCard: player.pickedCorporationCard ? cardsToModel(player, [player.pickedCorporationCard]) : [],
      preludeCardsInHand: cardsToModel(player, player.preludeCardsInHand),
      requestId: player.requestId,
      runId: runId,
      thisPlayer: thisPlayer,
      waitingFor: player.aiLevel !== undefined ? undefined : this.getWaitingFor(player, waitingFor),
      waitingForId: player.aiLevel !== undefined ? undefined : this.getWaitingForId(waitingFor),
      players: players,
      autopass: player.autopass,
    };
    if (rv.waitingFor && thisPlayer.victoryPointsBreakdown.detailsCards.length > 0) {
      Server.addActionCardPoints(rv.waitingFor, thisPlayer.tableau);
    }
    return rv;
  }

  private static addActionCardPoints(input: PlayerInputModel, tableau: ReadonlyArray<CardModel>): void {
    if (input.type === 'or' || input.type === 'and') {
      for (const option of input.options) {
        Server.addActionCardPoints(option, tableau);
      }
    } else if (input.type === 'card' && input.selectBlueCardAction) {
      for (const card of input.cards) {
        const played = tableau.find((c) => c.name === card.name);
        if (played?.currentVictoryPoints !== undefined) {
          card.currentVictoryPoints = played.currentVictoryPoints;
        }
      }
    }
  }

  public static getSpectatorModel(game: IGame): SpectatorModel {
    return {
      color: 'neutral',
      id: game.spectatorId,
      gameId: game.id,
      game: this.getGameModel(game),
      players: this.getViewModelPlayers(game).map((p) => this.getPlayer(p, 'spectator')),
      thisPlayer: undefined,
      runId: runId,
    };
  }

  public static getSelfReplicatingRobotsTargetCards(player: IPlayer): Array<CardModel> {
    return player.getSelfReplicatingRobotsTargetCards().map((targetCard) => {
      const model: CardModel = {
        resources: targetCard.resourceCount,
        name: targetCard.name,
        calculatedCost: player.getCardCost(targetCard),
        isSelfReplicatingRobotsCard: true,
      };
      return model;
    });
  }

  public static getMilestones(game: IGame): Array<ClaimedMilestoneModel> {
    const allMilestones = game.milestones;
    const claimedMilestones = game.claimedMilestones;
    const milestoneModels: Array<ClaimedMilestoneModel> = [];

    for (const milestone of allMilestones) {
      const claimed = claimedMilestones.find(
        (m) => m.milestone.name === milestone.name,
      );
      // Unclaimed milestones keep their scores after the last spot is taken: the panel dims them
      // instead of blanking the values, and they are no longer claimable by then.
      const closed = claimed === undefined && claimedMilestones.length >= MAX_MILESTONES;
      let scores: Array<MilestoneScore> = [];
      let teamScores: ReturnType<typeof ConglomeratesExpansion.getTeamScores> | undefined = undefined;
      if (claimed === undefined) {
        scores = game.players.map((player) => ({
          color: player.color,
          score: milestone.getScore(player),
          claimable: !closed && milestone.canClaim(player),
        }));
        if (game.gameOptions.expansions.conglomerates) {
          teamScores = ConglomeratesExpansion.getTeamScores(
            game,
            (player) => milestone.getScore(player),
            milestone.name === 'Generalist2',
          );
        }
      }

      milestoneModels.push({
        playerName: claimed?.player.name,
        color: claimed?.player.color,
        name: milestone.name,
        threshold: CONGLOMERATES_MILESTONE_NUMBERS[milestone.name] ?? (milestone instanceof BaseMilestone ? milestone.threshold : undefined),
        scores,
        teamScores,
      });
    }

    return milestoneModels;
  }

  public static getAwards(game: IGame): Array<FundedAwardModel> {
    const fundedAwards = game.fundedAwards;
    const awardModels: Array<FundedAwardModel> = [];

    for (const award of game.awards) {
      const funded = fundedAwards.find((a) => a.award.name === award.name);
      const scorer = new AwardScorer(game, award);
      // Every award keeps its scores, funded or not: after the last spot is taken the panel dims
      // the remaining ones instead of blanking them.
      const scores: Array<AwardScore> = game.players.map((player) => ({
        color: player.color,
        score: scorer.get(player),
      }));
      const teamScores = game.gameOptions.expansions.conglomerates ?
        ConglomeratesExpansion.getTeamScores(game, (player) => scorer.get(player)) : undefined;

      awardModels.push({
        playerName: funded?.player.name,
        color: funded?.player.color,
        name: award.name,
        scores: scores,
        teamScores,
      });
    }

    return awardModels;
  }

  public static getWaitingFor(
    player: IPlayer,
    waitingFor: PlayerInput | undefined,
  ): PlayerInputModel | undefined {
    if (waitingFor === undefined) {
      return undefined;
    }
    // TODO(kberg): in theory this should be in all the other toModel calls.
    const model = projectFinalGreenery(player, waitingFor, waitingFor.toModel(player));
    model.warning = waitingFor.warning;
    if (waitingFor.annotation !== undefined) {
      model.annotation = waitingFor.annotation;
    }
    model.promptId = promptIdForModel(model);
    return model;
    // showReset: player.game.inputsThisRound > 0 && player.game.resettable === true && player.game.phase === Phase.ACTION,
  }

  /** Identity of the prompt currently offered to this player. */
  public static getWaitingForPromptId(player: IPlayer): string | undefined {
    return Server.getWaitingFor(player, player.getWaitingFor())?.promptId;
  }

  /**
   * Builds the public model of `player` as `viewer` sees it.
   *
   * Players see their own VP even if the feature is off. Spectators don't see Discord ids.
   * The legacy boolean form is still accepted for custom callers and tests: true = self, false = opponent.
   */
  public static getPlayer(
    player: IPlayer,
    viewer: Viewer | boolean,
    options: {includePrivateCards?: boolean} = {},
    reader?: IPlayer,
  ): PublicPlayerModel {
    const resolvedViewer: Viewer = typeof viewer === 'boolean' ? (viewer ? 'self' : 'opponent') : viewer;
    const game = player.game;
    const useHandicap = game.players.some((p) => p.handicap !== 0);
    const availableActions = player.getPlayableActionCards();
    const tableau = player.tableau.asArray();
    const model: PublicPlayerModel = {
      actionsTakenThisRound: player.actionsTakenThisRound,
      actionsTakenThisGame: player.actionsTakenThisGame,
      actionsThisGeneration: Array.from(player.actionsThisGeneration),
      alliedParty: player.alliedParty,
      availableBlueCardActionCount: availableActions.length,
      availableBlueCardActions: resolvedViewer === 'self' ? availableActions.map((card) => card.name) : undefined,
      cardCost: player.cardCost,
      cardDiscount: player.colonies.cardDiscount,
      conditionalDiscounts: publicConditionalDiscounts(player),
      cardsInHandNbr: player.cardsInHand.length,
      citiesCount: game.board.getCities(player).length + VenusPhase2Expansion.getCitiesCount(game, player),
      coloniesCount: player.getColoniesCount(),
      color: player.color,
      discordId: resolvedViewer === 'spectator' || player.user === undefined ? undefined : providerId(player.user, 'discord'),
      energy: player.energy,
      energyProduction: player.production.energy,
      fleetSize: player.colonies.getFleetSize(),
      handicap: useHandicap ? player.handicap : undefined,
      heat: player.heat,
      heatProduction: player.production.heat,
      id: game.phase === Phase.END ? player.id : undefined,
      influence: game.turmoil === undefined ? 0 : game.turmoil.getInfluence(player),
      isActive: player.id === game.activePlayer.id,
      isBotControlled: this.isBotControlled(game, player.id),
      isSurrendered: game.surrenderedPlayerIds.has(player.id),
      lastCardPlayed: player.lastCardPlayed,
      megacredits: player.megaCredits,
      megacreditProduction: player.production.megacredits,
      name: player.name,
      needsToDraft: player.needsToDraft,
      needsToResearch: !game.hasResearched(player),
      noTagsCount: player.tags.numberOfCardsWithNoTags(),
      plants: player.plants,
      plantProduction: player.production.plants,
      protectedResources: Server.getResourceProtections(player),
      protectedProduction: Server.getProductionProtections(player),
      tableau: cardsToModel(player, tableau, {showResources: true}),
      selfReplicatingRobotsCards: Server.getSelfReplicatingRobotsTargetCards(player),
      steel: player.steel,
      steelProduction: player.production.steel,
      steelValue: player.getSteelValue(),
      tags: player.tags.countAllTags(),
      terraformRating: player.terraformRating,
      timer: player.timer.toModel(),
      titanium: player.titanium,
      titaniumProduction: player.production.titanium,
      titaniumValue: player.getTitaniumValue(),
      // Warmonger counts cards that left the tableau (events, CEOs), and the client cannot rebuild
      // that count from public cards alone.
      warmongerCards: player.warmongerCards,
      tradesThisGeneration: player.colonies.usedTradeFleets,
      underworldData: player.underworldData,
      conglomeratesData: player.conglomeratesData,
      conglomeratesTeamColor: ConglomeratesExpansion.teamDisplayColor(player),
      victoryPointsBreakdown: {
        terraformRating: 0,
        milestones: 0,
        awards: 0,
        greenery: 0,
        city: 0,
        escapeVelocity: 0,
        moonHabitats: 0,
        moonMines: 0,
        moonRoads: 0,
        venusCloudCities: 0,
        venusGasMines: 0,
        planetaryTracks: 0,
        victoryPoints: 0,
        total: 0,
        detailsCards: [],
        detailsMilestones: [],
        detailsAwards: [],
        detailsPlanetaryTracks: [],
        negativeVP: 0,
      },
      victoryPointsByGeneration: [],
      globalParameterSteps: {},
    };

    if (Server.isVictoryPointsVisible(game, resolvedViewer)) {
      model.victoryPointsBreakdown = player.getVictoryPoints();
      // Reuse the final, adjusted score and never expose it outside the VP visibility check.
      const points = new Map(model.victoryPointsBreakdown.detailsCards.map((row) => [row.cardName, row.victoryPoint]));
      for (const [index, card] of tableau.entries()) {
        if (typeof card.metadata.victoryPoints === 'object' && points.has(card.name)) {
          model.tableau[index].currentVictoryPoints = points.get(card.name);
        }
      }
      model.victoryPointsByGeneration = player.victoryPointsByGeneration;
      model.globalParameterSteps = player.globalParameterSteps;
    } else {
      // The clock and the action count are public, so the time penalty shows even while the rest of the VP is hidden.
      const penalty = escapeVelocityPenalty(player);
      if (penalty > 0) {
        model.victoryPointsBreakdown.escapeVelocity = -penalty;
      }
    }

    if (options.includePrivateCards === true) {
      model.spectatorCards = {
        cardsInHand: cardsToModel(player, player.cardsInHand, {showCalculatedCost: true}),
        ceoCardsInHand: cardsToModel(player, Array.from(player.ceoCardsInHand)),
        preludeCardsInHand: cardsToModel(player, player.preludeCardsInHand),
      };
    }

    model.deltaProject = player.deltaProjectData;
    model.epsilonDample = player.epsilonDampleData;

    if (game.gameOptions.expansions.colonies) {
      model.tradeFleet = player.colonies.getTradeFleetModel();
      if (resolvedViewer === 'self') {
        model.colonyTradeContext = player.colonies.getTradeContext();
      }
    }

    if (resolvedViewer === 'self') {
      model.oceanPlacementContext = getOceanPlacementContext(player);
    }

    model.aiHand = aiHandOf(player, reader);

    return model;
  }

  private static isBotControlled(game: IGame, playerId: PlayerId): boolean {
    return game.botPlayerIds.has(playerId) || game.surrenderedPlayerIds.has(playerId);
  }

  /** Returns true when the player's victory points may be sent in this model. */
  private static isVictoryPointsVisible(game: IGame, viewer: Viewer): boolean {
    if (game.phase === Phase.END) {
      return true;
    }
    switch (game.gameOptions.showVP) {
    case 'all':
      return true;
    case 'yours':
      return viewer === 'self' || game.gameMode === 'solo';
    case 'none':
      return false;
    }
  }
  private static getResourceProtections(player: IPlayer) {
    const protection: Record<Resource, Protection> = {
      megacredits: 'off',
      steel: 'off',
      titanium: 'off',
      plants: 'off',
      energy: 'off',
      heat: 'off',
    };

    if (player.alloysAreProtected()) {
      protection.steel = 'on';
      protection.titanium = 'on';
    }

    if (player.megacreditsAreProtected()) {
      protection.megacredits = 'on';
    }

    if (player.plantsAreProtected()) {
      protection.plants = 'on';
    } else if (player.tableau.has(CardName.BOTANICAL_EXPERIENCE)) {
      protection.plants = 'half';
    }

    return protection;
  }

  private static getProductionProtections(player: IPlayer) {
    const defaultProteection = player.tableau.has(CardName.PRIVATE_SECURITY) ? 'on' : 'off';
    const protection: Record<Resource, Protection> = {
      megacredits: defaultProteection,
      steel: defaultProteection,
      titanium: defaultProteection,
      plants: defaultProteection,
      energy: defaultProteection,
      heat: defaultProteection,
    };

    if (player.alloysAreProtected()) {
      protection.steel = 'on';
      protection.titanium = 'on';
    }

    return protection;
  }

  // Oceans can't be owned so they shouldn't have a color associated with them
  // Land claim can have a color on a space without a tile
  private static getColor(space: Space): Color | undefined {
    if (
      (space.tile === undefined || space.tile.tileType !== TileType.OCEAN) &&
    space.player !== undefined
    ) {
      return space.player.color;
    }
    if (space.tile?.protectedHazard === true) {
      return 'bronze';
    }
    return undefined;
  }

  public static getSpaces(
    board: Board,
    gagarin: ReadonlyArray<SpaceId> = [],
    cathedrals: ReadonlyArray<SpaceId> = [],
    nomads: SpaceId | undefined = undefined): Array<SpaceModel> {
    const noctisCitySpaceId = board.noctisCitySpaceId;

    return board.spaces.map((space) => {
      let highlight: SpaceHighlight = undefined;
      if (space.volcanic) {
        highlight = 'volcanic';
      } else if (noctisCitySpaceId === space.id) {
        highlight = 'noctis';
      }

      const model: SpaceModel = {
        x: space.x,
        y: space.y,
        id: space.id,
        spaceType: space.spaceType,
        bonus: space.bonus,
      };
      const a9 = board.A9[space.id];
      if (a9 !== undefined) {
        model.a9 = a9;
      }
      const tileType = space.tile?.tileType;
      if (tileType !== undefined) {
        model.tileType = tileType;
      }
      if (space.cube !== undefined) {
        model.cube = space.cube;
      }
      const color = this.getColor(space);
      if (color !== undefined) {
        model.color = color;
      }
      if (highlight !== undefined) {
        model.highlight = highlight;
      }
      if (space.tile?.rotated === true) {
        model.rotated = true;
      }
      const gagarinIndex = gagarin.indexOf(space.id);
      if (gagarinIndex > -1) {
        model.gagarin = gagarinIndex;
      }
      if (cathedrals.includes(space.id)) {
        model.cathedral = true;
      }
      if (space.id === nomads) {
        model.nomads = true;
      }
      if (space.undergroundResources !== undefined) {
        model.undergroundResource = space.undergroundResources;
      }
      if (space.excavator !== undefined) {
        model.excavator = space.excavator.color;
      }
      if (space.coOwner !== undefined) {
        model.coOwner = space.coOwner.color;
      }

      return model;
    });
  }

  public static getGameOptionsAsModel(options: GameOptions): GameOptionsModel {
    return {
      altVenusBoard: options.altVenusBoard,
      aresExtremeVariant: options.aresExtremeVariant,
      boardName: options.boardName,
      globalParameters: options.expansions.venusPhase2 ?
        resolveGlobalParameters(options.globalParameters, true, options.venusPhase2Max) : options.globalParameters,
      customBoardRows: options.customBoard?.rows,
      bannedCards: options.bannedCards,
      bannedColonies: options.bannedColonies ?? [],
      ...(options.escapeVelocity === undefined || options.escapeVelocity === null ? {} : {escapeVelocity: options.escapeVelocity}),
      draftVariant: options.draftVariant,
      expansions: options.expansions,
      experiment: options.experiment,
      fastModeOption: options.fastModeOption,
      includedCards: options.includedCards,
      includeFanMA: options.includeFanMA,
      initialDraftVariant: options.initialDraftVariant,
      initialDraftOneWay: options.initialDraftOneWay === true,
      noEloGame: options.noEloGame === true,
      turnBasedGame: options.turnBasedGame === true,
      preludeDraftVariant: options.preludeDraftVariant,
      ceosDraftVariant: options.ceosDraftVariant,
      politicalAgendasExtension: options.politicalAgendasExtension,
      removeNegativeGlobalEvents: options.removeNegativeGlobalEventsOption,
      showVP: options.showVP,
      showOtherPlayersVP: options.showVP === 'all',
      privateHands: options.privateHands !== false,
      aiAnalysis: options.aiAnalysis,
      showTimers: options.showTimers,
      shuffleMapOption: options.shuffleMapOption,
      solarPhaseOption: options.solarPhaseOption,
      soloTR: options.soloTR,
      randomMA: options.randomMA,
      requiresMoonTrackCompletion: options.requiresMoonTrackCompletion,
      requiresVenusTrackCompletion: options.requiresVenusTrackCompletion,
      twoCorpsVariant: options.twoCorpsVariant,
      undoOption: options.undoOption || options.undoStepOption === true,
      undoStepOption: options.undoStepOption === true,

      // These are only supplied for the JSON, and
      // some of them can be a bit large.
      aresHazards: options.aresHazards,
      clonedGamedId: options.clonedGamedId,
      customCeos: options.customCeos,
      customColoniesList: options.customColoniesList,
      customCorporationsList: options.customCorporationsList,
      customPreludes: options.customPreludes,
      modularMA: options.modularMA,
      moonStandardProjectVariant: options.moonStandardProjectVariant,
      moonStandardProjectVariant1: options.moonStandardProjectVariant1,
      startingCeos: options.startingCeos,
      startingCorporations: options.startingCorporations,
      startingPreludes: options.startingPreludes,
    };
  }

  private static getMoonModel(game: IGame): MoonModel | undefined {
    const moonData = game.moonData;
    if (moonData) {
      return {
        logisticRate: moonData.logisticRate,
        miningRate: moonData.miningRate,
        habitatRate: moonData.habitatRate,
        spaces: this.getSpaces(moonData.moon),
      };
    }
    return undefined;
  }

  private static getVenusPhase2Model(game: IGame): VenusPhase2Model | undefined {
    const venusPhase2Data = game.venusPhase2Data;
    if (venusPhase2Data) {
      const spaces = this.getSpaces(venusPhase2Data.venusSurface);
      // Stratopolis/Maxwell Base's reserved spot has no tile yet -- generic space-type styling
      // renders it identically to any other plain land hex, so without a highlight it's easy to
      // miss entirely (unlike Noctis City's own reserved spot on the Mars board, which gets one).
      for (const space of spaces) {
        if (space.id === VENUS_STRATOPOLIS || space.id === VENUS_MAXWELL_BASE) {
          space.highlight = 'venusReserved';
        }
      }
      return {spaces};
    }
    return undefined;
  }
}
