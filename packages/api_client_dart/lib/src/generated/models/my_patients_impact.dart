// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'my_patients_impact.g.dart';

@JsonSerializable()
class MyPatientsImpact {
  const MyPatientsImpact({
    required this.chartsWithoutDoctor,
    required this.doctorsCovered,
    required this.doctorsTotal,
    required this.ownerDoctors,
  });

  factory MyPatientsImpact.fromJson(Map<String, Object?> json) =>
      _$MyPatientsImpactFromJson(json);

  final int chartsWithoutDoctor;
  final int doctorsCovered;
  final int doctorsTotal;
  final int ownerDoctors;

  Map<String, Object?> toJson() => _$MyPatientsImpactToJson(this);
}
