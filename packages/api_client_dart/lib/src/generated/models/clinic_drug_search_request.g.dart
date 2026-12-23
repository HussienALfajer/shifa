// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinic_drug_search_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicDrugSearchRequest _$ClinicDrugSearchRequestFromJson(
  Map<String, dynamic> json,
) => ClinicDrugSearchRequest(
  cursor: json['cursor'] as String?,
  query: json['query'] as String?,
  state: $enumDecode(_$ClinicDrugStateEnumMap, json['state']),
);

Map<String, dynamic> _$ClinicDrugSearchRequestToJson(
  ClinicDrugSearchRequest instance,
) => <String, dynamic>{
  'cursor': instance.cursor,
  'query': instance.query,
  'state': instance.state,
};

const _$ClinicDrugStateEnumMap = {
  ClinicDrugState.active: 'active',
  ClinicDrugState.archived: 'archived',
};
