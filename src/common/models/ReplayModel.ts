import {LogMessage} from '@/common/logs/LogMessage';
import {GameId, SpectatorId} from '@/common/Types';
import {SpectatorModel} from '@/common/models/SpectatorModel';

export type ReplayIndex = {
  name: string;
  gameId: GameId;
  spectatorId: SpectatorId;
  saveIds: ReadonlyArray<number>;
};

export type ReplayLogMessage = Pick<LogMessage, 'type' | 'message' | 'data' | 'timestamp' | 'canceled' |
  'actionId' | 'actionStart' | 'actionEnd' | 'effect' | 'replayGlobalEffects'>;

export type ReplayFrame = {
  saveId: number;
  view: SpectatorModel;
  logs: ReadonlyArray<ReplayLogMessage>;
};
