// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'visit_service_choices.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VisitServiceChoices _$VisitServiceChoicesFromJson(Map<String, dynamic> json) =>
    VisitServiceChoices(
      frequentIds: (json['frequentIds'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
      items: (json['items'] as List<dynamic>)
          .map((e) => VisitServiceChoice.fromJson(e as Map<String, dynamic>))
          .toList(),
      typeServiceId: json['typeServiceId'] as String?,
    );

Map<String, dynamic> _$VisitServiceChoicesToJson(
  VisitServiceChoices instance,
) => <String, dynamic>{
  'frequentIds': instance.frequentIds,
  'items': instance.items,
  'typeServiceId': instance.typeServiceId,
};
