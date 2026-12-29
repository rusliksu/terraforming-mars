import {MAX_FLEET_SIZE, PRODUCTION_MINIMUMS} from '../../common/constants';
import {CardName} from '../../common/cards/CardName';
import {ColoniesHandler} from '../colonies/ColoniesHandler';
import {AndOptions} from '../inputs/AndOptions';
import {CanAffordOptions, IPlayer} from '../IPlayer';
import {ENERGY_TRADE_COST, MC_TRADE_COST, TITANIUM_TRADE_COST} from '../../common/constants';
import {IColony} from '../colonies/IColony';
import {SelectPaymentDeferred} from '../deferredActions/SelectPaymentDeferred';
import {TradeWithTitanFloatingLaunchPad} from '../cards/colonies/TitanFloatingLaunchPad';
import {OrOptions} from '../inputs/OrOptions';
import {SelectOption} from '../inputs/SelectOption';
import {SelectColony} from '../inputs/SelectColony';
import {IColonyTrader} from '../colonies/IColonyTrader';
import {TradeWithCollegiumCopernicus} from '../cards/pathfinders/CollegiumCopernicus';
import {message} from '../logs/MessageBuilder';
import {TradeWithDarksideSmugglersUnion} from '../cards/moon/DarksideSmugglersUnion';
import {Payment} from '../../common/inputs/Payment';
import {TradeWithHecateSpeditions} from '../cards/underworld/HecateSpeditions';
import {TradeWithSteel} from '../cards/delta/DeltaWorks';
import {ColonyName} from '../../../src/common/colonies/ColonyName';
import {Resource} from '../../common/Resource';
import {AlternativeTradePayment, ColonyTradeContextModel, TradeFleetModel} from '@/common/models/ColonyTradeContextModel';
import {ColonyBenefit} from '@/common/colonies/ColonyBenefit';

// Existing saves mark Huan's blockade with a used fleet count above the fleet limit.
const HUAN_BLOCKED_FLEETS = 50;

export class Colonies {
  private player: IPlayer;

  /** The number of trade fleets assigned to this player. */
  private fleetSize: number = 1;
  /** The number of consumed trade fleets. When this == `fleetSize` the player has no trade fleets. */
  public usedTradeFleets: number = 0;
  // When trading you may increase the Colony track this many steps.
  public tradeOffset: number = 0;

  // When trading you many use this many fewer resources of the trading type.
  public tradeDiscount: number = 0;

  public victoryPoints: number = 0; // Titania Colony VP
  public cardDiscount: number = 0; // Iapetus Colony

  constructor(player: IPlayer) {
    this.player = player;
  }

  /** Restrictions that apply even to trades that do not require a fleet. */
  public getTradeBlocker(): CardName.HUAN | CardName.TRADE_EMBARGO | undefined {
    if (this.usedTradeFleets >= HUAN_BLOCKED_FLEETS) {
      return CardName.HUAN;
    }
    return this.player.game.tradeEmbargo ? CardName.TRADE_EMBARGO : undefined;
  }

  /**
   * Returns `true` if this player can execute a trade.
   */
  public canTrade() {
    return this.getTradeBlocker() === undefined &&
      this.getFleetSize() > this.usedTradeFleets &&
      ColoniesHandler.tradeableColonies(this.player.game).length > 0;
  }

  public coloniesTradeAction(): AndOptions | undefined {
    const game = this.player.game;
    if (game.gameOptions.expansions.colonies && this.canTrade()) {
      return this.tradeWithColony(ColoniesHandler.tradeableColonies(game));
    }
    return undefined;
  }

  private getTradeHandlers(): Array<{handler: IColonyTrader; cardName?: CardName}> {
    const player = this.player;
    return [
      {handler: new TradeWithDarksideSmugglersUnion(player), cardName: CardName.DARKSIDE_SMUGGLERS_UNION},
      {handler: new TradeWithTitanFloatingLaunchPad(player), cardName: CardName.TITAN_FLOATING_LAUNCHPAD},
      {handler: new TradeWithCollegiumCopernicus(player), cardName: CardName.COLLEGIUM_COPERNICUS},
      {handler: new TradeWithHecateSpeditions(player), cardName: CardName.HECATE_SPEDITIONS},
      {handler: new TradeWithSteel(player), cardName: CardName.DELTA_WORKS},
      {handler: new TradeWithEnergy(player)},
      {handler: new TradeWithTitanium(player)},
      {handler: new TradeWithMegacredits(player)},
    ];
  }

