// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'mouth_area.dart';
import 'tooth_number.dart';

part 'consent_treatment.g.dart';

@JsonSerializable()
class ConsentTreatment {
  const ConsentTreatment({
    required this.area,
    required this.name,
    required this.teeth,
  });

  factory ConsentTreatment.fromJson(Map<String, Object?> json) =>
      _$ConsentTreatmentFromJson(json);

  @JsonKey(includeIfNull: true)
  final MouthArea? area;
  final String name;
  final List<ToothNumber> teeth;

  Map<String, Object?> toJson() => _$ConsentTreatmentToJson(this);
}
