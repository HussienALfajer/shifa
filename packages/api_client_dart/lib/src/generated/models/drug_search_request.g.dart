// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'drug_search_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DrugSearchRequest _$DrugSearchRequestFromJson(Map<String, dynamic> json) =>
    DrugSearchRequest(
      query: json['query'] as String,
      prescriptionId: json['prescriptionId'] as String?,
    );

Map<String, dynamic> _$DrugSearchRequestToJson(DrugSearchRequest instance) =>
    <String, dynamic>{
      'prescriptionId': ?instance.prescriptionId,
      'query': instance.query,
    };
