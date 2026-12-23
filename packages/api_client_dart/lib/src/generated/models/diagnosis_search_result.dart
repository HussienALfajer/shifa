// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'diagnosis_search_item.dart';

part 'diagnosis_search_result.g.dart';

@JsonSerializable()
class DiagnosisSearchResult {
  const DiagnosisSearchResult({required this.items});

  factory DiagnosisSearchResult.fromJson(Map<String, Object?> json) =>
      _$DiagnosisSearchResultFromJson(json);

  final List<DiagnosisSearchItem> items;

  Map<String, Object?> toJson() => _$DiagnosisSearchResultToJson(this);
}
