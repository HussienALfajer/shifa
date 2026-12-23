// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'my_rx_templates.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MyRxTemplates _$MyRxTemplatesFromJson(Map<String, dynamic> json) =>
    MyRxTemplates(
      items: (json['items'] as List<dynamic>)
          .map((e) => MyRxTemplate.fromJson(e as Map<String, dynamic>))
          .toList(),
      limit: (json['limit'] as num).toInt(),
    );

Map<String, dynamic> _$MyRxTemplatesToJson(MyRxTemplates instance) =>
    <String, dynamic>{'items': instance.items, 'limit': instance.limit};
