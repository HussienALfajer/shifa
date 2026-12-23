// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'platform_rx_templates.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlatformRxTemplates _$PlatformRxTemplatesFromJson(Map<String, dynamic> json) =>
    PlatformRxTemplates(
      items: (json['items'] as List<dynamic>)
          .map((e) => PlatformRxTemplate.fromJson(e as Map<String, dynamic>))
          .toList(),
      listState: PlatformListState.fromJson(
        json['listState'] as Map<String, dynamic>,
      ),
    );

Map<String, dynamic> _$PlatformRxTemplatesToJson(
  PlatformRxTemplates instance,
) => <String, dynamic>{
  'items': instance.items,
  'listState': instance.listState,
};
