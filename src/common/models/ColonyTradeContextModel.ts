import {ColonyName} from '@/common/colonies/ColonyName';
import {CardName} from '@/common/cards/CardName';
import {Message} from '@/common/logs/Message';
import {Resource} from '@/common/Resource';

/** Public trade rules. Payment options and affordability stay in the owner's context. */
export type TradeFleetModel = {
  blockedBy?: CardName.HUAN | CardName.TRADE_EMBARGO;
  huanNextGeneration?: boolean;
  effects: ReadonlyArray<{
    source: CardName;
    kind: 'discount' | 'cashDiscount' | 'track' | 'income';
    amount: number;
  }>;
};

export type AlternativeTradePayment = {source: CardName; title: string | Message};

/** Own-player inputs for conditional stock-funded colony trade planning. */
export type ColonyTradeContextModel = {
  version: 1;
  /** Remaining action slots, including an unresolved current action. */
  remainingActionsThisTurn: number;
  allOpponentsPassed: boolean;
  tradeAvailable: boolean;
  tradeOffset: number;
  tradeBonusMC: number;
  alternativePayments?: ReadonlyArray<AlternativeTradePayment>;
  payments: ReadonlyArray<{
    resource: 'energy' | 'titanium' | 'megacredits';
    amount: number;
    available: boolean;
  }>;
  stockColonies: ReadonlyArray<{
    name: ColonyName;
    tradeResource: Resource;
    tradeAmounts: ReadonlyArray<number>;
    ownBonus: {resource: Resource; amount: number};
  }>;
  ordinaryProduction: boolean;
  additionalPaymentMechanism: boolean;
  nextGenerationTradeAccess: 'normal' | 'blocked' | 'unknown';
  gameCanContinue: boolean;
};

/** Activation baseline and resolved choices for a multi-tile HIGH/LOW action. */
export type ColonyTrackChoiceModel = {
  version: 1;
  currentColony: ColonyName;
  colonies: ReadonlyArray<{
    name: ColonyName;
    originalTrackPosition: number;
    choice: 'pending' | 'high' | 'low';
  }>;
};
