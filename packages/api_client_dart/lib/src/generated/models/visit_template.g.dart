// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'visit_template.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VisitTemplate _$VisitTemplateFromJson(Map<String, dynamic> json) =>
    VisitTemplate(
      url: json['url'] as String,
      version: (json['version'] as num).toInt(),
    );

Map<String, dynamic> _$VisitTemplateToJson(VisitTemplate instance) =>
    <String, dynamic>{'url': instance.url, 'version': instance.version};
