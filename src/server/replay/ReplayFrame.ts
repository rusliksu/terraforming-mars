import {GlobalParametersConfig, ParameterTrack} from '@/common/GlobalParameterConfig';
import {GlobalParameter} from '@/common/GlobalParameter';
import {HAZARD_CONSTRAINTS} from '@/common/ares/AresData';
import {LogMessageData} from '@/common/logs/LogMessageData';
import {CardModel} from '@/common/models/CardModel';
import {GameModel} from '@/common/models/GameModel';
import {PublicPlayerModel} from '@/common/models/PlayerModel';
import {ReplayFrame} from '@/common/models/ReplayModel';
import {Timer} from '@/common/Timer';
import {Units} from '@/common/Units';
import {Game} from '@/server/Game';
import {Server} from '@/server/models/ServerModel';
import {SerializedGame} from '@/server/SerializedGame';

/** Selects response fields explicitly so newly added model fields stay private. */
function pick<T, K extends keyof T>(source: T, keys: ReadonlyArray<K>): Pick<T, K> {
  return Object.fromEntries(keys.map((key) => [key, source[key]])) as Pick<T, K>;
}

function publicTrack(track: ParameterTrack): ParameterTrack {
  return {
    ...pick(track, ['min', 'max', 'step']),
    bonuses: track.bonuses.map((bonus) => 'amount' in bonus ?
      pick(bonus, ['value', 'kind', 'amount']) : pick(bonus, ['value', 'kind'])),
  };
}

function publicParameters(parameters: GlobalParametersConfig | undefined): GlobalParametersConfig | undefined {
  if (parameters === undefined) {
    return undefined;
  }
  return {
    temperature: publicTrack(parameters.temperature), oxygen: publicTrack(parameters.oxygen),
    venus: publicTrack(parameters.venus),
    oceans: parameters.oceans.requirementMultiplier === undefined ?
      {max: parameters.oceans.max} : pick(parameters.oceans, ['max', 'requirementMultiplier']),
    heatForTemperature: parameters.heatForTemperature,
  };
}

function publicCard(card: CardModel): CardModel {
  return {
    ...pick(card, ['name', 'resources', 'calculatedCost', 'isSelfReplicatingRobotsCard', 'isDisabled',
      'bonusResource', 'cloneTag', 'standardProjectCanPayWith', 'warnings', 'combinedDisplayName', 'inSpireResources']),
    customCard: card.customCard === undefined ? undefined : pick(card.customCard,
      ['type', 'cost', 'tags', 'requirements', 'metadata', 'resourceType', 'module', 'compatibility']),
    discount: card.discount?.map((discount) => pick(discount, ['amount', 'tag'])),
    additionalProjectCosts: card.additionalProjectCosts === undefined ? undefined :
      pick(card.additionalProjectCosts, ['thinkTankResources', 'aeronGenomicsResources', 'redsCost']),
    reserveUnits: card.reserveUnits === undefined ? undefined : pick(card.reserveUnits, Units.keys),
  };
}

