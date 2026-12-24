// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'window_voice_report.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

WindowVoiceReport _$WindowVoiceReportFromJson(Map<String, dynamic> json) =>
    WindowVoiceReport(
      branchId: json['branchId'] as String,
      results: (json['results'] as List<dynamic>)
          .map((e) => CallReport.fromJson(e as Map<String, dynamic>))
          .toList(),
      sound: SoundReport.fromJson(json['sound'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$WindowVoiceReportToJson(WindowVoiceReport instance) =>
    <String, dynamic>{
      'branchId': instance.branchId,
      'results': instance.results,
      'sound': instance.sound,
    };
