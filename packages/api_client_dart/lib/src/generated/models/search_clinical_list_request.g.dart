// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'search_clinical_list_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SearchClinicalListRequest _$SearchClinicalListRequestFromJson(
  Map<String, dynamic> json,
) => SearchClinicalListRequest(
  cursor: (json['cursor'] as num?)?.toInt(),
  group: json['group'] as String?,
  query: json['query'] as String?,
  special: json['special'] as bool,
);

Map<String, dynamic> _$SearchClinicalListRequestToJson(
  SearchClinicalListRequest instance,
) => <String, dynamic>{
  'cursor': instance.cursor,
  'group': instance.group,
  'query': instance.query,
  'special': instance.special,
};
