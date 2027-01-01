import {computed, inject} from 'vue';
import type {Component, ComputedRef, InjectionKey} from 'vue';
import type {ControlledCreateFields} from './controlledFields';
import type {InputHosts} from '@/client/wrybit/shell/inputHosts';
import type {BoardNameType} from '@/common/game/NewGameConfig';
import type {ValidationErrors} from '@/common/game/validateNewGameConfig';
import type PlayerCube from '@/client/wrybit/visuals/common/PlayerCube.vue';
import type SeatIcon from '@/client/wrybit/visuals/common/SeatIcon.vue';
import type NumberStepper from './NumberStepper.vue';
import type SwitchInput from './SwitchInput.vue';
import type ModuleItemFilter from './ModuleItemFilter.vue';
import type CardsFilter from './CardsFilter.vue';
import type {CardName} from '@/common/cards/CardName';
import type {BoardPreviewModel} from '@/common/models/BoardPreviewModel';

export type CreationBoardPreview = {
  data?: Readonly<BoardPreviewModel>;
  loading: boolean;
  error?: string;
  showBoardName: boolean;
  canRedraw: boolean;
  redraw(): void;
};

export type CustomListKind = 'corporations' | 'preludes' | 'ceos';
export type CustomListBinding = {
  kind: CustomListKind;
  title: string;
  selected: ReadonlyArray<CardName>;
  baseline: ReadonlyArray<CardName>;
  host: InputHosts;
};
export type CreateEditor = 'players' | 'mars' | 'moon' | 'venus' | CustomListKind | 'colonies' | 'banned' | 'included';
export type CreatePresentationBinding = ControlledCreateFields & {
  playersChoice: number | 'automa';
  setPlayersChoice(choice: number | 'automa'): void;
  hosts: Record<CreateEditor, InputHosts>;
  customLists: ReadonlyArray<CustomListBinding>;
  boards: ReadonlyArray<BoardNameType>;
  wikiUrls: Readonly<Record<string, string>>;
  boardClass(board: BoardNameType): string;
  boardHref(board: BoardNameType): string;
  agendasEnabled: boolean;
  toggleAgendas(): void;
  hasValidationProblems: boolean;
  hasBlockingValidationErrors: boolean;
  validationErrors: ValidationErrors;
  showValidation(): void;
  importSettings(): void;
  exportSettings(): void;
  copySettingsLink(): Promise<boolean>;
  reset(): void;
  create(): void;
  clearCustomLists(): void;
  boardPreview?: CreationBoardPreview;
};

export type CreatePresentation = Component<{binding: CreatePresentationBinding}>;
export type CreateControls = {cube: typeof PlayerCube, seat: typeof SeatIcon, stepper: typeof NumberStepper, toggle: typeof SwitchInput, moduleFilter?: typeof ModuleItemFilter, cardsFilter?: typeof CardsFilter};
export const CREATE_PRESENTATION: InjectionKey<ComputedRef<CreatePresentation | undefined>> = Symbol('create-presentation');
export const CREATE_CONTROLS: InjectionKey<ComputedRef<CreateControls | undefined>> = Symbol('create-controls');
export function useCreatePresentation() {
  const view = inject(CREATE_PRESENTATION, undefined);
  return computed(() => view?.value);
}

export function useCreateControls() {
  const controls = inject(CREATE_CONTROLS, undefined);
  return computed(() => controls?.value);
}
