// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'sound_state.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SoundState _$SoundStateFromJson(Map<String, dynamic> json) => SoundState(
  packVersion: json['packVersion'] as String?,
  percent: (json['percent'] as num?)?.toInt(),
  silentSince: json['silentSince'] == null
      ? null
      : DateTime.parse(json['silentSince'] as String),
  state: $enumDecode(_$SoundStateNameEnumMap, json['state']),
  until: json['until'] == null ? null : DateTime.parse(json['until'] as String),
);

Map<String, dynamic> _$SoundStateToJson(SoundState instance) =>
    <String, dynamic>{
      'packVersion': instance.packVersion,
      'percent': instance.percent,
      'silentSince': instance.silentSince?.toIso8601String(),
      'state': instance.state,
      'until': instance.until?.toIso8601String(),
    };

const _$SoundStateNameEnumMap = {
  SoundStateName.valueOn: 'on',
  SoundStateName.blocked: 'blocked',
  SoundStateName.downloading: 'downloading',
  SoundStateName.quiet: 'quiet',
  SoundStateName.muted: 'muted',
  SoundStateName.showOnly: 'show_only',
  SoundStateName.off: 'off',
  SoundStateName.unknown: 'unknown',
};
