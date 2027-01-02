/** The two rings of the chairman board in EPIC 2.3, p. 12. Each cube earns the full printed amount. */
export const CHAIRMAN_REWARDS = [
  {kind: 'production', tiers: [{amount: 2, title: '+2 M€ production'}, {amount: 6, title: '+6 M€ production'}]},
  {kind: 'cards', tiers: [{amount: 3, title: 'Draw 3 project cards'}, {amount: 5, title: 'Draw 5 project cards'}]},
  {kind: 'influence', tiers: [{amount: 1, title: '+1 permanent influence'}, {amount: 3, title: '+3 permanent influence'}]},
  {kind: 'points', tiers: [{amount: 2, title: '2 VP at game end'}, {amount: 3, title: '3 VP at game end'}]},
  {kind: 'tr', tiers: [{amount: 1, title: '+1 TR'}, {amount: 2, title: '+2 TR'}]},
  {kind: 'cash', tiers: [{amount: 8, title: 'Gain 8 M€'}, {amount: 18, title: 'Gain 18 M€'}]},
] as const;

export type ChairmanReward = typeof CHAIRMAN_REWARDS[number];
export type ChairmanRewardKind = ChairmanReward['kind'];
