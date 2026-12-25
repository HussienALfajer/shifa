// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'health_clinic.g.dart';

@JsonSerializable()
class HealthClinic {
  const HealthClinic({
    required this.clinicId,
    required this.name,
    required this.onValue,
  });

  factory HealthClinic.fromJson(Map<String, Object?> json) =>
      _$HealthClinicFromJson(json);

  final String clinicId;
  final String name;

  /// The name has been replaced because it contains a keyword. Original name: `on`.
  @JsonKey(name: 'on')
  final bool onValue;

  Map<String, Object?> toJson() => _$HealthClinicToJson(this);
}
