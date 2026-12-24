// The voice-calling components of A-10 (slice A-10-04), part of the public API: index.ts exports all
// of this file, so apps import from '@shifa/ui' as for every other component.
export { CallConfirm, type CallConfirmProps } from './call-confirm/call-confirm.tsx';
export { PlayButton, type PlayButtonProps } from './play-button/play-button.tsx';
export {
  SoundResult,
  type SoundResultKind,
  type SoundResultProps,
  SoundState,
  type SoundStateKind,
  type SoundStateProps,
} from './sound-state/sound-state.tsx';
export { VolumeSlider, type VolumeSliderProps } from './volume-slider/volume-slider.tsx';
