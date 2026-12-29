import {getCard} from '@/client/cards/ClientCardManifest';
import {CardResource} from '@/common/CardResource';
import {CardName} from '@/common/cards/CardName';
import {Tag} from '@/common/cards/Tag';
import {CardModel} from '@/common/models/CardModel';
import {AlternativeTradePayment, ColonyTradeContextModel} from '@/common/models/ColonyTradeContextModel';
import {PublicPlayerModel} from '@/common/models/PlayerModel';

export type FleetAction = {
  card: CardModel;
  ready: boolean;
  status?: AlternativeTradePayment['title'];
  otherAction?: string;
  icon?: string;
  count?: number;
  floaterTargets?: ReadonlyArray<CardModel>;
};

const icons: Partial<Record<CardName, string>> = {
  [CardName.TITAN_FLOATING_LAUNCHPAD]: 'floater.png',
  [CardName.COLONIAL_ONE]: 'fighter.png',
  [CardName.HECATE_SPEDITIONS]: 'supply-chain.png',
  [CardName.COLLEGIUM_COPERNICUS]: 'data.png',
};

function agreementPrice(player: PublicPlayerModel) {
  if (player.steel >= 2 && player.plants >= 2) {
    return 'Trade for 2 steel or 2 plants';
  }
  return player.steel >= 2 ? 'Trade for 2 steel' : 'Trade for 2 plants';
}

// Match the Jovian restriction in `AddResourcesToCard` and wildcard storage in `getResourceCards`.
function acceptsJovianFloater(card: CardModel) {
  const definition = getCard(card.name) ?? card.customCard;
  return (definition?.resourceType === CardResource.FLOATER || definition?.resourceType === CardResource.WARE) &&
    (definition.tags.includes(Tag.JOVIAN) || definition.tags.includes(Tag.WILD));
}

// The trade menu only lists usable payments.
//
// Keep the cards visible between trades and check separate actions against the owner's action list.
export function fleetActions(player: PublicPlayerModel, context: ColonyTradeContextModel): Array<FleetAction> {
  const actions: Array<FleetAction> = [];
  for (const card of player.tableau) {
    if (card.isDisabled) {
      continue;
    }
    const name = card.name;
    const payment = context.alternativePayments?.find((option) => option.source === name);
    const canAct = player.availableBlueCardActions?.includes(name);
    const stored = card.resources ?? 0;
    let ready = payment !== undefined;
    let status: FleetAction['status'];
    let otherAction: string | undefined;
    let icon = icons[name];
    const count = icon ? stored : undefined;
    switch (name) {
    case CardName.TITAN_FLOATING_LAUNCHPAD:
      status = ready ? 'Trade for 1 floater' : 'No floaters on this card';
      if (canAct) {
        otherAction = '+1 floater on a Jovian card';
      }
      break;
    case CardName.COLONIAL_ONE:
      ready = !!canAct && stored > 0;
      status = ready ? 'Trade for 1 fighter' : 'No fighters on this card';
      if (canAct) {
        otherAction = 'Move a colony track by 1 step';
      }
      break;
    case CardName.TRADE_AGREEMENTS:
      ready = !!canAct;
      status = ready ? agreementPrice(player) : 'Requires 2 steel or 2 plants';
      icon = player.steel >= 2 ? 'steel.png' : 'plant.png';
      break;
    case CardName.EINSTEIN_ROSEN_GATEWAY:
      // This action can be available even when the ordinary fleets are spent.
      ready = !!canAct;
      status = ready ? 'Free trade via card action' : 'No colonies available for trade';
      break;
    case CardName.DARKSIDE_SMUGGLERS_UNION:
      status = ready ? 'Free trade via card action' : 'Trade unavailable';
      break;
    case CardName.HECATE_SPEDITIONS:
      status = ready ? 'Trade for 2 supply chain resources' : 'Requires 2 supply chain resources';
      break;
    case CardName.COLLEGIUM_COPERNICUS:
      status = payment?.title ?? 'Not enough data on this card';
      break;
    case CardName.DELTA_WORKS:
      status = payment?.title ?? 'Not enough steel';
      icon = 'steel.png';
      break;
    default:
      continue;
    }

    if (player.actionsThisGeneration.includes(name) && name !== CardName.DELTA_WORKS && name !== CardName.HECATE_SPEDITIONS) {
      ready = false;
      status = 'Action already used this generation';
      otherAction = undefined;
    } else if (player.tradeFleet?.blockedBy) {
      ready = false;
      // The gateway currently checks for Trade Embargo but ignores Huan's fleet block.
      status = name === CardName.EINSTEIN_ROSEN_GATEWAY && canAct && player.tradeFleet.blockedBy === CardName.HUAN ?
        'Trade blocked, but the game still lists this action' : undefined;
    } else if (!context.tradeAvailable && name !== CardName.EINSTEIN_ROSEN_GATEWAY) {
      ready = false;
      status = player.tradesThisGeneration >= player.fleetSize ? 'No fleets available' : 'No colonies available for trade';
    }
    const floaterTargets = name === CardName.TITAN_FLOATING_LAUNCHPAD && otherAction ?
      player.tableau.filter((target) => target.name !== name && acceptsJovianFloater(target)) : undefined;
    actions.push({card, ready, status, otherAction, icon, count, floaterTargets});
  }
  return actions.sort((a, b) => Number(b.ready) - Number(a.ready));
}
