// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'clinical_list_item.dart';

part 'clinical_list_rename.g.dart';

@JsonSerializable()
class ClinicalListRename {
  const ClinicalListRename({
    required this.after,
    required this.before,
    required this.code,
  });

  factory ClinicalListRename.fromJson(Map<String, Object?> json) =>
      _$ClinicalListRenameFromJson(json);

  final ClinicalListItem after;
  final ClinicalListItem before;
  final String code;

  Map<String, Object?> toJson() => _$ClinicalListRenameToJson(this);
}