function publicPlayer(player: PublicPlayerModel, timer: PublicPlayerModel['timer']): PublicPlayerModel {
  const vp = player.victoryPointsBreakdown;
  return {
    ...pick(player, ['actionsTakenThisRound', 'actionsThisGeneration', 'actionsTakenThisGame',
      'availableBlueCardActionCount', 'cardCost', 'cardDiscount', 'cardsInHandNbr', 'citiesCount', 'coloniesCount',
      'color', 'energy', 'energyProduction', 'fleetSize', 'handicap', 'heat', 'heatProduction', 'influence',
      'isActive', 'isBotControlled', 'isSurrendered', 'lastCardPlayed', 'megacredits', 'megacreditProduction',
      'name', 'needsToDraft', 'needsToResearch', 'noTagsCount', 'plants', 'plantProduction', 'steel',
      'steelProduction', 'steelValue', 'tags', 'terraformRating', 'titanium', 'titaniumProduction',
      'titaniumValue', 'tradesThisGeneration', 'victoryPointsByGeneration', 'warmongerCards']),
    id: undefined,
    conglomeratesTeamColor: player.conglomeratesTeamColor,
    conglomeratesData: {
      coordination: player.conglomeratesData.coordination,
      teamActionCosts: pick(player.conglomeratesData.teamActionCosts, ['givePatent', 'facilitySharing', 'donation']),
    },
    alliedParty: player.alliedParty === undefined ? undefined : {
      partyName: player.alliedParty.partyName,
      agenda: pick(player.alliedParty.agenda, ['bonusId', 'policyId']),
    },
    deltaProject: player.deltaProject === undefined ? undefined : pick(player.deltaProject, ['position', 'jovianBonus', 'blocked']),
    epsilonDample: player.epsilonDample === undefined ? undefined : pick(player.epsilonDample, ['position', 'jovianBonus', 'blocked']),
    tableau: player.tableau.map(publicCard),
    selfReplicatingRobotsCards: player.selfReplicatingRobotsCards.map(publicCard),
    protectedResources: pick(player.protectedResources, Units.keys),
    protectedProduction: pick(player.protectedProduction, Units.keys),
    timer: {...pick(timer, ['sumElapsed', 'startedAt']), running: false},
    underworldData: {
      corruption: player.underworldData.corruption,
      activeBonus: player.underworldData.activeBonus,
      tokens: player.underworldData.tokens.map((token) => pick(token, ['token', 'shelter', 'active'])),
    },
    globalParameterSteps: pick(player.globalParameterSteps, Object.values(GlobalParameter)),
    victoryPointsBreakdown: {
      ...pick(vp, ['terraformRating', 'milestones', 'awards', 'greenery', 'city', 'escapeVelocity', 'moonHabitats',
        'moonMines', 'moonRoads', 'venusCloudCities', 'venusGasMines', 'planetaryTracks', 'victoryPoints', 'total', 'negativeVP']),
      detailsCards: vp.detailsCards.map((card) => pick(card, ['cardName', 'victoryPoint'])),
      detailsMilestones: vp.detailsMilestones.map((detail) => pick(detail, ['message', 'messageArgs', 'victoryPoint'])),
      detailsAwards: vp.detailsAwards.map((detail) => pick(detail, ['message', 'messageArgs', 'victoryPoint'])),
      detailsPlanetaryTracks: vp.detailsPlanetaryTracks.map((detail) => pick(detail, ['tag', 'points'])),
    },
  };
}

