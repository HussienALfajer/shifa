// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'screen_voice_report.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ScreenVoiceReport _$ScreenVoiceReportFromJson(Map<String, dynamic> json) =>
    ScreenVoiceReport(
      results: (json['results'] as List<dynamic>)
          .map((e) => CallReport.fromJson(e as Map<String, dynamic>))
          .toList(),
      sound: SoundReport.fromJson(json['sound'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$ScreenVoiceReportToJson(ScreenVoiceReport instance) =>
    <String, dynamic>{'results': instance.results, 'sound': instance.sound};
