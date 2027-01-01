import {CardName} from '../common/cards/CardName';
import {Resource} from '../common/Resource';
import {IPlayer} from './IPlayer';
import {ICard} from './cards/ICard';
import {Space} from './boards/Space';
import {TileType, tileTypeToString} from '../common/TileType';
import {IColony} from './colonies/IColony';
import {Logger} from './logs/Logger';
import {CardResource} from '../common/CardResource';
import {From} from './logs/From';
import {SpaceType} from '@/common/boards/SpaceType';
import {Phase} from '@/common/Phase';

/** Tiles whose log line shows the board artwork instead of the tile's name. */
const TILE_ICONS: Partial<Record<TileType, string>> = {
  [TileType.CITY]: ':i:city:',
  [TileType.GREENERY]: ':i:greenery:',
};

export class LogHelper {
  static logAddResource(player: IPlayer, card: ICard, qty: number = 1, from?: From): void {
    if (from === undefined) {
      player.game.log('${0} added ${1}${2} to ${3}', (b) =>
        b.player(player).number(qty).cardResource(card.resourceType).card(card));
    } else {
      player.game.log('${0} added ${1}${2} to ${3} from ${4}', (b) =>
        b.player(player).number(qty).cardResource(card.resourceType).card(card).from(from));
    }
  }

  static logRemoveResource(player: IPlayer, card: ICard, qty: number = 1, effect: string): void {
    player.game.log('${0} removed ${1}${2} from ${3} to ${4}', (b) =>
      b.player(player).number(qty).cardResource(card.resourceType).card(card).string(effect));
  }

  static logResourceLoss(player: IPlayer, resource: Resource, amount: number): void {
    player.game.log('${0} lost ${1}${2}', (b) =>
      b.player(player).number(-amount).resource(resource),
    {effect: {kind: 'resource', resource, production: false, amount: -amount, player: player.color}});
  }

  static logTilePlacement(player: IPlayer, space: Space, tileType: TileType) {
    if (tileType === TileType.OCEAN) {
      if (this.shouldLogBoardTile(player, space)) {
        const message = player.game.phase === Phase.SOLAR ?
          '${0} (as World Government) placed :g:ocean: at ${1}' :
          '${0} placed :g:ocean: at ${1}';
        player.game.log(message, (b) => b.player(player).space(space));
      }
      return;
    }
    // A tile with artwork reads as the board icon instead of the word, like the parameter lines.
    const icon = TILE_ICONS[tileType];
    const description = icon ?? tileTypeToString[tileType] + ' tile';
    this.logBoardTileAction(player, space, description);
  }

  private static shouldLogBoardTile(player: IPlayer, space: Space): boolean {
    // Skip off-grid tiles
    if (space.spaceType === SpaceType.COLONY) {
      return false;
    }
    // Skip solo play random tiles
    if (player.name === 'neutral') {
      return false;
    }
    return true;
  }

  static logBoardTileAction(player: IPlayer, space: Space, description: string, action: string = 'placed') {
    if (!this.shouldLogBoardTile(player, space)) {
      return;
    }

    player.game.log('${0} ${1} ${2} at ${3}', (b) =>
      b.player(player).string(action).string(description).space(space));
  }

  static logColonyTrackIncrease(player: IPlayer, colony: IColony, steps: number = 1) {
    player.game.log('${0} increased ${1} colony track ${2} step(s)', (b) =>
      b.player(player).colony(colony).number(steps));
  }

  static logColonyTrackDecrease(player: IPlayer, colony: IColony) {
    player.game.log('${0} decreased ${1} colony track 1 step', (b) =>
      b.player(player).colony(colony));
  }

  static logDiscardedCards(logger: Logger, cards: ReadonlyArray<ICard> | ReadonlyArray<CardName>) {
    logger.log('${0} card(s) were discarded', (b) => {
      b.rawString(cards.length.toString());
      for (const card of cards) {
        if (typeof card === 'string') {
          b.cardName(card);
        } else {
          b.card(card);
        }
      }
    });
  }

  static logCardAction(player: IPlayer, action: string, cards: ReadonlyArray<ICard> | ReadonlyArray<CardName>, privateMessage: boolean = false) {
    let message = '${0} ' + action + ' ';
    if (cards.length === 0) {
      message += 'no cards';
    } else {
      message += '${1}';
    }
    const options = privateMessage ? {reservedFor: player} : {};

    player.game.log(message, (b) => {
      if (privateMessage === false) {
        b.player(player);
      } else {
        b.string('You');
      }
      if (cards.length > 0) {
        b.cards(cards);
      }
    }, options);
  }

  static logPrivateCardSelection(
    player: IPlayer,
    action: string,
    picked: ReadonlyArray<ICard> | ReadonlyArray<CardName>,
    skipped: ReadonlyArray<ICard> | ReadonlyArray<CardName>,
  ) {
    const pickedCount = picked.length;
    const skippedCount = skipped.length;

    if (pickedCount > 0 && skippedCount > 0) {
      player.game.log('You ' + action + ' ${0} skipping ${1}', (b) => {
        b.cards(picked);
        b.cards(skipped);
      }, {reservedFor: player});
      return;
    }
    if (pickedCount > 0) {
      this.logCardAction(player, action, picked, true);
      return;
    }
    if (skippedCount > 0) {
      player.game.log('You skipped ${0}', (b) => b.cards(skipped), {reservedFor: player});
    }
  }

  static logOfferedCards(player: IPlayer, cards: ReadonlyArray<ICard> | ReadonlyArray<CardName>) {
    this.logCardAction(player, 'were offered', cards, true);
  }

  static logDrawnCards(player: IPlayer, cards: ReadonlyArray<ICard> | ReadonlyArray<CardName>, privateMessage: boolean = false) {
    this.logCardAction(player, 'drew', cards, privateMessage);
  }

  static logRevealedCards(player: IPlayer, cards: ReadonlyArray<ICard>) {
    const message = cards.length === 0 ? '${0} revealed no cards' : '${0} revealed ${1}';
    player.game.log(message, (b) => {
      b.player(player);
      if (cards.length > 0) {
        b.cards(cards);
      }
    });
  }

  static logStealFromNeutralPlayer(player: IPlayer, resource: Resource, amount: number) {
    player.game.log('${0} stole ${1}${2} from the neutral player', (b) => b.player(player).number(amount).resource(resource));
  }

  public static logMoveResource(player: IPlayer, resource: CardResource, from: ICard, to: ICard) {
    player.game.log('${0} moved 1 ${1} from ${2} to ${3}.', (b) => b.player(player).cardResource(resource).card(from).card(to));
  }
}
