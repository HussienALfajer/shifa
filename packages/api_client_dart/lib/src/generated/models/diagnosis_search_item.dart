// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'diagnosis_match.dart';

part 'diagnosis_search_item.g.dart';

@JsonSerializable()
class DiagnosisSearchItem {
  const DiagnosisSearchItem({
    required this.code,
    required this.codeSystem,
    required this.codeVersion,
    required this.favourite,
    required this.inVisit,
    required this.lateral,
    required this.listVersion,
    required this.match,
    required this.nameAr,
    required this.nameEn,
  });

  factory DiagnosisSearchItem.fromJson(Map<String, Object?> json) =>
      _$DiagnosisSearchItemFromJson(json);

  final String code;
  final String codeSystem;
  final String codeVersion;
  final bool favourite;
  final bool inVisit;
  final bool lateral;
  final String listVersion;
  final List<DiagnosisMatch> match;
  final String nameAr;
  final String nameEn;

  Map<String, Object?> toJson() => _$DiagnosisSearchItemToJson(this);
}
