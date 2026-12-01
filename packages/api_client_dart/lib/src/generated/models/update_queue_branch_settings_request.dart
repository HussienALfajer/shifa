// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'queue_ticket_label.dart';
import 'queue_ticket_width.dart';

part 'update_queue_branch_settings_request.g.dart';

@JsonSerializable()
class UpdateQueueBranchSettingsRequest {
  const UpdateQueueBranchSettingsRequest({
    required this.expectedUpdatedAt,
    required this.ticketLabel,
    required this.ticketWidth,
  });

  factory UpdateQueueBranchSettingsRequest.fromJson(
    Map<String, Object?> json,
  ) => _$UpdateQueueBranchSettingsRequestFromJson(json);

  @JsonKey(includeIfNull: true)
  final DateTime? expectedUpdatedAt;
  final QueueTicketLabel ticketLabel;
  final QueueTicketWidth ticketWidth;

  Map<String, Object?> toJson() =>
      _$UpdateQueueBranchSettingsRequestToJson(this);
}
