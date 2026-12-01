// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'queue_ticket_label.dart';
import 'queue_ticket_width.dart';

part 'queue_branch_settings.g.dart';

@JsonSerializable()
class QueueBranchSettings {
  const QueueBranchSettings({
    required this.ticketLabel,
    required this.ticketWidth,
  });

  factory QueueBranchSettings.fromJson(Map<String, Object?> json) =>
      _$QueueBranchSettingsFromJson(json);

  final QueueTicketLabel ticketLabel;
  final QueueTicketWidth ticketWidth;

  Map<String, Object?> toJson() => _$QueueBranchSettingsToJson(this);
}
