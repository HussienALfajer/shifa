// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'sound_report.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SoundReport _$SoundReportFromJson(Map<String, dynamic> json) => SoundReport(
  packVersion: json['packVersion'] as String?,
  percent: (json['percent'] as num?)?.toInt(),
  state: $enumDecode(_$SoundReportStateEnumMap, json['state']),
);

Map<String, dynamic> _$SoundReportToJson(SoundReport instance) =>
    <String, dynamic>{
      'packVersion': instance.packVersion,
      'percent': instance.percent,
      'state': instance.state,
    };

const _$SoundReportStateEnumMap = {
  SoundReportState.valueOn: 'on',
  SoundReportState.blocked: 'blocked',
  SoundReportState.downloading: 'downloading',
  SoundReportState.quiet: 'quiet',
  SoundReportState.muted: 'muted',
  SoundReportState.showOnly: 'show_only',
  SoundReportState.off: 'off',
};
