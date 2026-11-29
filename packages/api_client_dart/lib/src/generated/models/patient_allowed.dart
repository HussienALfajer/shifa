// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'patient_allowed.g.dart';

@JsonSerializable()
class PatientAllowed {
  const PatientAllowed({
    required this.archive,
    required this.edit,
    required this.merge,
    required this.readLog,
    required this.restore,
  });

  factory PatientAllowed.fromJson(Map<String, Object?> json) =>
      _$PatientAllowedFromJson(json);

  final bool archive;
  final bool edit;
  final bool merge;
  final bool readLog;
  final bool restore;

  Map<String, Object?> toJson() => _$PatientAllowedToJson(this);
}
