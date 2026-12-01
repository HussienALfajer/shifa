// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'walk_in_patient_ref.g.dart';

@JsonSerializable()
class WalkInPatientRef {
  const WalkInPatientRef({required this.fileNumber, required this.id});

  factory WalkInPatientRef.fromJson(Map<String, Object?> json) =>
      _$WalkInPatientRefFromJson(json);

  final int fileNumber;
  final String id;

  Map<String, Object?> toJson() => _$WalkInPatientRefToJson(this);
}
