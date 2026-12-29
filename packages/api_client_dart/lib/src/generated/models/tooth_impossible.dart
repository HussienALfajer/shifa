// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum ToothImpossible {
  @JsonValue('no_tooth')
  noTooth('no_tooth'),
  @JsonValue('implant_here')
  implantHere('implant_here'),
  @JsonValue('extraction_planned')
  extractionPlanned('extraction_planned'),
  @JsonValue('plan_replacement_first')
  planReplacementFirst('plan_replacement_first'),
  @JsonValue('tooth_still_there')
  toothStillThere('tooth_still_there'),
  @JsonValue('milk_tooth')
  milkTooth('milk_tooth'),
  @JsonValue('canal_already_treated')
  canalAlreadyTreated('canal_already_treated'),
  @JsonValue('no_space')
  noSpace('no_space'),
  @JsonValue('already_recorded')
  alreadyRecorded('already_recorded'),
  @JsonValue('needs_surfaces')
  needsSurfaces('needs_surfaces'),
  @JsonValue('needs_detail')
  needsDetail('needs_detail'),
  @JsonValue('not_for_dentition')
  notForDentition('not_for_dentition'),
  @JsonValue('not_beside')
  notBeside('not_beside'),
  @JsonValue('not_plannable')
  notPlannable('not_plannable'),
  @JsonValue('wrong_place')
  wrongPlace('wrong_place'),
  @JsonValue('wrong_status')
  wrongStatus('wrong_status'),
  @JsonValue('wrong_detail')
  wrongDetail('wrong_detail'),
  @JsonValue('tooth_in_bridge')
  toothInBridge('tooth_in_bridge'),
  @JsonValue('needs_two_teeth')
  needsTwoTeeth('needs_two_teeth'),
  @JsonValue('not_adjacent')
  notAdjacent('not_adjacent'),
  @JsonValue('no_gap')
  noGap('no_gap'),
  @JsonValue('no_abutment')
  noAbutment('no_abutment'),
  @JsonValue('gap_is_abutment')
  gapIsAbutment('gap_is_abutment'),
  @JsonValue('tooth_is_pontic')
  toothIsPontic('tooth_is_pontic'),
  @JsonValue('implant_not_placed')
  implantNotPlaced('implant_not_placed'),
  @JsonValue('wrong_role')
  wrongRole('wrong_role'),
  @JsonValue('still_needed')
  stillNeeded('still_needed'),
  @JsonValue('unknown_record')
  unknownRecord('unknown_record'),
  @JsonValue('id_taken')
  idTaken('id_taken'),
  @JsonValue('not_allowed')
  notAllowed('not_allowed'),
  @JsonValue('nothing_to_undo')
  nothingToUndo('nothing_to_undo'),
  @JsonValue('nothing_to_settle')
  nothingToSettle('nothing_to_settle'),
  @JsonValue('changed_elsewhere')
  changedElsewhere('changed_elsewhere'),
  @JsonValue('recorded_tooth_lost')
  recordedToothLost('recorded_tooth_lost'),
  @JsonValue('chart_full')
  chartFull('chart_full');

  const ToothImpossible(this.json);

  final String? json;
  String toJson() {
    final value = json;
    if (value == null) {
      throw StateError(
        'Cannot convert enum value with null JSON representation to String. '
        'This usually happens for \$unknown or @JsonValue(null) entries.',
      );
    }
    return value as String;
  }

  @override
  String toString() => json?.toString() ?? super.toString();
}
