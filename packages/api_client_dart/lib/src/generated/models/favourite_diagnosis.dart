// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'diagnosis_kind.dart';
import 'diagnosis_list_item.dart';

part 'favourite_diagnosis.g.dart';

@JsonSerializable()
class FavouriteDiagnosis {
  const FavouriteDiagnosis({
    required this.id,
    required this.kind,
    required this.list,
    required this.text,
  });

  factory FavouriteDiagnosis.fromJson(Map<String, Object?> json) =>
      _$FavouriteDiagnosisFromJson(json);

  final String id;
  final DiagnosisKind kind;
  @JsonKey(includeIfNull: true)
  final DiagnosisListItem? list;
  @JsonKey(includeIfNull: true)
  final String? text;

  Map<String, Object?> toJson() => _$FavouriteDiagnosisToJson(this);
}
