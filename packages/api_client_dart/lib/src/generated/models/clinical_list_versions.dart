// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'clinical_list.dart';
import 'clinical_list_version.dart';

part 'clinical_list_versions.g.dart';

@JsonSerializable()
class ClinicalListVersions {
  const ClinicalListVersions({required this.list, required this.versions});

  factory ClinicalListVersions.fromJson(Map<String, Object?> json) =>
      _$ClinicalListVersionsFromJson(json);

  final ClinicalList list;
  final List<ClinicalListVersion> versions;

  Map<String, Object?> toJson() => _$ClinicalListVersionsToJson(this);
}
