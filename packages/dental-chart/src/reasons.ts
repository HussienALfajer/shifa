// Why a command is refused (spec B-01a criterion 14): codes, whose words are i18n's.

/** Why a record cannot be: the `reason` of `impossible`. */
export const IMPOSSIBLE = [
  'no_tooth',
  'implant_here',
  'extraction_planned',
  /** A crown on a gap: an implant or a bridge is planned first. */
  'plan_replacement_first',
  /** An implant is planned where the tooth is gone, or is to be extracted. */
  'tooth_still_there',
  /** No implant nor bridge on a milk tooth. */
  'milk_tooth',
  'canal_already_treated',
  /** A space maintainer stands where a tooth is gone. */
  'no_space',
  'already_recorded',
  'needs_surfaces',
  'needs_detail',
  'not_for_dentition',
  'not_beside',
  'not_plannable',
  'wrong_place',
  'wrong_status',
  'wrong_detail',
  // bridges (criterion 15)
  'tooth_in_bridge',
  'needs_two_teeth',
  'not_adjacent',
  'no_gap',
  'no_abutment',
  'gap_is_abutment',
  'tooth_is_pontic',
  'implant_not_placed',
  'wrong_role',
  // what stands on the record would lose its hold
  'still_needed',
  // the record itself
  'unknown_record',
  'id_taken',
  'not_allowed',
  'nothing_to_undo',
  /** No two charts disagree there, or a dentist answered already. */
  'nothing_to_settle',
  'changed_elsewhere',
  // the dentition
  'recorded_tooth_lost',
  // the visit or the whole chart holds more events than a mouth collects
  'chart_full',
] as const;
export type Impossible = (typeof IMPOSSIBLE)[number];

export type Refusal =
  | { readonly code: 'impossible'; readonly reason: Impossible; readonly tooth?: number }
  /** Records the command would end and did not name. */
  | { readonly code: 'would_end'; readonly recordIds: readonly string[] }
  | { readonly code: 'stale_tooth'; readonly teeth: readonly number[] }
  | { readonly code: 'missing_reason' | 'future_date' | 'already_ended' | 'forbidden' };

export const impossible = (reason: Impossible, tooth?: number | null): Refusal => ({
  code: 'impossible',
  reason,
  ...(tooth ? { tooth } : {}),
});
