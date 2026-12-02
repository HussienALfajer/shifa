// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'queue_card.dart';

part 'queue_delay_result.g.dart';

@JsonSerializable()
class QueueDelayResult {
  const QueueDelayResult({required this.affectedCount, required this.card});

  factory QueueDelayResult.fromJson(Map<String, Object?> json) =>
      _$QueueDelayResultFromJson(json);

  final int affectedCount;
  final QueueCard card;

  Map<String, Object?> toJson() => _$QueueDelayResultToJson(this);
}
