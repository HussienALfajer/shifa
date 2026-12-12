// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'service_search_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ServiceSearchRequest _$ServiceSearchRequestFromJson(
  Map<String, dynamic> json,
) => ServiceSearchRequest(
  active: $enumDecodeNullable(_$ServiceActiveFilterEnumMap, json['active']),
  cursor: json['cursor'] as String?,
  limit: (json['limit'] as num?)?.toInt(),
  text: json['text'] as String?,
);

Map<String, dynamic> _$ServiceSearchRequestToJson(
  ServiceSearchRequest instance,
) => <String, dynamic>{
  'active': ?instance.active,
  'cursor': ?instance.cursor,
  'limit': ?instance.limit,
  'text': ?instance.text,
};

const _$ServiceActiveFilterEnumMap = {
  ServiceActiveFilter.all: 'all',
  ServiceActiveFilter.valueTrue: 'true',
  ServiceActiveFilter.valueFalse: 'false',
};
