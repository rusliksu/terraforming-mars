// The server titles the action menu by the turn's step (Player.getActions): first or next action.
import type {ComputedRef, InjectionKey, ShallowRef} from 'vue';
import {PlayerInputModel} from '@/common/models/PlayerInputModel';

export const INPUT_DEPTH: InjectionKey<number> = Symbol('input-depth');
export const INPUT_TURN_STEP: InjectionKey<ComputedRef<1 | 2 | undefined>> = Symbol('input-turn-step');
export const COLONY_FOOTER: InjectionKey<ShallowRef<HTMLElement | null>> = Symbol('colony-footer');

export function actionStep(input: PlayerInputModel): 1 | 2 | undefined {
  const title = typeof input.title === 'string' ? input.title : input.title.message;
  if (title === 'Take your first action') {
    return 1;
  }
  return title === 'Take your next action' ? 2 : undefined;
}