  /** Exposes current stock trade routes without spending resources or fleets. */
  public getTradeContext(): ColonyTradeContextModel {
    const player = this.player;
    const game = player.game;
    const handlers = this.getTradeHandlers();
    const tradeAvailable = game.gameOptions.expansions.colonies && this.canTrade();
    let additionalPaymentMechanism = false;
    const alternativePayments: Array<AlternativeTradePayment> = [];
    const payments: Array<ColonyTradeContextModel['payments'][number]> = [];
    for (const {handler, cardName} of handlers) {
      if (handler instanceof TradeWithEnergy || handler instanceof TradeWithTitanium || handler instanceof TradeWithMegacredits) {
        const resource = handler instanceof TradeWithEnergy ? Resource.ENERGY :
          handler instanceof TradeWithTitanium ? Resource.TITANIUM : Resource.MEGACREDITS;
        const available = handler.canUse();
        const stockAvailable = player.stock[resource] >= handler.tradeCost;
        payments.push({resource, amount: handler.tradeCost, available: available && stockAvailable});
        if (available && !stockAvailable) {
          additionalPaymentMechanism = true;
        }
      } else if (handler.canUse()) {
        if (tradeAvailable && cardName !== undefined) {
          alternativePayments.push({source: cardName, title: handler.optionText()});
        }
        additionalPaymentMechanism = true;
      } else if (cardName !== undefined && player.playedCards.has(cardName)) {
        additionalPaymentMechanism = true;
      }
    }
    if (player.canUseHeatAsMegaCredits) {
      additionalPaymentMechanism = true;
    }

    const stockColonies: Array<ColonyTradeContextModel['stockColonies'][number]> = [];
    for (const colony of game.colonies) {
      const trade = colony.metadata.trade;
      const bonus = colony.metadata.colony;
      if (colony.isActive && trade.type === ColonyBenefit.GAIN_RESOURCES &&
          typeof trade.resource === 'string' && bonus.type === ColonyBenefit.GAIN_RESOURCES &&
          bonus.resource !== undefined && colony.metadata.shouldIncreaseTrack === 'yes') {
        stockColonies.push({
          name: colony.name,
          tradeResource: trade.resource,
          tradeAmounts: trade.quantity.slice(),
          ownBonus: {
            resource: bonus.resource,
            amount: bonus.quantity * colony.colonies.filter((owner) => owner === player.id).length,
          },
        });
      }
    }
    const passedPlayers = game.getPassedPlayers();
    return {
      version: 1,
      remainingActionsThisTurn: Math.max(0, player.availableActionsThisRound - player.actionsTakenThisRound),
      allOpponentsPassed: game.gameMode === 'solo' || passedPlayers.length === game.players.length - 1 && !passedPlayers.includes(player.color),
      tradeAvailable,
      tradeOffset: this.tradeOffset,
      tradeBonusMC: this.getFixedTradeBonusMC(),
      payments,
      alternativePayments: alternativePayments.length ? alternativePayments : undefined,
      stockColonies,
      ordinaryProduction: !player.tableau.has(CardName.SUPERCAPACITORS) &&
        !player.tableau.some((card) => card.onProductionPhase !== undefined),
      additionalPaymentMechanism,
      nextGenerationTradeAccess: this.nextGenerationTradeAccess(),
      gameCanContinue: !game.gameIsOver(),
    };
  }

  private nextGenerationTradeAccess(): ColonyTradeContextModel['nextGenerationTradeAccess'] {
    const game = this.player.game;
    const raider = game.syndicatePirateRaider;
    if (raider === undefined) {
      return 'normal';
    }
    if (!game.getPlayerById(raider).playedCards.has(CardName.HUAN)) {
      return 'unknown';
    }
    return raider === this.player.id ? 'normal' : 'blocked';
  }

