// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'screen_call.g.dart';

@JsonSerializable()
class ScreenCall {
  const ScreenCall({
    required this.at,
    required this.callId,
    required this.label,
    required this.phraseKey,
    required this.recall,
    required this.reported,
    required this.ticketNumber,
    required this.undone,
  });

  factory ScreenCall.fromJson(Map<String, Object?> json) =>
      _$ScreenCallFromJson(json);

  final DateTime at;
  final String callId;
  final String label;
  @JsonKey(includeIfNull: true)
  final String? phraseKey;
  final bool recall;
  final bool reported;
  final int ticketNumber;
  final bool undone;

  Map<String, Object?> toJson() => _$ScreenCallToJson(this);
}
