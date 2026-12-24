// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'save_online_rule_request.g.dart';

@JsonSerializable()
class SaveOnlineRuleRequest {
  const SaveOnlineRuleRequest({
    required this.approval,
    required this.commandId,
    required this.daysAhead,
    required this.deadlineHours,
    required this.expectVersion,
    required this.maxPerShift,
    required this.noticeHours,
    required this.onValue,
    required this.typeIds,
  });

  factory SaveOnlineRuleRequest.fromJson(Map<String, Object?> json) =>
      _$SaveOnlineRuleRequestFromJson(json);

  final bool approval;
  final String commandId;
  final int daysAhead;
  final int deadlineHours;
  final int expectVersion;
  @JsonKey(includeIfNull: true)
  final int? maxPerShift;
  final int noticeHours;

  /// The name has been replaced because it contains a keyword. Original name: `on`.
  @JsonKey(name: 'on')
  final bool onValue;
  final List<String> typeIds;

  Map<String, Object?> toJson() => _$SaveOnlineRuleRequestToJson(this);
}
