// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'screen_call.dart';
import 'screen_check_in.dart';
import 'screen_column.dart';
import 'screen_next_shift.dart';
import 'screen_voice.dart';

part 'screen_state.g.dart';

@JsonSerializable()
class ScreenState {
  const ScreenState({
    required this.branchName,
    required this.checkIn,
    required this.clinicName,
    required this.columns,
    required this.lastCalls,
    required this.nextShift,
    required this.now,
    required this.timeZone,
    required this.voice,
  });

  factory ScreenState.fromJson(Map<String, Object?> json) =>
      _$ScreenStateFromJson(json);

  final String branchName;
  @JsonKey(includeIfNull: true)
  final ScreenCheckIn? checkIn;
  final String clinicName;
  final List<ScreenColumn> columns;
  final List<ScreenCall> lastCalls;
  @JsonKey(includeIfNull: true)
  final ScreenNextShift? nextShift;
  final DateTime now;
  final String timeZone;
  @JsonKey(includeIfNull: true)
  final ScreenVoice? voice;

  Map<String, Object?> toJson() => _$ScreenStateToJson(this);
}
