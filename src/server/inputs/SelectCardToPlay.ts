import {BasePlayerInput} from '../PlayerInput';
import {Payment} from '../../common/inputs/Payment';
import {IProjectCard} from '../cards/IProjectCard';
import {isIStandardProjectCard, IStandardProjectCard} from '../cards/IStandardProjectCard';
import {Units} from '../../common/Units';
import {MoonExpansion} from '../moon/MoonExpansion';
import {CardAction, IPlayer} from '../IPlayer';
import {InputResponse, isSelectProjectCardToPlayResponse, SelectProjectCardToPlayResponse} from '../../common/inputs/InputResponse';
import {CardName} from '../../common/cards/CardName';
import {projectRebates} from '../models/projectRebates';
import {computeCardImpact} from '@/server/models/cardImpact';
import {projectStock} from '@/server/models/projectStock';
import {cardsToModel} from '../models/ModelUtils';
import {SelectProjectCardToPlayModel} from '../../common/models/PlayerInputModel';
import {InputError} from './InputError';
import {Message} from '../../common/logs/Message';
import {CardResource} from '../../common/CardResource';

export type PlayCardMetadata = {
  reserveUnits: Readonly<Units>;
  overriddenCost?: number;
};

export type Config = {
  action?: CardAction,
  enabled?: ReadonlyArray<boolean>,
  title?: string | Message,
  buttonLabel?: string,
  adjustedCost?: (card: IStandardProjectCard) => number,
};

export abstract class SelectCardToPlay<T extends IProjectCard | IStandardProjectCard> extends BasePlayerInput<T> {
  public cards: ReadonlyArray<T> = [];
  public extras: Map<CardName, PlayCardMetadata>;

  constructor(
    protected player: IPlayer,
    cards: ReadonlyArray<T>,
    public config?: Config) {
    super('projectCard', config?.title ?? 'Play project card');
    this.buttonLabel = config?.buttonLabel ?? 'Play card';
    this.cards = cards;
    this.extras = new Map(
      cards.map((card) => {
        return [
          card.name,
          {
            reserveUnits: card.reserveUnits ?
              MoonExpansion.adjustedReserveCosts(player, card) :
              Units.EMPTY,
            overriddenCost: (isIStandardProjectCard(card) && config?.adjustedCost) ?
              config.adjustedCost(card) :
              undefined,
          },
        ];
      }));
  }

  public toModel(player: IPlayer): SelectProjectCardToPlayModel {
    const cards = cardsToModel(player, this.cards, {
      showCalculatedCost: true,
      extras: this.extras,
      enabled: this.config?.enabled,
      previewProject: (card, model, changes) => {
        const rebates = projectRebates(player, card, this.config?.action);
        if (changes.length || rebates.length || card.additionalProjectCosts?.redsCost) {
          model.playCost = {base: card.cost, changes, rebates};
        }
        const impact = computeCardImpact(player, card);
        if (impact !== undefined) {
          model.impact = impact;
        }
        const stock = projectStock(player, card, impact, this.config?.action);
        if (stock.changes.length) {
          model.stockChanges = stock.changes;
        }
        if (stock.choices.length) {
          model.stockChoices = stock.choices;
        }
        if (stock.board.length) {
          model.boardChanges = stock.board;
        }
      },
    });
    return {
      title: this.title,
      buttonLabel: this.buttonLabel,
      type: 'projectCard',
      cards,
      microbes: player.getSpendable('microbes'),
      floaters: player.getSpendable('floaters'),
      anyFloaters: player.getResourceCount(CardResource.FLOATER),
      paymentOptions: {
        heat: player.canUseHeatAsMegaCredits,
        energy: player.canUseEnergyAsMegaCredits,
        lunaTradeFederationTitanium: player.canUseTitaniumAsMegacredits,
        plants: player.canUsePlantsAsMegacredits,
      },
      lunaArchivesScience: player.getSpendable('lunaArchivesScience'),
      seeds: player.getSpendable('seeds'),
      graphene: player.getSpendable('graphene'),
      kuiperAsteroids: player.getSpendable('kuiperAsteroids'),
      auroraiData: player.getSpendable('auroraiData'),
      spireScience: player.getSpendable('spireScience'),
      nereidMicrobes: player.getSpendable('nereidMicrobes'),
    };
  }

  public process(input: InputResponse) {
    if (!isSelectProjectCardToPlayResponse(input)) {
      throw new InputError('Not a valid SelectProjectCardToPlayResponse');
    }
    const payment = Payment.fromResponse(input.payment);
    if (payment === undefined) {
      throw new InputError('payment is not a valid type');
    }

    input = {...input, payment};
    const cardIndex = this.cards.findIndex((card) => card.name === input.card);
    if (cardIndex === -1) {
      throw new InputError('Unknown card name ' + input.card);
    }
    const details = this.extras.get(input.card);
    if (details === undefined) {
      throw new InputError('Unknown card name ' + input.card);
    }
    // These are not used for safety but do help give a better error message
    // to the user
    const reserveUnits = details.reserveUnits;
    if (reserveUnits.steel + input.payment.steel > this.player.steel) {
      throw new InputError(`${reserveUnits.steel} units of steel must be reserved for ${input.card}`);
    }
    if (reserveUnits.titanium + input.payment.titanium > this.player.titanium) {
      throw new InputError(`${reserveUnits.titanium} units of titanium must be reserved for ${input.card}`);
    }
    if (reserveUnits.plants + input.payment.plants > this.player.plants) {
      throw new InputError(`${reserveUnits.titanium} units of plants must be reserved for ${input.card}`);
    }
    const card = this.cards[cardIndex];

    this.validate(card, input, details);

    this.payAndPlay(card, input.payment);
    return undefined;
  }

  protected abstract validate(card: T, input: SelectProjectCardToPlayResponse, details: PlayCardMetadata): void;

  // Public for tests
  public abstract payAndPlay(card: T, payment: Payment): void;
}
