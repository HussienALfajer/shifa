// The components of B-01 (the dental chart, drawings approved by the owner 2026-12-28), as
// documentation; bundle.ts appends this file to index.d.ts. The source of truth is packages/ui/src.
import type { IconProps as _ } from './index.d.ts';

/** One small picture per kind of record. In code also a component of its own: ChartMark. */
export type ChartMarkTone =
  | 'caries'
  | 'fill'
  | 'crown'
  | 'canal'
  | 'implant'
  | 'implantPlan'
  | 'extracted'
  | 'missing'
  | 'planned'
  | 'out';
/** In code also a component of its own: ToothSign. */
export type ToothSignName =
  | 'fracture'
  | 'root_remnant'
  | 'periapical_lesion'
  | 'mobility'
  | 'impacted'
  | 'partly_erupted'
  | 'watch'
  | 'steel_crown'
  | 'veneer'
  | 'post_core'
  | 'pulpotomy'
  | 'sealant'
  | 'fluoride_varnish'
  | 'space_maintainer'
  | 'note';

export interface ToothCardProps {
  /** null: none chosen yet. `gone`: no tooth stands here. */
  tooth: { number: string; name: string; gone?: boolean } | null;
  surfaces?: {
    id: string;
    name: string;
    plain: string;
    held?: { mark: ChartMarkTone; label: string }[];
  }[];
  picked?: string[];
  /** MOD, on a back tooth. */
  together?: { label: string; surfaces: string[] };
}
export declare const ToothCard: (props: ToothCardProps) => unknown;

export interface ItemPickerProps {
  /** Always the first tab. In code an item has a `picture` in place of `sign`. */
  favourites: ItemPickerGroupData;
  groups: ItemPickerGroupData[];
  /** The item in hand. */
  taken?: string | null;
  /** The signs dashed, as in the plan. */
  planned?: boolean;
}
export interface ItemPickerGroupData {
  id: string;
  title: string;
  items: { id: string; label: string; sign: ToothSignName }[];
}
export declare const ItemPicker: (props: ItemPickerProps) => unknown;

export interface ChartLegendProps {
  items: ({ label: string; mark: ChartMarkTone } | { label: string; sign: ToothSignName })[];
}
export declare const ChartLegend: (props: ChartLegendProps) => unknown;
