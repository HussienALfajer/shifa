// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'clinical_list_key.dart';

part 'hidden_clinical_list.g.dart';

@JsonSerializable()
class HiddenClinicalList {
  const HiddenClinicalList({
    required this.alsoHidden,
    required this.hidden,
    required this.key,
    required this.live,
  });

  factory HiddenClinicalList.fromJson(Map<String, Object?> json) =>
      _$HiddenClinicalListFromJson(json);

  final List<ClinicalListKey> alsoHidden;
  final bool hidden;
  final ClinicalListKey key;
  @JsonKey(includeIfNull: true)
  final String? live;

  Map<String, Object?> toJson() => _$HiddenClinicalListToJson(this);
}
