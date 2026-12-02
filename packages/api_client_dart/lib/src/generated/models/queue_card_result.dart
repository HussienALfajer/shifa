// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'queue_card.dart';

part 'queue_card_result.g.dart';

@JsonSerializable()
class QueueCardResult {
  const QueueCardResult({required this.card});

  factory QueueCardResult.fromJson(Map<String, Object?> json) =>
      _$QueueCardResultFromJson(json);

  final QueueCard card;

  Map<String, Object?> toJson() => _$QueueCardResultToJson(this);
}
