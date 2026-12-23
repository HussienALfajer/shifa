// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'vital_bmi.dart';
import 'vital_marks.dart';
import 'vital_range_set_ref.dart';
import 'vital_recorder.dart';
import 'vital_values.dart';

part 'vitals_set.g.dart';

@JsonSerializable()
class VitalsSet {
  const VitalsSet({
    required this.bmi,
    required this.id,
    required this.marks,
    required this.rangeSet,
    required this.recordedBy,
    required this.syncedLate,
    required this.takenAt,
    required this.values,
    required this.version,
  });

  factory VitalsSet.fromJson(Map<String, Object?> json) =>
      _$VitalsSetFromJson(json);

  @JsonKey(includeIfNull: true)
  final VitalBmi? bmi;
  final String id;
  final VitalMarks marks;
  final VitalRangeSetRef rangeSet;
  final VitalRecorder recordedBy;
  final bool syncedLate;
  final DateTime takenAt;
  final VitalValues values;
  final int version;

  Map<String, Object?> toJson() => _$VitalsSetToJson(this);
}
