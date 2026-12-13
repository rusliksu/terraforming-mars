import {CorporationCard} from '@/server/cards/corporation/CorporationCard';
import {IPlayer} from '@/server/IPlayer';
import {Tag} from '@/common/cards/Tag';
import {CardResource} from '@/common/CardResource';
import {ICorporationCard} from '@/server/cards/corporation/ICorporationCard';
import {ICard} from '@/server/cards/ICard';
import {CardName} from '@/common/cards/CardName';
import {CardRenderer} from '@/server/cards/render/CardRenderer';
import {Resource} from '@/common/Resource';

export class ArklightRebalanced extends CorporationCard implements ICorporationCard {
  constructor() {
    super({
      name: CardName.ARKLIGHT_REBALANCED,
      tags: [Tag.ANIMAL],
      startingMegaCredits: 50,
      resourceType: CardResource.ANIMAL,
      victoryPoints: {resourcesHere: {}, per: 2},

      metadata: {
        cardNumber: 'R04',
        description: 'You start with 50 M€. 1 VP per 2 animals on this card.',
        renderData: CardRenderer.builder((b) => {
          b.megacredits(50);
          b.corpBox('effect', (ce) => {
            ce.effect('When you play an animal or plant tag, including this, gain 1 M€ production and add 1 animal to this card.', (eb) => {
              eb.tag(Tag.ANIMAL).slash().tag(Tag.PLANT).startEffect.production((pb) => pb.megacredits(1)).resource(CardResource.ANIMAL);
            });
            ce.br;
            ce.vSpace(); // to offset the description to the top a bit so it can be readable
          });
        }),
      },
    });
  }

  public onNonCardTagAdded(player: IPlayer, tag: Tag): void {
    if (tag === Tag.PLANT) {
      player.addResourceTo(this, {qty: 1, log: true});
      player.production.add(Resource.MEGACREDITS, 1, {log: true, from: {card: this}});
    }
  }
  public onCardPlayed(player: IPlayer, card: ICard): void {
    const qty = card.tags.filter((cardTag) => cardTag === Tag.ANIMAL || cardTag === Tag.PLANT).length;
    if (qty > 0) {
      player.addResourceTo(this, {qty: qty, log: true});
      player.production.add(Resource.MEGACREDITS, qty, {log: true, from: {card: this}});
    }
  }
}
