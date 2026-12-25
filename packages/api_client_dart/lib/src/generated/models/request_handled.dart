// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'request_outcome.dart';

part 'request_handled.g.dart';

@JsonSerializable()
class RequestHandled {
  const RequestHandled({
    required this.at,
    required this.byName,
    required this.outcome,
  });

  factory RequestHandled.fromJson(Map<String, Object?> json) =>
      _$RequestHandledFromJson(json);

  final DateTime at;
  @JsonKey(includeIfNull: true)
  final String? byName;
  final RequestOutcome outcome;

  Map<String, Object?> toJson() => _$RequestHandledToJson(this);
}
