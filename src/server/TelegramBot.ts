import https from 'https';
import * as fs from 'fs';
import * as path from 'path';
import {setTimeout as delay} from 'node:timers/promises';
import {isDeepStrictEqual} from 'node:util';
import {BotTakeoverManager} from './bot/BotTakeoverManager';
import {isGameId, isPlayerId, PlayerId} from '../common/Types';
import type {IDatabase} from '@/server/database/IDatabase';
import {Phase} from '../common/Phase';
import {ColonyName} from '@/common/colonies/ColonyName';
import type {PlayerInput} from './PlayerInput';

const SERVER_URL = process.env.TM_SERVER_URL ?? 'https://tm.knightbyte.win';
const RECENT_TURN_REMINDER_SUPPRESS_MS = 60 * 1000;
const COLOR_LABELS: Record<string, string> = {
  red: 'красный',
  green: 'зеленый',
  yellow: 'желтый',
  blue: 'синий',
  black: 'черный',
  purple: 'фиолетовый',
  orange: 'оранжевый',
  pink: 'розовый',
  gold: 'золотой',
  emerald: 'изумрудный',
  ginger: 'рыжий',
  hydro: 'кораллово-розовый',
  pearl: 'перламутровый',
  antistress: 'темно-синий',
  gambit: 'голубой',
  turquoise: 'коралловый',
  vanger: 'чисто-зеленый',
  serge: 'бордовый',
  credicor: 'красный с серебром',
  saturnstorm: 'красно-розовый',
  neutral: 'нейтральный',
  bronze: 'бронзовый',
};

interface TelegramResponse {
  ok: boolean;
  result?: { message_id: number } | boolean;
  description?: string;
  error_code?: number;
  parameters?: {retry_after?: number};
}

interface TurnNoticeOptions {
  reminder?: boolean;
}

type TurnNoticeStoreRecord = {
  gameId: string;
  playerId: PlayerId;
  chatId: string;
  messageId: number;
  turnNoticeKey?: string;
  updatedAt: string;
};

type TurnNoticeStore = Record<string, TurnNoticeStoreRecord>;

// Only the latest send for a seat may publish its message ID, even across a game reload.
const pendingTurnNotices = new Map<string, symbol>();

function telegramDisabled(): boolean {
  return process.env.TM_DISABLE_TELEGRAM === '1';
}

function getBotTokenFromFile(): string | undefined {
  const tokenFile = process.env.TM_BOT_TOKEN_FILE?.trim();
  if (!tokenFile) {
    return undefined;
  }
  try {
    const token = fs.readFileSync(tokenFile, 'utf8').trim();
    return token || undefined;
  } catch (err) {
    return undefined;
  }
}

function getBotToken(): string | undefined {
  // Read the file on every call so token rotation does not require a restart.
  const fileToken = getBotTokenFromFile();
  if (fileToken !== undefined) {
    return fileToken;
  }
  const token = process.env.TM_BOT_TOKEN?.trim();
  return token ? token : undefined;
}

function callTelegramApi(method: string, body: object): Promise<TelegramResponse> {
  return new Promise((resolve) => {
    const botToken = getBotToken();
    if (!botToken) {
      resolve({ok: false});
      return;
    }
    const data = JSON.stringify(body);
    const options = {
      // Turn notifications can be minutes apart, beyond an idle connection's lifetime.
      agent: false as const,
      timeout: 10_000,
      hostname: 'api.telegram.org',
      path: `/bot${botToken}/${method}`,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(data),
      },
    };

    const req = https.request(options, (res) => {
      res.on('error', () => resolve({ok: false}));
      let responseData = '';
      res.on('data', (chunk: string) => (responseData += chunk));
      res.on('end', () => {
        try {
          resolve(JSON.parse(responseData));
        } catch {
          resolve({ok: false});
        }
      });
    });

    req.on('timeout', () => req.destroy(new Error('Telegram request timed out')));
    req.on('error', (err) => {
      console.warn('Telegram API error:', err.message);
      resolve({ok: false});
    });

    req.write(data);
    req.end();
  });
}

