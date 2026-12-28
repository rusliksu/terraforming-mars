import {AutomationCompatibility} from './AutomationCompatibility';
import {CardName} from '../cards/CardName';
import {AiLevel} from '../ai/AiLevel';

import {Color} from '../Color';
import {PlayerId, GameId, SpectatorId} from '../Types';
import {Phase} from '../Phase';
import {GameOptionsModel} from './GameOptionsModel';
import {GameMode} from '@/common/game/GameMode';

export type SimpleGameModel = {
  fanmadeCatalogRevision?: string;
  automationCompatibility?: AutomationCompatibility;
  astraMechanicaReplayTargetExclusions?: ReadonlyArray<CardName>;
    activePlayer: Color;
    botPlayers?: Array<PlayerId>;
    id: GameId;
    name: string;
    phase: Phase;
    players: Array<SimplePlayerModel>;
    spectatorId: SpectatorId;
    gameOptions: GameOptionsModel;
    mode: GameMode;
    lastSoloGeneration: number;
    expectedPurgeTimeMs: number;
    createdTimeMs: number;
}

type SimplePlayerModel = {
    color: Color;
    id: PlayerId;
    isBotControlled: boolean;
    aiLevel?: AiLevel;
    isSurrendered: boolean;
    name: string;
}
