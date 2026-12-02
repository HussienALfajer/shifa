// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'queue_call.dart';
import 'queue_card.dart';

part 'queue_recall_result.g.dart';

@JsonSerializable()
class QueueRecallResult {
  const QueueRecallResult({required this.call, required this.card});

  factory QueueRecallResult.fromJson(Map<String, Object?> json) =>
      _$QueueRecallResultFromJson(json);

  final QueueCall call;
  final QueueCard card;

  Map<String, Object?> toJson() => _$QueueRecallResultToJson(this);
}
