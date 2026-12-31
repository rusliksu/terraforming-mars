import type {InjectionKey, Ref} from 'vue';

/** The active game's multiplier for the ocean requirements printed on cards. */
export const OCEAN_REQUIREMENT_MULTIPLIER: InjectionKey<Readonly<Ref<number>>> = Symbol('ocean-requirement-multiplier');
