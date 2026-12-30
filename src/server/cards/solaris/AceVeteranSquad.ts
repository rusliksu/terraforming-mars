import {IActionCard} from '../ICard';
import {IProjectCard} from '../IProjectCard';
import {Card} from '../Card';
import {CardType} from '../../../common/cards/CardType';
import {CardName} from '../../../common/cards/CardName';
import {CardResource} from '../../../common/CardResource';
import {Tag} from '../../../common/cards/Tag';
import {IPlayer} from '../../IPlayer';
import {PlayerInput} from '../../PlayerInput';
import {CardRenderer} from '../render/CardRenderer';

// If the player has this many (or more) Space tags at the time the action is used, the
// action yields 2 fighters instead of 1. This is a threshold check, not a linear per-tag
// scaling, so it's implemented as a bespoke `action()` rather than the declarative
// `addResources: Countable` DSL (which only supports linear tag-scaling via `per`/`each`).
const SPACE_TAG_THRESHOLD = 5;

export class AceVeteranSquad extends Card implements IProjectCard, IActionCard {
  constructor() {
    super({
      type: CardType.ACTIVE,
      name: CardName.ACE_VETERAN_SQUAD,
      tags: [Tag.SPACE],
      cost: 21,

      resourceType: CardResource.FIGHTER,
      victoryPoints: {resourcesHere: {}, per: 2},

      // EPIC F05 grants this production once, when the project enters play.
      behavior: {production: {titanium: 1}},

      metadata: {
        cardNumber: 'So42',
        renderData: CardRenderer.builder((b) => {
          b.action(undefined, (ab) => {
            ab.text(`0–${SPACE_TAG_THRESHOLD - 1}`).tag(Tag.SPACE).startAction.resource(CardResource.FIGHTER, {amount: 1, digit: true});
          }).br;
          b.action('Add 1 fighter resource to this card. If you have 5 or more Space tags, add 2 instead.', (ab) => {
            ab.text(`${SPACE_TAG_THRESHOLD}+`).tag(Tag.SPACE).startAction.resource(CardResource.FIGHTER, {amount: 2, digit: true});
          }).br;
          b.production((pb) => pb.titanium(1)).br;
          b.vpText('Increase your titanium production 1 step. 1 VP for every 2 fighters on this card.');
        }),
      },
    });
  }

  public canAct(_player: IPlayer): boolean {
    return true;
  }

  public action(player: IPlayer): PlayerInput | undefined {
    const qty = player.tags.count(Tag.SPACE) >= SPACE_TAG_THRESHOLD ? 2 : 1;
    player.addResourceTo(this, {qty, log: true});
    return undefined;
  }
}
