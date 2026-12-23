// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinical_list_found.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicalListFound _$ClinicalListFoundFromJson(Map<String, dynamic> json) =>
    ClinicalListFound(
      count: (json['count'] as num).toInt(),
      groups: (json['groups'] as List<dynamic>)
          .map((e) => ClinicalListGroup.fromJson(e as Map<String, dynamic>))
          .toList(),
      items: (json['items'] as List<dynamic>)
          .map((e) => ClinicalListItem.fromJson(e as Map<String, dynamic>))
          .toList(),
      next: (json['next'] as num?)?.toInt(),
    );

Map<String, dynamic> _$ClinicalListFoundToJson(ClinicalListFound instance) =>
    <String, dynamic>{
      'count': instance.count,
      'groups': instance.groups,
      'items': instance.items,
      'next': instance.next,
    };
