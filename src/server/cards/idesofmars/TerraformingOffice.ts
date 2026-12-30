import {SelectOption} from '../../inputs/SelectOption';
import {Tag} from '../../../common/cards/Tag';
import {IProjectCard} from '../IProjectCard';
import {Card} from '../Card';
import {CardType} from '../../../common/cards/CardType';
import {CardName} from '../../../common/cards/CardName';
import {PartyName} from '../../../common/turmoil/PartyName';
import {IPlayer} from '../../IPlayer';
import {CardRenderer} from '../render/CardRenderer';

export class TerraformingOffice extends Card implements IProjectCard {
  public data: {lastOffer?: string, declinedGeneration?: number} = {};

  constructor() {
    super({
      type: CardType.ACTIVE,
      name: CardName.TERRAFORMING_OFFICE,
      tags: [Tag.BUILDING],
      cost: 5,

      requirements: {party: PartyName.BUREAUCRATS},

      metadata: {
        cardNumber: '130',
        renderData: CardRenderer.builder((b) => {
          b.action('Once per generation, take 1 action after an opponent’s first action, before they continue.', (eb) => eb.empty().startAction.text('ACTION'));
        }),
        description: 'Requires that the Bureaucrats are ruling or that you have 2 delegates there.',
      },
    });
  }

  /** The opponent stays active. Reloading the checkpoint recreates the same decision. */
  public static offerAction(active: IPlayer, save: boolean): boolean {
    const game = active.game;
    const name = CardName.TERRAFORMING_OFFICE;
    const owner = game.players.find((p) => p !== active && p.playedCards.has(name));
    if (owner === undefined || owner.actionsThisGeneration.has(name) || game.hasPassedThisActionPhase(owner) ||
        owner.pendingInitialActions.length > 0 || owner.getWaitingFor() !== undefined) {
      return false;
    }
    const card = owner.playedCards.get(name) as TerraformingOffice;
    const key = [game.generation, active.color, active.actionsTakenThisGame].join(':');
    if (card.data?.lastOffer === key || card.data?.declinedGeneration === game.generation) {
      return false;
    }
    const choices = owner.getActions(true);
    if (choices.options.length === 0) {
      return false;
    }
    if (save) {
      game.save();
    }
    let skipped = false;
    choices.setTitle('Terraforming Office: take one action out of turn');
    choices.options.push(new SelectOption('Skip this opportunity', 'Skip').andThen(() => {
      skipped = true;
      return undefined;
    }));
    choices.options.push(new SelectOption('Skip for the rest of this generation', 'Skip').andThen(() => {
      skipped = true;
      card.data = {declinedGeneration: game.generation};
      return undefined;
    }));
    owner.setWaitingFor(choices, () => {
      card.data = {...card.data, lastOffer: key};
      if (!skipped) {
        owner.actionsThisGeneration.add(name);
        game.log('${0} used ${1} to take an action out of turn', (b) => b.player(owner).card(card));
      }
      game.drainQueue(() => {
        if (!skipped) {
          owner.actionsTakenThisGame++;
        }
        active.takeAction();
      });
    });
    return true;
  }
}
