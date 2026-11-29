// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'patient_search_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PatientSearchRequest _$PatientSearchRequestFromJson(
  Map<String, dynamic> json,
) => PatientSearchRequest(
  term: json['term'] as String,
  excludeId: json['excludeId'] as String?,
  forMerge: json['forMerge'] as bool?,
  includeArchived: json['includeArchived'] as bool?,
);

Map<String, dynamic> _$PatientSearchRequestToJson(
  PatientSearchRequest instance,
) => <String, dynamic>{
  'excludeId': ?instance.excludeId,
  'forMerge': ?instance.forMerge,
  'includeArchived': ?instance.includeArchived,
  'term': instance.term,
};
