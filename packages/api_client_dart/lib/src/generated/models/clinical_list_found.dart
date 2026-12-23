// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'clinical_list_group.dart';
import 'clinical_list_item.dart';

part 'clinical_list_found.g.dart';

@JsonSerializable()
class ClinicalListFound {
  const ClinicalListFound({
    required this.count,
    required this.groups,
    required this.items,
    required this.next,
  });

  factory ClinicalListFound.fromJson(Map<String, Object?> json) =>
      _$ClinicalListFoundFromJson(json);

  final int count;
  final List<ClinicalListGroup> groups;
  final List<ClinicalListItem> items;
  @JsonKey(includeIfNull: true)
  final int? next;

  Map<String, Object?> toJson() => _$ClinicalListFoundToJson(this);
}
