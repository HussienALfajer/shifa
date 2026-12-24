// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'save_report_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SaveReportRequest _$SaveReportRequestFromJson(Map<String, dynamic> json) =>
    SaveReportRequest(
      answers: (json['answers'] as List<dynamic>)
          .map((e) => ReportAnswerInput.fromJson(e as Map<String, dynamic>))
          .toList(),
      expectVersion: (json['expectVersion'] as num).toInt(),
    );

Map<String, dynamic> _$SaveReportRequestToJson(SaveReportRequest instance) =>
    <String, dynamic>{
      'answers': instance.answers,
      'expectVersion': instance.expectVersion,
    };
