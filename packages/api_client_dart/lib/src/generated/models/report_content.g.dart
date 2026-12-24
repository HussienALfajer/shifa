// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'report_content.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReportContent _$ReportContentFromJson(Map<String, dynamic> json) =>
    ReportContent(
      answers: (json['answers'] as List<dynamic>)
          .map((e) => ReportAnswer.fromJson(e as Map<String, dynamic>))
          .toList(),
      leave: json['leave'] == null
          ? null
          : LeaveSpan.fromJson(json['leave'] as Map<String, dynamic>),
      ownVisit: json['ownVisit'] as bool,
      template: ReportTemplate.fromJson(
        json['template'] as Map<String, dynamic>,
      ),
      visitDay: json['visitDay'] as String?,
    );

Map<String, dynamic> _$ReportContentToJson(ReportContent instance) =>
    <String, dynamic>{
      'answers': instance.answers,
      'leave': instance.leave,
      'ownVisit': instance.ownVisit,
      'template': instance.template,
      'visitDay': instance.visitDay,
    };
