// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'problem_resolution.g.dart';

@JsonSerializable()
class ProblemResolution {
  const ProblemResolution({
    required this.byName,
    required this.note,
    required this.onValue,
  });

  factory ProblemResolution.fromJson(Map<String, Object?> json) =>
      _$ProblemResolutionFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? byName;
  @JsonKey(includeIfNull: true)
  final String? note;

  /// The name has been replaced because it contains a keyword. Original name: `on`.
  @JsonKey(name: 'on')
  final DateTime onValue;

  Map<String, Object?> toJson() => _$ProblemResolutionToJson(this);
}
