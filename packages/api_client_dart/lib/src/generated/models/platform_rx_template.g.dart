// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'platform_rx_template.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlatformRxTemplate _$PlatformRxTemplateFromJson(Map<String, dynamic> json) =>
    PlatformRxTemplate(
      id: json['id'] as String,
      lines: (json['lines'] as List<dynamic>)
          .map((e) => RxTemplateLine.fromJson(e as Map<String, dynamic>))
          .toList(),
      nameAr: json['nameAr'] as String,
    );

Map<String, dynamic> _$PlatformRxTemplateToJson(PlatformRxTemplate instance) =>
    <String, dynamic>{
      'id': instance.id,
      'lines': instance.lines,
      'nameAr': instance.nameAr,
    };
