// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'report_template.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReportTemplate _$ReportTemplateFromJson(Map<String, dynamic> json) =>
    ReportTemplate(
      url: json['url'] as String,
      version: (json['version'] as num).toInt(),
    );

Map<String, dynamic> _$ReportTemplateToJson(ReportTemplate instance) =>
    <String, dynamic>{'url': instance.url, 'version': instance.version};