type TurnPrompt = Partial<Pick<PlayerInput, 'annotation' | 'type' | 'title' | 'buttonLabel'>> & {
  config?: {min: number; max: number};
  amount?: number;
};

export interface TelegramNotifiable {
  getWaitingFor?(): TurnPrompt | undefined;
  name: string;
  id: PlayerId;
  telegramID: string;
  lastNoticeMessageId: number;
  lastTurnNoticeKey?: string;
  game?: {
    id: string;
    name?: string;
    generation: number;
    phase?: string;
    players: ReadonlyArray<{name: string; color: string}>;
    gameOptions?: {boardName?: string};
  };
}

type TelegramGameContext = NonNullable<TelegramNotifiable['game']>;

function describeColor(color: string): string {
  return COLOR_LABELS[color] ?? color;
}

function buildParticipantsSummary(player: {game?: TelegramGameContext}): string | undefined {
  const participants = player.game?.players ?? [];
  if (participants.length === 0) {
    return undefined;
  }
  return participants.map((participant) => `${participant.name} (${describeColor(participant.color)})`).join(', ');
}

function gameLabel(game: TelegramGameContext): string {
  return game.name?.trim() || game.id.slice(0, 8);
}

function buildGameSummary(player: {game?: TelegramGameContext}): string | undefined {
  const game = player.game;
  if (game === undefined) {
    return undefined;
  }

  const parts = [`Игра ${gameLabel(game)}`, `Gen ${game.generation}`];
  if (game.phase) {
    parts.push(game.phase);
  }
  parts.push((game.gameOptions?.boardName ?? 'mars').toLowerCase());
  parts.push(`${game.players.length}P`);
  return parts.join(' · ');
}

function gameIdForLog(player: TelegramNotifiable): string {
  return player.game?.id ?? 'unknown';
}

function turnNoticeStoreKey(player: TelegramNotifiable): string {
  return `${gameIdForLog(player)}:${player.id}`;
}

function turnNoticeStorePath(): string {
  return process.env.TM_TURN_NOTICE_STORE?.trim() || path.resolve(process.cwd(), 'db', 'telegram-turn-notices.json');
}

function readTurnNoticeStore(): TurnNoticeStore {
  const storePath = turnNoticeStorePath();
  try {
    if (!fs.existsSync(storePath)) {
      return {};
    }
    const parsed = JSON.parse(fs.readFileSync(storePath, 'utf8'));
    if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as TurnNoticeStore;
    }
  } catch (err) {
    console.warn('Telegram turn notice store read failed:', err instanceof Error ? err.message : String(err));
  }
  return {};
}