function publicGame(game: GameModel): GameModel {
  const ares = game.aresData;
  return {
    ...pick(game, ['awards', 'colonies', 'deckSize', 'discardPileSize', 'discardedColonies', 'otherDeckSizes', 'gameAge', 'gameId',
      'inputSeq', 'generation', 'isSoloModeWin', 'isTerraformed', 'lastSoloGeneration', 'milestones', 'mode',
      'name', 'oceans', 'oxygenLevel', 'passedPlayers', 'pathfinders', 'phase', 'spaces', 'spectatorId',
      'step', 'temperature', 'tags', 'undoCount', 'venusScaleLevel']),
    expectedPurgeTimeMs: 0,
    conglomerates: game.conglomerates === undefined ? undefined : {
      teams: game.conglomerates.teams.map((team) => ({
        ...pick(team, ['id', 'playerColors', 'teamColor', 'memberScores', 'name']),
        playerIds: [],
        victoryPoints: pick(team.victoryPoints, ['players', 'milestones', 'awards', 'bonuses', 'total']),
      })),
    },
    highOrbitMarket: game.highOrbitMarket?.map((row) => pick(row, ['locked', 'slots'])),
    venusPhase2: game.venusPhase2 === undefined ? undefined : pick(game.venusPhase2, ['spaces']),
    globalsPerGeneration: game.globalsPerGeneration.map((generation) => pick(generation, Object.values(GlobalParameter))),
    aresData: ares === undefined ? undefined : {
      includeHazards: ares.includeHazards,
      hazardData: Object.fromEntries(HAZARD_CONSTRAINTS.map((key) => [key,
        pick(ares.hazardData[key], ['threshold', 'available'])])) as typeof ares.hazardData,
      milestoneResults: [],
    },
    gameOptions: {
      globalParameters: publicParameters(game.gameOptions.globalParameters),
      customBoardRows: game.gameOptions.customBoardRows,
      automa: pick(game.gameOptions.automa, ['enabled', 'difficulty']),
      ...pick(game.gameOptions, ['altVenusBoard', 'aresExtremeVariant', 'boardName', 'bannedCards', 'bannedColonies', 'expansions',
        'draftVariant', 'fastModeOption', 'includedCards', 'includeFanMA', 'initialDraftVariant', 'initialDraftOneWay',
        'noEloGame', 'turnBasedGame', 'preludeDraftVariant', 'ceosDraftVariant', 'politicalAgendasExtension',
        'removeNegativeGlobalEvents', 'showVP', 'showTimers', 'shuffleMapOption', 'solarPhaseOption',
        'soloTR', 'randomMA', 'requiresMoonTrackCompletion', 'requiresVenusTrackCompletion', 'twoCorpsVariant']),
      escapeVelocity: game.gameOptions.escapeVelocity === undefined ? undefined :
        pick(game.gameOptions.escapeVelocity, ['thresholdMinutes', 'bonusSectionsPerAction', 'penaltyPeriodMinutes', 'penaltyVPPerPeriod']),
      privateHands: true,
      undoOption: false,
      undoStepOption: false,
      aresHazards: false,
      customCeos: [],
      customColoniesList: [],
      customCorporationsList: [],
      customPreludes: [],
      modularMA: false,
      moonStandardProjectVariant: false,
      moonStandardProjectVariant1: false,
      startingCeos: 0,
      startingCorporations: 0,
      startingPreludes: 0,
    },
    moon: game.moon === undefined ? undefined : pick(game.moon, ['spaces', 'habitatRate', 'miningRate', 'logisticRate']),
    turmoil: game.turmoil === undefined ? undefined : {
      ...pick(game.turmoil, ['chairman', 'ruling', 'dominant', 'parties', 'lobby', 'reserve', 'distant', 'coming', 'current', 'policyActionUsers']),
      politicalAgendas: game.turmoil.politicalAgendas === undefined ? undefined : Object.fromEntries(
        Object.entries(game.turmoil.politicalAgendas)
          .filter(([, agenda]) => agenda !== undefined)
          .map(([party, agenda]) => [party, pick(agenda, ['bonusId', 'policyId'])])),
    },
  };
}

/** Builds a public frame without resuming the game or exposing the stored JSON. */
export function toReplayFrame(saved: SerializedGame): ReplayFrame {
  const game = Game.deserialize(saved, {viewOnly: true});
  const timers = Object.fromEntries(saved.players.map((player) => [player.color, player.timer] as const));
  for (const [index, player] of game.players.entries()) {
    player.timer = Timer.deserialize({...saved.players[index].timer, running: false}, false);
  }
  const model = Server.getSpectatorModel(game);
  return {
    saveId: saved.lastSaveId,
    view: {id: game.spectatorId, color: 'neutral', runId: 'replay', thisPlayer: undefined,
      game: publicGame(model.game), players: model.players.map((player) => publicPlayer(player, timers[player.color]))},
    logs: game.gameLog
      .filter((message) => message.playerId === undefined && !message.hiddenFor?.includes(game.spectatorId))
      .map((message) => ({
        ...pick(message, ['type', 'message', 'timestamp', 'canceled', 'actionId', 'actionStart', 'actionEnd', 'effect', 'replayGlobalEffects']),
        data: message.data.map((datum) => ({
          type: datum.type, value: datum.value,
          attrs: datum.attrs === undefined ? undefined : pick(datum.attrs, ['tags', 'cost', 'ellipsis']),
        } as LogMessageData)),
      })),
  };
}
