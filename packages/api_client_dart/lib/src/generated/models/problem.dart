// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'problem_diagnosis.dart';
import 'problem_resolution.dart';

part 'problem.g.dart';

@JsonSerializable()
class Problem {
  const Problem({
    required this.diagnosis,
    required this.fromVisitId,
    required this.id,
    required this.resolved,
    required this.since,
    required this.version,
  });

  factory Problem.fromJson(Map<String, Object?> json) =>
      _$ProblemFromJson(json);

  final ProblemDiagnosis diagnosis;
  final String fromVisitId;
  final String id;
  @JsonKey(includeIfNull: true)
  final ProblemResolution? resolved;
  final DateTime since;
  final int version;

  Map<String, Object?> toJson() => _$ProblemToJson(this);
}