  public getTradeFleetModel(): TradeFleetModel | undefined {
    const blockedBy = this.getTradeBlocker();
    const huanNextGeneration = this.nextGenerationTradeAccess() === 'blocked';
    const effects: Array<TradeFleetModel['effects'][number]> = [];
    if (this.tradeDiscount || this.tradeOffset) {
      for (const card of this.player.playedCards) {
        const colonies = card.behavior?.colonies;
        if (colonies?.tradeDiscount && !card.isDisabled) {
          effects.push({source: card.name, kind: 'discount', amount: colonies.tradeDiscount});
        }
        if (colonies?.tradeOffset && !card.isDisabled) {
          effects.push({source: card.name, kind: 'track', amount: colonies.tradeOffset});
        }
      }
    }
    if (this.player.playedCards.has(CardName.ADHAI_HIGH_ORBIT_CONSTRUCTIONS)) {
      const saved = MC_TRADE_COST - this.tradeDiscount - new TradeWithMegacredits(this.player).tradeCost;
      if (saved > 0) {
        effects.push({source: CardName.ADHAI_HIGH_ORBIT_CONSTRUCTIONS, kind: 'cashDiscount', amount: saved});
      }
    }
    const bonus = this.getFixedTradeBonusMC();
    if (bonus > 0) {
      effects.push({source: CardName.VENUS_TRADE_HUB, kind: 'income', amount: bonus});
    }
    // Comsat pays separately through onTradeByAnyPlayer.
    if (this.player.playedCards.has(CardName.COMSAT)) {
      effects.push({source: CardName.COMSAT, kind: 'income', amount: 1});
    }
    if (!blockedBy && !huanNextGeneration && effects.length === 0) {
      return undefined;
    }
    return {blockedBy, huanNextGeneration, effects};
  }

  /** Calculates the player's fixed cash reward after an ordinary trade. */
  public getFixedTradeBonusMC(): number {
    return this.player.tableau.has(CardName.VENUS_TRADE_HUB) ? 3 : 0;
  }

  private tradeWithColony(openColonies: Array<IColony>): AndOptions | undefined {
    const handlers = this.getTradeHandlers();

    let selected: IColonyTrader | undefined = undefined;

    const howToPayForTrade = new OrOptions()
      .setTitle('Pay trade fee')
      .setButtonLabel('Pay');
    handlers.forEach(({handler}) => {
      if (handler.canUse()) {
        howToPayForTrade.options.push(new SelectOption(
          handler.optionText()).andThen(() => {
          selected = handler;
          return undefined;
        }));
      }
    });

    if (howToPayForTrade.options.length === 0) {
      return undefined;
    }

    const selectColony = new SelectColony('Select colony tile for trade', 'trade', openColonies)
      .andThen((colony) => {
        if (selected === undefined) {
          throw new Error(`Unexpected condition: no trade funding source selected when trading with ${colony.name}.`);
        }
        selected.trade(colony);
        return undefined;
      });

    return new AndOptions(howToPayForTrade, selectColony)
      .setTitle('Trade with a colony tile')
      .setButtonLabel('Trade');
  }

  public getPlayableColonies(
    allowDuplicate: boolean = false,
    canAffordOptions: number | CanAffordOptions = 0,
    megacreditProductionCost: number = 0,
  ) {
    const options: CanAffordOptions = typeof canAffordOptions === 'number' ? {cost: canAffordOptions} : canAffordOptions;
    const personalProductionBonus = megacreditProductionCost === 0 ? 0 : this.player.tableau.asArray()
      .reduce((total, card) => total + (card.getColonyPlacementMegaCreditProduction?.(this.player, this.player) ?? 0), 0);

    return this.player.game.colonies
      .filter((colony) => {
        if (colony.isActive === false) {
          return false;
        }
        if (colony.isFull()) {
          return false;
        }
        if (!allowDuplicate && colony.colonies.includes(this.player.id)) {
          return false;
        }
        if (megacreditProductionCost > 0) {
          const build = colony.metadata.build;
          const buildProduction = build.type === ColonyBenefit.GAIN_PRODUCTION && build.resource === Resource.MEGACREDITS ?
            build.quantity[colony.colonies.length] : 0;
          if (this.player.production.megacredits + personalProductionBonus + buildProduction - megacreditProductionCost < PRODUCTION_MINIMUMS.megacredits) {
            return false;
          }
        }
        if (colony.name === ColonyName.VENUS && !this.player.canAfford({...options, tr: {venus: 1}})) {
          return false;
        }
        if (colony.name === ColonyName.EUROPA && !this.player.canAfford({...options, tr: {oceans: 1}})) {
          return false;
        }
        if (colony.name === ColonyName.LEAVITT) {
          const pharmacyUnion = this.player.tableau.get(CardName.PHARMACY_UNION);
          if ((pharmacyUnion?.resourceCount ?? 0) > 0 && !this.player.canAfford({...options, tr: {tr: 1}})) {
            return false;
          }
        }
        return true;
      });
  }

