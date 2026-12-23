// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'resolve_problem_request.g.dart';

@JsonSerializable()
class ResolveProblemRequest {
  const ResolveProblemRequest({
    required this.expectVersion,
    required this.onValue,
    this.note,
  });

  factory ResolveProblemRequest.fromJson(Map<String, Object?> json) =>
      _$ResolveProblemRequestFromJson(json);

  final int expectVersion;
  @JsonKey(includeIfNull: false)
  final String? note;

  /// The name has been replaced because it contains a keyword. Original name: `on`.
  @JsonKey(name: 'on')
  final DateTime onValue;

  Map<String, Object?> toJson() => _$ResolveProblemRequestToJson(this);
}
