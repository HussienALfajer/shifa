// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'reply_outcome.dart';

part 'reply_handled.g.dart';

@JsonSerializable()
class ReplyHandled {
  const ReplyHandled({
    required this.at,
    required this.byName,
    required this.outcome,
  });

  factory ReplyHandled.fromJson(Map<String, Object?> json) =>
      _$ReplyHandledFromJson(json);

  final DateTime at;
  @JsonKey(includeIfNull: true)
  final String? byName;
  final ReplyOutcome outcome;

  Map<String, Object?> toJson() => _$ReplyHandledToJson(this);
}
