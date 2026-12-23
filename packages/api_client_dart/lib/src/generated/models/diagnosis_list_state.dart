// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'diagnosis_list_visibility.dart';

part 'diagnosis_list_state.g.dart';

@JsonSerializable()
class DiagnosisListState {
  const DiagnosisListState({
    required this.reviewedByName,
    required this.reviewedOn,
    required this.state,
    required this.version,
  });

  factory DiagnosisListState.fromJson(Map<String, Object?> json) =>
      _$DiagnosisListStateFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? reviewedByName;
  @JsonKey(includeIfNull: true)
  final DateTime? reviewedOn;
  final DiagnosisListVisibility state;
  @JsonKey(includeIfNull: true)
  final String? version;

  Map<String, Object?> toJson() => _$DiagnosisListStateToJson(this);
}
