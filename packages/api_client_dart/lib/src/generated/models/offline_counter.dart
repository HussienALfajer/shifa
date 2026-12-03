// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'offline_counter.g.dart';

@JsonSerializable()
class OfflineCounter {
  const OfflineCounter({
    required this.memberId,
    required this.nextTicketNumber,
    required this.queueId,
  });

  factory OfflineCounter.fromJson(Map<String, Object?> json) =>
      _$OfflineCounterFromJson(json);

  final String memberId;
  final int nextTicketNumber;
  final String queueId;

  Map<String, Object?> toJson() => _$OfflineCounterToJson(this);
}
