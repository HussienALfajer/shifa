// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'document_template.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DocumentTemplate _$DocumentTemplateFromJson(Map<String, dynamic> json) =>
    DocumentTemplate(
      url: json['url'] as String,
      version: (json['version'] as num).toInt(),
    );

Map<String, dynamic> _$DocumentTemplateToJson(DocumentTemplate instance) =>
    <String, dynamic>{'url': instance.url, 'version': instance.version};
