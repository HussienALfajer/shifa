// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'diagnosis_search_result.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DiagnosisSearchResult _$DiagnosisSearchResultFromJson(
  Map<String, dynamic> json,
) => DiagnosisSearchResult(
  items: (json['items'] as List<dynamic>)
      .map((e) => DiagnosisSearchItem.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$DiagnosisSearchResultToJson(
  DiagnosisSearchResult instance,
) => <String, dynamic>{'items': instance.items};
