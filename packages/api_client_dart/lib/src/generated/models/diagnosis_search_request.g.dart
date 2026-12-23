// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'diagnosis_search_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DiagnosisSearchRequest _$DiagnosisSearchRequestFromJson(
  Map<String, dynamic> json,
) => DiagnosisSearchRequest(
  query: json['query'] as String,
  visitId: json['visitId'] as String?,
  limit: (json['limit'] as num?)?.toInt() ?? 20,
);

Map<String, dynamic> _$DiagnosisSearchRequestToJson(
  DiagnosisSearchRequest instance,
) => <String, dynamic>{
  'limit': instance.limit,
  'query': instance.query,
  'visitId': ?instance.visitId,
};
