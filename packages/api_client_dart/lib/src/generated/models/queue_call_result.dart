// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'queue_call.dart';
import 'queue_card.dart';
import 'queue_entry.dart';

part 'queue_call_result.g.dart';

@JsonSerializable()
class QueueCallResult {
  const QueueCallResult({
    required this.call,
    required this.card,
    required this.done,
  });

  factory QueueCallResult.fromJson(Map<String, Object?> json) =>
      _$QueueCallResultFromJson(json);

  @JsonKey(includeIfNull: true)
  final QueueCall? call;
  final QueueCard card;
  @JsonKey(includeIfNull: true)
  final QueueEntry? done;

  Map<String, Object?> toJson() => _$QueueCallResultToJson(this);
}
