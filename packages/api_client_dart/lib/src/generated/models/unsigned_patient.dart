// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'unsigned_patient.g.dart';

@JsonSerializable()
class UnsignedPatient {
  const UnsignedPatient({
    required this.displayName,
    required this.fileNumber,
    required this.id,
  });

  factory UnsignedPatient.fromJson(Map<String, Object?> json) =>
      _$UnsignedPatientFromJson(json);

  final String displayName;
  final int fileNumber;
  final String id;

  Map<String, Object?> toJson() => _$UnsignedPatientToJson(this);
}
