// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'clinical_list_enabling.dart';
import 'clinical_list_review.dart';
import 'clinical_list_source.dart';
import 'clinical_list_version_state.dart';

part 'clinical_list_version.g.dart';

@JsonSerializable()
class ClinicalListVersion {
  const ClinicalListVersion({
    required this.codeSystem,
    required this.count,
    required this.enabled,
    required this.review,
    required this.reviews,
    required this.source,
    required this.state,
    required this.version,
  });

  factory ClinicalListVersion.fromJson(Map<String, Object?> json) =>
      _$ClinicalListVersionFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? codeSystem;
  final int count;
  @JsonKey(includeIfNull: true)
  final ClinicalListEnabling? enabled;
  @JsonKey(includeIfNull: true)
  final ClinicalListReview? review;
  final List<ClinicalListReview> reviews;
  final ClinicalListSource source;
  final ClinicalListVersionState state;
  final String version;

  Map<String, Object?> toJson() => _$ClinicalListVersionToJson(this);
}
