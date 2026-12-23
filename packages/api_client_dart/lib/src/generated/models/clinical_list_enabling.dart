// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'clinical_list_enabling.g.dart';

@JsonSerializable()
class ClinicalListEnabling {
  const ClinicalListEnabling({
    required this.at,
    required this.byName,
    required this.reason,
  });

  factory ClinicalListEnabling.fromJson(Map<String, Object?> json) =>
      _$ClinicalListEnablingFromJson(json);

  final DateTime at;
  final String byName;
  final String reason;

  Map<String, Object?> toJson() => _$ClinicalListEnablingToJson(this);
}
