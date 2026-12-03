// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'public_queue_state.dart';

part 'public_queue_status.g.dart';

@JsonSerializable()
class PublicQueueStatus {
  const PublicQueueStatus({
    required this.ahead,
    required this.branchName,
    required this.clinicName,
    required this.clinicPhone,
    required this.delayMinutes,
    required this.expectedAt,
    required this.label,
    required this.nowNumber,
    required this.provisionalOrigin,
    required this.refreshSeconds,
    required this.state,
    required this.ticketNumber,
  });

  factory PublicQueueStatus.fromJson(Map<String, Object?> json) =>
      _$PublicQueueStatusFromJson(json);

  @JsonKey(includeIfNull: true)
  final int? ahead;
  final String branchName;
  final String clinicName;
  @JsonKey(includeIfNull: true)
  final String? clinicPhone;
  @JsonKey(includeIfNull: true)
  final int? delayMinutes;
  @JsonKey(includeIfNull: true)
  final DateTime? expectedAt;
  final String label;
  @JsonKey(includeIfNull: true)
  final int? nowNumber;
  final bool provisionalOrigin;
  final int refreshSeconds;
  final PublicQueueState state;
  final int ticketNumber;

  Map<String, Object?> toJson() => _$PublicQueueStatusToJson(this);
}
