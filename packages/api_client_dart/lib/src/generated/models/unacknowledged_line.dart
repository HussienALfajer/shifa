// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'safety_allergy.dart';
import 'safety_state.dart';

part 'unacknowledged_line.g.dart';

@JsonSerializable()
class UnacknowledgedLine {
  const UnacknowledgedLine({
    required this.allergies,
    required this.lineId,
    required this.state,
  });

  factory UnacknowledgedLine.fromJson(Map<String, Object?> json) =>
      _$UnacknowledgedLineFromJson(json);

  final List<SafetyAllergy> allergies;
  final String lineId;
  final SafetyState state;

  Map<String, Object?> toJson() => _$UnacknowledgedLineToJson(this);
}
