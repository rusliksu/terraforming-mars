import {AutomationCompatibility} from './AutomationCompatibility';
import {GameOptionsModel} from './GameOptionsModel';
import {ColonyModel} from './ColonyModel';
import {Color} from '../Color';
import {TurmoilModel} from './TurmoilModel';
import {ClaimedMilestoneModel} from './ClaimedMilestoneModel';
import {FundedAwardModel} from './FundedAwardModel';
import {Phase} from '../Phase';
import {AresData} from '../ares/AresData';
import {SpaceModel} from './SpaceModel';
import {MoonModel} from './MoonModel';
import {PathfindersModel} from './PathfindersModel';
import {GameId, SpectatorId} from '../Types';
import {ColonyName} from '../colonies/ColonyName';
import {GlobalParameter} from '../GlobalParameter';
import {GameMode} from '@/common/game/GameMode';
import {Tag} from '../cards/Tag';
import {ConglomeratesModel} from './ConglomeratesModel';
import {VenusPhase2Model} from './VenusPhase2Model';
import {HighOrbitMarketRow} from '../highOrbit/HighOrbitMarket';
import {CardName} from '../cards/CardName';

export type DeckSizeModel = {
  drawPile: number;
  discardPile: number;
};

// Sizes of the decks other than the project deck. A deck is undefined when its expansion is not in the game.
export type OtherDeckSizesModel = {
  corporations: DeckSizeModel;
  preludes: DeckSizeModel | undefined;
  ceos: DeckSizeModel | undefined;
  globalEvents: DeckSizeModel | undefined;
};

// Common data about a game not assocaited with a player (eg the temperature.)
export type GameModel = {
  fanmadeCatalogRevision?: string;
  automationCompatibility?: AutomationCompatibility;
  astraMechanicaReplayTargetExclusions?: ReadonlyArray<CardName>;
  aresData: AresData | undefined;
  awards: ReadonlyArray<FundedAwardModel>;
  colonies: ReadonlyArray<ColonyModel>;
  conglomerates: ConglomeratesModel | undefined;
  discardedColonies: ReadonlyArray<ColonyName>;
  deckSize: number;
  discardPileSize: number;
  otherDeckSizes: OtherDeckSizesModel;
  expectedPurgeTimeMs: number;
  gameAge: number;
  gameId: GameId;
  inputSeq: number;
  gameOptions: GameOptionsModel;
  generation: number;
  globalsPerGeneration: ReadonlyArray<Partial<Record<GlobalParameter, number>>>,
  highOrbitMarket: ReadonlyArray<HighOrbitMarketRow> | undefined;
  isSoloModeWin: boolean;
  lastSoloGeneration: number,
  milestones: ReadonlyArray<ClaimedMilestoneModel>;
  mode: GameMode;
  moon: MoonModel | undefined;
  name: string;
  oceans: number;
  oxygenLevel: number;
  passedPlayers: ReadonlyArray<Color>;
  pathfinders: PathfindersModel | undefined;
  phase: Phase;
  resourceRemovalBlockedThisGeneration?: boolean;
  spaces: ReadonlyArray<SpaceModel>;
  spectatorId: SpectatorId;
  step: number;
  tags: ReadonlyArray<Tag>;
  temperature: number;
  isTerraformed: boolean;
  turmoil: TurmoilModel | undefined;
  undoCount: number;
  venusScaleLevel: number;
  venusPhase2: VenusPhase2Model | undefined;
}
