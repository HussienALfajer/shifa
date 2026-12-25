// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'screen_state.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ScreenState _$ScreenStateFromJson(Map<String, dynamic> json) => ScreenState(
  branchName: json['branchName'] as String,
  checkIn: json['checkIn'] == null
      ? null
      : ScreenCheckIn.fromJson(json['checkIn'] as Map<String, dynamic>),
  clinicName: json['clinicName'] as String,
  columns: (json['columns'] as List<dynamic>)
      .map((e) => ScreenColumn.fromJson(e as Map<String, dynamic>))
      .toList(),
  lastCalls: (json['lastCalls'] as List<dynamic>)
      .map((e) => ScreenCall.fromJson(e as Map<String, dynamic>))
      .toList(),
  nextShift: json['nextShift'] == null
      ? null
      : ScreenNextShift.fromJson(json['nextShift'] as Map<String, dynamic>),
  now: DateTime.parse(json['now'] as String),
  timeZone: json['timeZone'] as String,
  voice: json['voice'] == null
      ? null
      : ScreenVoice.fromJson(json['voice'] as Map<String, dynamic>),
);

Map<String, dynamic> _$ScreenStateToJson(ScreenState instance) =>
    <String, dynamic>{
      'branchName': instance.branchName,
      'checkIn': instance.checkIn,
      'clinicName': instance.clinicName,
      'columns': instance.columns,
      'lastCalls': instance.lastCalls,
      'nextShift': instance.nextShift,
      'now': instance.now.toIso8601String(),
      'timeZone': instance.timeZone,
      'voice': instance.voice,
    };
