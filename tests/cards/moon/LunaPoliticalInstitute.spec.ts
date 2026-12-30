import {expect} from 'chai';
import {IGame} from '../../../src/server/IGame';
import {testGame} from '../../TestGame';
import {forcePartiesInPlay, setRulingParty} from '../../TestingUtils';
import {TestPlayer} from '../../TestPlayer';
import {LunaPoliticalInstitute} from '../../../src/server/cards/moon/LunaPoliticalInstitute';
import {SelectParty} from '../../../src/server/inputs/SelectParty';
import {PartyName} from '../../../src/common/turmoil/PartyName';
import {Turmoil} from '../../../src/server/turmoil/Turmoil';
import {cast} from '../../../src/common/utils/utils';

describe('LunaPoliticalInstitute', () => {
  let player: TestPlayer;
  let game: IGame;
  let card: LunaPoliticalInstitute;
  let turmoil: Turmoil;

  let restoreParties: () => void;

  afterEach(() => restoreParties());

  beforeEach(() => {
    restoreParties = forcePartiesInPlay(PartyName.MARS, PartyName.CENTRISTS);
    [game, player] = testGame(1, {expansions: {moon: true, turmoil: true, moreParties: true}});
    card = new LunaPoliticalInstitute();
    setRulingParty(player.game, PartyName.CENTRISTS);
    turmoil = game.turmoil!;
  });

  it('requires Centrists or two delegates there', () => {
    player.megaCredits = card.cost;
    setRulingParty(player.game, PartyName.MARS);
    expect(card.canPlay(player)).is.false;
    const party = player.game.turmoil!.getPartyByName(PartyName.CENTRISTS);
    party.delegates.add(player);
    expect(card.canPlay(player)).is.false;
    party.delegates.add(player);
    expect(card.canPlay(player)).is.true;
  });

  it('can act', () => {
    turmoil.delegateReserve.clear();
    turmoil.delegateReserve.add(player);
    expect(card.canAct(player)).is.true;

    turmoil.delegateReserve.clear();
    turmoil.delegateReserve.add('NEUTRAL');
    expect(card.canAct(player)).is.false;
  });

  it('action', () => {
    const marsFirst = turmoil.getPartyByName(PartyName.MARS);

    card.action(player);
    expect(game.deferredActions).has.lengthOf(1);

    expect(marsFirst.delegates.get(player)).eq(0);

    const selectParty = cast(game.deferredActions.peek()!.execute(), SelectParty);
    selectParty.cb(PartyName.MARS);

    expect(marsFirst.delegates.get(player)).eq(1);
  });
});