function writeTurnNoticeStore(store: TurnNoticeStore): void {
  const storePath = turnNoticeStorePath();
  try {
    fs.mkdirSync(path.dirname(storePath), {recursive: true});
    const tmpPath = `${storePath}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2));
    fs.renameSync(tmpPath, storePath);
  } catch (err) {
    console.warn('Telegram turn notice store write failed:', err instanceof Error ? err.message : String(err));
  }
}

/** Prunes only local records before the server starts accepting turns. */
export async function pruneStaleTurnNotices(database: Pick<IDatabase, 'getGameIds' | 'getGame'>): Promise<void> {
  if (telegramDisabled()) {
    return;
  }
  const notices = Object.entries(readTurnNoticeStore()).filter(([key, notice]) =>
    isGameId(notice?.gameId) && isPlayerId(notice.playerId) && key === `${notice.gameId}:${notice.playerId}`);
  if (notices.length === 0) {
    return;
  }

  let existing: ReadonlySet<string>;
  try {
    existing = new Set(await database.getGameIds());
  } catch {
    console.warn('Skipping Telegram notice cleanup: unable to list games');
    return;
  }

  const gameIds = new Set(notices.map(([, notice]) => notice.gameId));
  const stale = new Set<string>();
  for (const id of gameIds) {
    if (!existing.has(id)) {
      stale.add(id);
      continue;
    }
    try {
      const game = await database.getGame(id);
      if (game.id === id && game.phase === Phase.END) {
        stale.add(id);
      }
    } catch {
      console.warn('Skipping Telegram notice cleanup for an unreadable game');
    }
  }
  if (stale.size === 0) {
    return;
  }
  // A notice may have been replaced while the database was being read.
  const store = readTurnNoticeStore();
  let removed = 0;
  for (const [key, notice] of notices) {
    if (stale.has(notice.gameId) && isDeepStrictEqual(store[key], notice)) {
      delete store[key];
      removed++;
    }
  }
  if (removed > 0) {
    writeTurnNoticeStore(store);
  }
}

function getStoredTurnNotice(player: TelegramNotifiable): TurnNoticeStoreRecord | undefined {
  return readTurnNoticeStore()[turnNoticeStoreKey(player)];
}

export function getStoredTurnNoticeUpdatedAt(player: TelegramNotifiable, turnNoticeKey: string): number | undefined {
  const storedNotice = getStoredTurnNotice(player);
  if (storedNotice?.turnNoticeKey !== turnNoticeKey) {
    return undefined;
  }
  const updatedAt = Date.parse(storedNotice.updatedAt);
  return Number.isFinite(updatedAt) ? updatedAt : undefined;
}

function isRecentlyUpdatedTurnNotice(record: TurnNoticeStoreRecord): boolean {
  const updatedAt = Date.parse(record.updatedAt);
  return Number.isFinite(updatedAt) && Date.now() - updatedAt < RECENT_TURN_REMINDER_SUPPRESS_MS;
}
function rememberTurnNotice(player: TelegramNotifiable, messageId: number, turnNoticeKey: string | undefined): void {
  const store = readTurnNoticeStore();
  store[turnNoticeStoreKey(player)] = {
    gameId: gameIdForLog(player),
    playerId: player.id,
    chatId: player.telegramID,
    messageId,
    turnNoticeKey,
    updatedAt: new Date().toISOString(),
  };
  writeTurnNoticeStore(store);
}

function forgetTurnNotice(player: TelegramNotifiable, messageId?: number): void {
  const store = readTurnNoticeStore();
  const key = turnNoticeStoreKey(player);
  const stored = store[key];
  if (stored === undefined) {
    return;
  }
  if (messageId !== undefined && stored.messageId !== messageId) {
    return;
  }
  delete store[key];
  writeTurnNoticeStore(store);
}

function logTurnNoticeSent(
  player: TelegramNotifiable,
  messageId: number,
  turnNoticeKey: string | undefined,
  options: TurnNoticeOptions,
): void {
  console.log(
    `Telegram turn notice sent game=${gameIdForLog(player)} player=${player.id} message=${messageId} ` +
    `reminder=${options.reminder === true} key=${turnNoticeKey ?? ''}`,
  );
}

function warnTurnNoticeFailed(
  player: TelegramNotifiable,
  response: TelegramResponse,
  turnNoticeKey: string | undefined,
  options: TurnNoticeOptions,
): void {
  console.warn(
    `Telegram turn notice failed game=${gameIdForLog(player)} player=${player.id} ` +
    `code=${response.error_code ?? 'unknown'} description=${response.description ?? 'unknown'} ` +
    `reminder=${options.reminder === true} key=${turnNoticeKey ?? ''}`,
  );
}

function warnTurnNoticeSkippedMissingToken(player: TelegramNotifiable): void {
  console.warn(
    `Telegram turn notice skipped game=${gameIdForLog(player)} player=${player.id} ` +
    'reason=missing TM_BOT_TOKEN',
  );
}

function logGameStartNoticeSent(player: TelegramNotifiable, messageId: number | undefined): void {
  console.log(
    `Telegram start notice sent game=${gameIdForLog(player)} player=${player.id} ` +
    `message=${messageId ?? 'unknown'}`,
  );
}

function warnGameStartNoticeFailed(player: TelegramNotifiable, response: TelegramResponse): void {
  console.warn(
    `Telegram start notice failed game=${gameIdForLog(player)} player=${player.id} ` +
    `code=${response.error_code ?? 'unknown'} description=${response.description ?? 'unknown'}`,
  );
}

function warnGameStartNoticeSkippedMissingToken(player: TelegramNotifiable): void {
  console.warn(
    `Telegram start notice skipped game=${gameIdForLog(player)} player=${player.id} ` +
    'reason=missing TM_BOT_TOKEN',
  );
}

export function buildTurnNoticeText(player: TelegramNotifiable, options: TurnNoticeOptions = {}): string {
  const lines = [buildTurnNoticeHeader(player, options)];
  const gameSummary = buildGameSummary(player);
  if (gameSummary !== undefined) {
    lines.push(gameSummary);
  }
  const participantsSummary = buildParticipantsSummary(player);
  if (participantsSummary !== undefined) {
    lines.push(`Игроки: ${participantsSummary}`);
  }
  lines.push(`${SERVER_URL}/player?id=${player.id}`);
  return lines.join('\n');
}

function describeTurnPrompt(prompt: TurnPrompt): string | undefined {
  // Match known prompts without sending card names or arbitrary prompt text to Telegram.
  switch (prompt.title) {
  case 'Take your first action': return 'Выбери первое действие.';
  case 'Take your next action': return 'Выбери следующее действие.';
  case 'Select prelude card to play': return 'Выбери прелюдию для розыгрыша.';
  case 'Place any final greenery from plants': return 'Реши, размещать ли последний лес.';
  case 'You cannot afford any cards': return 'Подтверди пропуск покупки карт.';
  }
  switch (prompt.type) {
  case 'initialCards': return 'Выбери стартовые карты и корпорацию.';
  case 'payment': return prompt.amount === undefined ? 'Выбери способ оплаты.' : `Выбери, как заплатить ${prompt.amount} М€.`;
  case 'space': return 'Выбери клетку на поле.';
  case 'player': return 'Выбери игрока.';
  case 'colony': return 'Выбери колонию.';
  case 'resource': return 'Выбери ресурс.';
  case 'resources': return 'Выбери ресурсы.';
  case 'amount': return 'Укажи количество.';
  case 'party': return 'Выбери партию.';
  case 'projectCard': return 'Выбери проект для розыгрыша.';
  case 'card':
    if (prompt.buttonLabel === 'Buy') {
      return 'Выбери карты для покупки или пропусти покупку.';
    }
    if (prompt.buttonLabel === 'Discard') {
      return 'Выбери карты для сброса.';
    }
    return prompt.config?.max === 1 ? 'Выбери карту.' : 'Выбери карты.';
  case 'or': return 'Выбери один из вариантов.';
  default: return undefined;
  }
}

function buildTurnNoticeHeader(player: TelegramNotifiable, options: TurnNoticeOptions): string {
  const prompt = player.getWaitingFor?.();
  const bonus = prompt?.annotation;
  if (bonus === ColonyName.PLUTO) {
    return options.reminder ? 'Напоминание. Выбери карту для сброса на Плутоне.' : 'Плутон. Выбери карту для сброса.';
  }
  if (bonus === ColonyName.LEAVITT) {
    return options.reminder ? 'Напоминание. Проверь карту с Ливитт.' : 'Ливитт. Проверь предложенную карту.';
  }
  const initialDraft = player.game?.phase === Phase.INITIALDRAFTING;
  if (initialDraft || player.game?.phase === Phase.DRAFTING) {
    const cards = prompt?.config?.min === 2 ? 'две карты' : 'карту';
    const draft = initialDraft ? 'начальном драфте' : 'драфте';
    return options.reminder === true ?
      `Напоминание: нужно выбрать ${cards} в ${draft}!` :
      `Нужно выбрать ${cards} в ${draft}!`;
  }
  const header = options.reminder ? 'Напоминание: твой ход!' : 'Твой ход!';
  const action = prompt && describeTurnPrompt(prompt);
  return action ? `${header} ${action}` : header;
}

function retryDelayMs(response: TelegramResponse): number | undefined {
  const code = response.error_code;
  if (!response.ok && (code === undefined || code === 429 || code >= 500)) {
    return (response.parameters?.retry_after ?? 1) * 1000;
  }
  return undefined;
}

async function deleteTelegramMessage(chatId: string, messageId: number): Promise<void> {
  const body = {chat_id: chatId, message_id: messageId};
  let response = await callTelegramApi('deleteMessage', body);
  const retryMs = retryDelayMs(response);
  if (retryMs !== undefined) {
    await delay(retryMs);
    response = await callTelegramApi('deleteMessage', body);
  }
  if (!response.ok && response.description !== 'Bad Request: message to delete not found') {
    console.warn(`Telegram turn notice deletion failed message=${messageId} code=${response.error_code ?? 'unknown'}`);
  }
}

export async function sendTurnNotice(
  player: TelegramNotifiable,
  turnNoticeKey?: string,
  options: TurnNoticeOptions = {},
): Promise<boolean> {
  if (!player.telegramID) {
    return false;
  }
  if (telegramDisabled()) {
    return false;
  }
  if (!getBotToken()) {
    warnTurnNoticeSkippedMissingToken(player);
    return false;
  }
  if (BotTakeoverManager.INSTANCE.isActive(player.id)) {
    return false;
  }
  const storedNotice = getStoredTurnNotice(player);
  if (options.reminder === true && turnNoticeKey !== undefined && storedNotice !== undefined) {
    if (storedNotice.turnNoticeKey !== undefined && storedNotice.turnNoticeKey !== turnNoticeKey) {
      return false;
    }
    if (storedNotice.turnNoticeKey === turnNoticeKey && isRecentlyUpdatedTurnNotice(storedNotice)) {
      player.lastNoticeMessageId = storedNotice.messageId;
      player.lastTurnNoticeKey = turnNoticeKey;
      return false;
    }
  }
  if (options.reminder !== true && turnNoticeKey !== undefined && storedNotice?.turnNoticeKey === turnNoticeKey) {
    player.lastNoticeMessageId = storedNotice.messageId;
    player.lastTurnNoticeKey = turnNoticeKey;
    return false;
  }
  const key = turnNoticeStoreKey(player);
  const pending = Symbol();
  pendingTurnNotices.set(key, pending);
  const chatId = player.telegramID;
  try {
    const body = {chat_id: chatId, text: buildTurnNoticeText(player, options)};
    let resp = await callTelegramApi('sendMessage', body);
    const retryMs = retryDelayMs(resp);
    if (retryMs !== undefined) {
      await delay(retryMs);
      if (pendingTurnNotices.get(key) !== pending || player.telegramID !== chatId ||
          telegramDisabled() || BotTakeoverManager.INSTANCE.isActive(player.id)) {
        return false;
      }
      resp = await callTelegramApi('sendMessage', body);
    }
    const messageId = typeof resp.result === 'object' ? resp.result.message_id : undefined;
    if (resp.ok && messageId !== undefined) {
      if (pendingTurnNotices.get(key) !== pending) {
        await deleteTelegramMessage(chatId, messageId);
        return false;
      }
      player.lastNoticeMessageId = messageId;
      if (turnNoticeKey !== undefined) {
        player.lastTurnNoticeKey = turnNoticeKey;
      }
      rememberTurnNotice(player, messageId, turnNoticeKey);
      if (storedNotice !== undefined && storedNotice.turnNoticeKey !== turnNoticeKey && storedNotice.messageId !== messageId) {
        await deleteTelegramMessage(storedNotice.chatId, storedNotice.messageId);
      }
      logTurnNoticeSent(player, messageId, turnNoticeKey, options);
      return true;
    }
    warnTurnNoticeFailed(player, resp, turnNoticeKey, options);
  } catch (err) {
    console.warn('sendTurnNotice error:', err);
  } finally {
    if (pendingTurnNotices.get(key) === pending) {
      pendingTurnNotices.delete(key);
    }
  }
  return false;
}

export async function deleteTurnNoticeMessage(player: TelegramNotifiable, messageId: number): Promise<void> {
  if (!player.telegramID || messageId < 0) {
    return;
  }
  if (telegramDisabled()) {
    return;
  }
  if (!getBotToken()) {
    return;
  }
  forgetTurnNotice(player, messageId);
  try {
    await deleteTelegramMessage(player.telegramID, messageId);
  } catch (err) {
    console.warn('deleteTurnNotice error:', err);
  }
}

export async function deleteTurnNotice(player: TelegramNotifiable): Promise<void> {
  pendingTurnNotices.delete(turnNoticeStoreKey(player));
  const storedNotice = getStoredTurnNotice(player);
  // A reminder may have replaced the message since the last game save.
  const messageId = storedNotice?.chatId === player.telegramID ? storedNotice.messageId : player.lastNoticeMessageId;
  player.lastNoticeMessageId = -1;
  if (messageId < 0) {
    return;
  }
  await deleteTurnNoticeMessage(player, messageId);
}

export function buildGameEndNoticeText(player: TelegramNotifiable): string {
  const lines = [`${player.name}, игра закончилась! 🏁`];
  if (player.game !== undefined) {
    lines.push(`Игра ${gameLabel(player.game)}`);
  }
  lines.push(`${SERVER_URL}/player?id=${player.id}`);
  return lines.join('\n');
}

function logGameEndNoticeSent(player: TelegramNotifiable, messageId: number | undefined): void {
  console.log(
    `Telegram end notice sent game=${gameIdForLog(player)} player=${player.id} ` +
    `message=${messageId ?? 'unknown'}`,
  );
}

function warnGameEndNoticeFailed(player: TelegramNotifiable, response: TelegramResponse): void {
  console.warn(
    `Telegram end notice failed game=${gameIdForLog(player)} player=${player.id} ` +
    `code=${response.error_code ?? 'unknown'} description=${response.description ?? 'unknown'}`,
  );
}

function warnGameEndNoticeSkippedMissingToken(player: TelegramNotifiable): void {
  console.warn(
    `Telegram end notice skipped game=${gameIdForLog(player)} player=${player.id} ` +
    'reason=missing TM_BOT_TOKEN',
  );
}

/** Sent to the displaced player, separately from actionable turn reminders. */
export async function sendTurnUndoNotice(player: TelegramNotifiable, actor: string): Promise<boolean> {
  if (!player.telegramID || telegramDisabled() || !getBotToken() || !player.game) {
    return false;
  }
  try {
    const response = await callTelegramApi('sendMessage', {
      chat_id: player.telegramID,
      text: ['Игра ' + gameLabel(player.game), 'Последнее действие отменено. Ход возвращён игроку ' + actor + '.',
        'Дождись нового уведомления о ходе.', SERVER_URL + '/player?id=' + player.id].join('\n'),
    });
    if (response.ok) {
      return true;
    }
  } catch {
    // Delivery cannot change the outcome of an already committed undo.
  }
  console.warn('Telegram turn undo notice failed for game', gameIdForLog(player));
  return false;
}

export async function sendGameStartNotice(player: TelegramNotifiable): Promise<boolean> {
  if (!player.telegramID) {
    return false;
  }
  if (telegramDisabled()) {
    return false;
  }
  if (!getBotToken()) {
    warnGameStartNoticeSkippedMissingToken(player);
    return false;
  }
  const link = `${SERVER_URL}/player?id=${player.id}`;
  const gameLine = player.game ? `Игра ${gameLabel(player.game)}\n` : '';
  try {
    const resp = await callTelegramApi('sendMessage', {
      chat_id: player.telegramID,
      text: `${player.name}, new game start! 🚀\n${gameLine}Your link: ${link}`,
    });
    const messageId = typeof resp.result === 'object' ? resp.result.message_id : undefined;
    if (resp.ok) {
      logGameStartNoticeSent(player, messageId);
      return true;
    }
    warnGameStartNoticeFailed(player, resp);
  } catch (err) {
    console.warn('sendGameStartNotice error:', err);
  }
  return false;
}

export async function sendGameEndNotice(player: TelegramNotifiable): Promise<boolean> {
  if (!player.telegramID) {
    return false;
  }
  if (telegramDisabled()) {
    return false;
  }
  if (!getBotToken()) {
    warnGameEndNoticeSkippedMissingToken(player);
    return false;
  }
  try {
    const resp = await callTelegramApi('sendMessage', {
      chat_id: player.telegramID,
      text: buildGameEndNoticeText(player),
    });
    const messageId = typeof resp.result === 'object' ? resp.result.message_id : undefined;
    if (resp.ok) {
      logGameEndNoticeSent(player, messageId);
      return true;
    }
    warnGameEndNoticeFailed(player, resp);
  } catch (err) {
    console.warn('sendGameEndNotice error:', err);
  }
  return false;
}
