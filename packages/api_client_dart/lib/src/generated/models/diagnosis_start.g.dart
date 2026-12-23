// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'diagnosis_start.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DiagnosisStart _$DiagnosisStartFromJson(Map<String, dynamic> json) =>
    DiagnosisStart(
      favourites: (json['favourites'] as List<dynamic>)
          .map((e) => FavouriteDiagnosis.fromJson(e as Map<String, dynamic>))
          .toList(),
      list: DiagnosisListState.fromJson(json['list'] as Map<String, dynamic>),
      problems: (json['problems'] as List<dynamic>)
          .map((e) => Problem.fromJson(e as Map<String, dynamic>))
          .toList(),
      recent: (json['recent'] as List<dynamic>)
          .map((e) => NamedDiagnosis.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$DiagnosisStartToJson(DiagnosisStart instance) =>
    <String, dynamic>{
      'favourites': instance.favourites,
      'list': instance.list,
      'problems': instance.problems,
      'recent': instance.recent,
    };
