// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'clinic_export_person.g.dart';

@JsonSerializable()
class ClinicExportPerson {
  const ClinicExportPerson({required this.memberId, required this.name});

  factory ClinicExportPerson.fromJson(Map<String, Object?> json) =>
      _$ClinicExportPersonFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? memberId;
  final String name;

  Map<String, Object?> toJson() => _$ClinicExportPersonToJson(this);
}
