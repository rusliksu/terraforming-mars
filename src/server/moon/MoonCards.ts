import {CardName} from '../../common/cards/CardName';

export class MoonCards {
  public static scienceCardsWithLessThan2VP: ReadonlySet<CardName> = new Set([
    CardName.OLYMPUS_CONFERENCE,
    CardName.COPERNICUS_TOWER,
    CardName.NANOTECH_INDUSTRIES,
    CardName.APPLIED_SCIENCE,
    CardName.SPIRE,
    CardName.SPIRE_TECH,
    // High Orbit (fan)
    CardName.SCIENCE_FACILITY,
    CardName.SECRET_SANTA_SOCIETY,
  ]);
}
