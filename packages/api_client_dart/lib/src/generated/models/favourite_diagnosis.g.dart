// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'favourite_diagnosis.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

FavouriteDiagnosis _$FavouriteDiagnosisFromJson(Map<String, dynamic> json) =>
    FavouriteDiagnosis(
      id: json['id'] as String,
      kind: $enumDecode(_$DiagnosisKindEnumMap, json['kind']),
      list: json['list'] == null
          ? null
          : DiagnosisListItem.fromJson(json['list'] as Map<String, dynamic>),
      text: json['text'] as String?,
    );

Map<String, dynamic> _$FavouriteDiagnosisToJson(FavouriteDiagnosis instance) =>
    <String, dynamic>{
      'id': instance.id,
      'kind': instance.kind,
      'list': instance.list,
      'text': instance.text,
    };

const _$DiagnosisKindEnumMap = {
  DiagnosisKind.list: 'list',
  DiagnosisKind.freeText: 'free_text',
};
