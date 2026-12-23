// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'clinical_list.dart';

part 'clinical_lists.g.dart';

@JsonSerializable()
class ClinicalLists {
  const ClinicalLists({required this.lists});

  factory ClinicalLists.fromJson(Map<String, Object?> json) =>
      _$ClinicalListsFromJson(json);

  final List<ClinicalList> lists;

  Map<String, Object?> toJson() => _$ClinicalListsToJson(this);
}
