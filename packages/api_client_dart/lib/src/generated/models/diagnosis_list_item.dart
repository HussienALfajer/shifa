// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'diagnosis_list_item.g.dart';

@JsonSerializable()
class DiagnosisListItem {
  const DiagnosisListItem({
    required this.code,
    required this.codeSystem,
    required this.codeVersion,
    required this.lateral,
    required this.listVersion,
    required this.nameAr,
    required this.nameEn,
  });

  factory DiagnosisListItem.fromJson(Map<String, Object?> json) =>
      _$DiagnosisListItemFromJson(json);

  final String code;
  final String codeSystem;
  final String codeVersion;
  final bool lateral;
  final String listVersion;
  final String nameAr;
  final String nameEn;

  Map<String, Object?> toJson() => _$DiagnosisListItemToJson(this);
}
