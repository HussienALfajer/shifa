// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'clinical_list_group.g.dart';

@JsonSerializable()
class ClinicalListGroup {
  const ClinicalListGroup({
    required this.count,
    required this.key,
    required this.nameAr,
  });

  factory ClinicalListGroup.fromJson(Map<String, Object?> json) =>
      _$ClinicalListGroupFromJson(json);

  final int count;
  final String key;
  final String nameAr;

  Map<String, Object?> toJson() => _$ClinicalListGroupToJson(this);
}
