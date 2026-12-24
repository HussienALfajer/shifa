// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'verification_counts.dart';
import 'verification_item.dart';

part 'verification_queue.g.dart';

@JsonSerializable()
class VerificationQueue {
  const VerificationQueue({
    required this.counts,
    required this.items,
    required this.next,
  });

  factory VerificationQueue.fromJson(Map<String, Object?> json) =>
      _$VerificationQueueFromJson(json);

  final VerificationCounts counts;
  final List<VerificationItem> items;
  @JsonKey(includeIfNull: true)
  final String? next;

  Map<String, Object?> toJson() => _$VerificationQueueToJson(this);
}
