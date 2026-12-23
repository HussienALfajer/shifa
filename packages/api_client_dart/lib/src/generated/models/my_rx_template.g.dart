// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'my_rx_template.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MyRxTemplate _$MyRxTemplateFromJson(Map<String, dynamic> json) => MyRxTemplate(
  id: json['id'] as String,
  lastUsedAt: json['lastUsedAt'] == null
      ? null
      : DateTime.parse(json['lastUsedAt'] as String),
  lines: (json['lines'] as List<dynamic>)
      .map((e) => RxLineContent.fromJson(e as Map<String, dynamic>))
      .toList(),
  name: json['name'] as String,
  useCount: (json['useCount'] as num).toInt(),
  version: (json['version'] as num).toInt(),
);

Map<String, dynamic> _$MyRxTemplateToJson(MyRxTemplate instance) =>
    <String, dynamic>{
      'id': instance.id,
      'lastUsedAt': instance.lastUsedAt?.toIso8601String(),
      'lines': instance.lines,
      'name': instance.name,
      'useCount': instance.useCount,
      'version': instance.version,
    };