  public getVictoryPoints(): number {
    return this.player.colonies.victoryPoints;
  }

  public getFleetSize(): number {
    return this.fleetSize;
  }

  public increaseFleetSize(): void {
    if (this.fleetSize < MAX_FLEET_SIZE) {
      this.fleetSize++;
    }
  }

  public decreaseFleetSize(): void {
    // This fleet size management is a little tricky, because with The Moon, it's possible to
    // have more fleets than MAX_FLEET_SIZE which are then discarded.
    if (this.fleetSize > 0) {
      this.fleetSize--;
    }
  }

  public setFleetSize(fleetSize: number) {
    this.fleetSize = fleetSize;
  }

  public returnTradeFleets(): void {
    const syndicatePirateRaider = this.player.game.syndicatePirateRaider;
    // Syndicate Pirate Raids hook. If it is in effect, then only the syndicate pirate raider will
    // retrieve their fleets.
    // See Colony.ts for the other half of this effect, and Game.ts which disables it.
    if (syndicatePirateRaider === undefined) {
      this.usedTradeFleets = 0;
    } else if (syndicatePirateRaider === this.player.id) {
      // CEO effect: Disable all other players from trading next gen,
      // but free up all colonies (don't leave their trade fleets stuck there)
      if (this.player.tableau.has(CardName.HUAN)) {
        for (const player of this.player.opponents) {
          player.colonies.usedTradeFleets = HUAN_BLOCKED_FLEETS;
        }
      }
      this.usedTradeFleets = 0;
    }
  }
}

export class TradeWithEnergy implements IColonyTrader {
  public readonly tradeCost: number;

  constructor(private player: IPlayer) {
    this.tradeCost = ENERGY_TRADE_COST - player.colonies.tradeDiscount;
  }

  public canUse() {
    return this.player.availableEnergy() >= this.tradeCost;
  }
  public optionText() {
    return message('Pay ${0} energy', (b) => b.number(this.tradeCost));
  }

  public trade(colony: IColony) {
    this.player.defer(this.player.spendEnergy(this.tradeCost, () => {
      this.player.game.log('${0} spent ${1}:r:energy: to trade with ${2}', (b) => b.player(this.player).number(this.tradeCost).colony(colony));
      colony.trade(this.player);
      return undefined;
    }));
  }
}

export class TradeWithTitanium implements IColonyTrader {
  public readonly tradeCost: number;

  constructor(private player: IPlayer) {
    this.tradeCost = TITANIUM_TRADE_COST - player.colonies.tradeDiscount;
  }

  public canUse() {
    return this.player.titanium >= this.tradeCost;
  }
  public optionText() {
    return message('Pay ${0} titanium', (b) => b.number(this.tradeCost));
  }

  public trade(colony: IColony) {
    const payment = Payment.of({titanium: this.tradeCost});
    this.player.pay(payment);
    this.player.game.log('${0} spent ${1}:r:titanium: to trade with ${2}', (b) => b.player(this.player).number(this.tradeCost).colony(colony));
    colony.trade(this.player);
  }
}


export class TradeWithMegacredits implements IColonyTrader {
  public readonly tradeCost: number;

  constructor(private player: IPlayer) {
    this.tradeCost = MC_TRADE_COST- player.colonies.tradeDiscount;
    const adhai = player.tableau.get(CardName.ADHAI_HIGH_ORBIT_CONSTRUCTIONS);
    if (adhai !== undefined) {
      const adhaiDiscount = Math.floor(adhai.resourceCount / 2);
      this.tradeCost = Math.max(0, this.tradeCost - adhaiDiscount);
    }
  }

  public canUse() {
    return this.player.canAfford(this.tradeCost);
  }
  public optionText() {
    return message('Pay ${0} M€', (b) => b.number(this.tradeCost));
  }

  public trade(colony: IColony) {
    this.player.game.defer(new SelectPaymentDeferred(this.player, this.tradeCost,
      {title: message('Select how to pay ${0} for colony trade', (b) => b.number(this.tradeCost))}))
      .andThen(() => {
        this.player.game.log('${0} spent ${1}:r:mc: to trade with ${2}', (b) => b.player(this.player).number(this.tradeCost).colony(colony));
        colony.trade(this.player);
      });
  }
}
