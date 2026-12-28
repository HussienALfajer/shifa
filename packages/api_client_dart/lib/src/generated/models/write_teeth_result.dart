// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'applied_tooth_command.dart';
import 'mouth_part.dart';
import 'refused_tooth_command.dart';
import 'tooth_write_visit.dart';

part 'write_teeth_result.g.dart';

@JsonSerializable()
class WriteTeethResult {
  const WriteTeethResult({
    required this.applied,
    required this.mouth,
    required this.refused,
    required this.visit,
  });

  factory WriteTeethResult.fromJson(Map<String, Object?> json) =>
      _$WriteTeethResultFromJson(json);

  final List<AppliedToothCommand> applied;
  final MouthPart mouth;
  final List<RefusedToothCommand> refused;
  final ToothWriteVisit visit;

  Map<String, Object?> toJson() => _$WriteTeethResultToJson(this);
}
