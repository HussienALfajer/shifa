// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinical_list_items.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicalListItems _$ClinicalListItemsFromJson(Map<String, dynamic> json) =>
    ClinicalListItems(
      items: (json['items'] as List<dynamic>)
          .map((e) => ClinicalListItem.fromJson(e as Map<String, dynamic>))
          .toList(),
      next: (json['next'] as num?)?.toInt(),
    );

Map<String, dynamic> _$ClinicalListItemsToJson(ClinicalListItems instance) =>
    <String, dynamic>{'items': instance.items, 'next': instance.next};
