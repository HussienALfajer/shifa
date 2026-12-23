// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'diagnosis_list_state.dart';
import 'favourite_diagnosis.dart';
import 'named_diagnosis.dart';
import 'problem.dart';

part 'diagnosis_start.g.dart';

@JsonSerializable()
class DiagnosisStart {
  const DiagnosisStart({
    required this.favourites,
    required this.list,
    required this.problems,
    required this.recent,
  });

  factory DiagnosisStart.fromJson(Map<String, Object?> json) =>
      _$DiagnosisStartFromJson(json);

  final List<FavouriteDiagnosis> favourites;
  final DiagnosisListState list;
  final List<Problem> problems;
  final List<NamedDiagnosis> recent;

  Map<String, Object?> toJson() => _$DiagnosisStartToJson(this);
}
