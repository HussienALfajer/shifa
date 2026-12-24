// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'call_confirm_state.dart';
import 'call_log_kind.dart';
import 'call_result.dart';

part 'call_log_item.g.dart';

@JsonSerializable()
class CallLogItem {
  const CallLogItem({
    required this.at,
    required this.callId,
    required this.calledBy,
    required this.destination,
    required this.doctorName,
    required this.kind,
    required this.results,
    required this.state,
    required this.ticketNumber,
    required this.undone,
  });

  factory CallLogItem.fromJson(Map<String, Object?> json) =>
      _$CallLogItemFromJson(json);

  final DateTime at;
  final String callId;
  @JsonKey(includeIfNull: true)
  final String? calledBy;
  final String destination;
  final String doctorName;
  final CallLogKind kind;
  final List<CallResult> results;
  final CallConfirmState state;
  final int ticketNumber;
  final bool undone;

  Map<String, Object?> toJson() => _$CallLogItemToJson(this);
}
