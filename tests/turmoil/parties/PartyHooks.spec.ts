import {expect} from 'chai';
import {PartyName} from '../../../src/common/turmoil/PartyName';
import {PartyHooks} from '../../../src/server/turmoil/parties/PartyHooks';
import {TestPlayer} from '../../TestPlayer';

describe('PartyHooks', () => {
  it('reports no active policy for a player that was never put in a game', () => {
    // A card test builds its player on its own. Asking canPlay reaches the Reds ruling policy
    // through canAfford, so the lookup has to answer "not active" instead of reading a game.
    const player = TestPlayer.BLUE.newPlayer();

    expect(PartyHooks.shouldApplyPolicy(player, PartyName.REDS, 'rp01')).is.false;
    expect(PartyHooks.reds01PolicyInEffect(player)).is.false;
    expect(PartyHooks.shouldApplyPolicy(player, PartyName.MARS, 'mp01')).is.false;
  });
});
