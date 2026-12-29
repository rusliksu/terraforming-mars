import {CardModel} from './CardModel';
import {ConditionalDiscountModel} from './ConditionalDiscountModel';
import {Color} from '../Color';
import {VictoryPointsBreakdown} from '../game/VictoryPointsBreakdown';
import {PlayerInputModel} from './PlayerInputModel';
import {TimerModel} from './TimerModel';
import {GameModel} from './GameModel';
import {GameId, PlayerId, ParticipantId} from '../Types';
import {AiLevel} from '../ai/AiLevel';
import {CardName} from '../cards/CardName';
import {Resource} from '../Resource';
import {PartyName} from '../turmoil/PartyName';
import {Agenda} from '../turmoil/Types';
import {Tag} from '../cards/Tag';
import {UnderworldPlayerData} from '../underworld/UnderworldPlayerData';
import {ConglomeratesPlayerData} from '../conglomerates/ConglomeratesPlayerData';
import {GlobalParameter} from '../GlobalParameter';
import {DeltaProjectPlayerModel} from './DeltaProjectPlayerModel';
import {ColonyTradeContextModel, TradeFleetModel} from './ColonyTradeContextModel';
import {OceanPlacementContextModel} from './OceanPlacementContextModel';
import {MarsBotModel} from './MarsBotModel';

export interface ViewModel {
  gameId?: GameId;
  canStepBack?: boolean;
  canUndoResearchPurchase?: boolean;
  turnUndoId?: string;
  turnMayBeTakenBack?: boolean;
  game: GameModel;
  players: Array<PublicPlayerModel>;
  id: ParticipantId;
  color: Color;
  thisPlayer: PublicPlayerModel | undefined;
  runId: string;
}

type AlliedPartyModel = {
  partyName: PartyName;
  agenda: Agenda;
};

// 'off': Resources (or production) are unprotected.
// 'on': Resources (or production) are protected.
// 'half': Half resources are protected when targeted. Applies to Botanical Experience.
export type Protection = 'off' | 'on' | 'half';

/** Hand of an AI player in an analysis game; `hidden` while the reader still buys his own cards. */
export type AiHandModel = {
  cards: ReadonlyArray<CardModel>;
  hidden: boolean;
};

export type SpectatorCardsModel = {
  cardsInHand: ReadonlyArray<CardModel>;
  ceoCardsInHand: ReadonlyArray<CardModel>;
  preludeCardsInHand: ReadonlyArray<CardModel>;
}

/** The public information about a player */
export type PublicPlayerModel = {
  actionsTakenThisRound: number;
  actionsThisGeneration: ReadonlyArray<CardName>;
  actionsTakenThisGame: number;
  alliedParty?: AlliedPartyModel;
  availableBlueCardActionCount: number;
  /** Only the owner sees which actions pass checks involving private cards. */
  availableBlueCardActions?: ReadonlyArray<CardName>;
  cardCost: number;
  cardDiscount: number;
  conditionalDiscounts?: ReadonlyArray<ConditionalDiscountModel>;
  cardsInHandNbr: number;
  citiesCount: number;
  coloniesCount: number;
  colonyTradeContext?: ColonyTradeContextModel;
  oceanPlacementContext?: OceanPlacementContextModel;
  color: Color;
  deltaProject?: DeltaProjectPlayerModel;
  epsilonDample?: DeltaProjectPlayerModel;
  /** The Discord id of the user holding this seat, when it is claimed. Not sent to spectators. */
  discordId?: string;
  energy: number;
  energyProduction: number;
  fleetSize: number;
  tradeFleet?: TradeFleetModel;
  handicap: number | undefined;
  heat: number;
  heatProduction: number;
  id: PlayerId | undefined;
  influence: number;
  isActive: boolean;
  isBotControlled: boolean;
  /** Present for computer-controlled players. */
  aiLevel?: AiLevel;
  isSurrendered: boolean;
  lastCardPlayed?: CardName;
  marsBot?: MarsBotModel;
  megacredits: number;
  megacreditProduction: number;
  name: string;
  needsToDraft: boolean | undefined;
  needsToResearch: boolean | undefined;
  noTagsCount: number;
  plants: number;
  plantProduction: number;
  protectedResources: Record<Resource, Protection>;
  protectedProduction: Record<Resource, Protection>;
  spectatorCards?: SpectatorCardsModel;
  tableau: ReadonlyArray<CardModel>;
  /** Warmonger cards kept outside the tableau — event and CEO plays the Warmonger award counts. */
  warmongerCards: number;
  selfReplicatingRobotsCards: Array<CardModel>;
  steel: number;
  steelProduction: number;
  steelValue: number;
  tags: Record<Tag, number>
  terraformRating: number;
  timer: TimerModel;
  titanium: number;
  titaniumProduction: number;
  titaniumValue: number;
  tradesThisGeneration: number;
  underworldData: UnderworldPlayerData,
  conglomeratesData: ConglomeratesPlayerData,
  /** This player's shared Conglomerates team color (see ConglomeratesExpansion.teamDisplayColor), undefined if teamless or the expansion is off. */
  conglomeratesTeamColor?: Color,
  victoryPointsBreakdown: VictoryPointsBreakdown;
  victoryPointsByGeneration: ReadonlyArray<number>;
  globalParameterSteps: Partial<Record<GlobalParameter, number>>;
  // Only AI players in an analysis game (aiHandView.ts)
  aiHand?: AiHandModel;
}

/** A player's view of the game, including their secret information. */
export interface PlayerViewModel extends ViewModel {
  /** The identity of this player's pending input within the current server run. */
  waitingForId?: string;
  autopass: boolean;
  cardsInHand: ReadonlyArray<CardModel>;
  dealtCorporationCards: ReadonlyArray<CardModel>;
  dealtPreludeCards: ReadonlyArray<CardModel>;
  dealtProjectCards: ReadonlyArray<CardModel>;
  dealtCeoCards: ReadonlyArray<CardModel>;
  draftedCards: ReadonlyArray<CardModel>;
  id: PlayerId;
  ceoCardsInHand: ReadonlyArray<CardModel>;
  pickedCorporationCard: ReadonlyArray<CardModel>; // Why Array?
  preludeCardsInHand: ReadonlyArray<CardModel>;
  /** The id of `waitingFor`, sent back with the response to it. */
  requestId: string | undefined;
  thisPlayer: PublicPlayerModel;
  waitingFor: PlayerInputModel | undefined;
}
