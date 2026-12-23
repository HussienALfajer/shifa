// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'diagnosis_search_item.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DiagnosisSearchItem _$DiagnosisSearchItemFromJson(Map<String, dynamic> json) =>
    DiagnosisSearchItem(
      code: json['code'] as String,
      codeSystem: json['codeSystem'] as String,
      codeVersion: json['codeVersion'] as String,
      favourite: json['favourite'] as bool,
      inVisit: json['inVisit'] as bool,
      lateral: json['lateral'] as bool,
      listVersion: json['listVersion'] as String,
      match: (json['match'] as List<dynamic>)
          .map((e) => DiagnosisMatch.fromJson(e as Map<String, dynamic>))
          .toList(),
      nameAr: json['nameAr'] as String,
      nameEn: json['nameEn'] as String,
    );

Map<String, dynamic> _$DiagnosisSearchItemToJson(
  DiagnosisSearchItem instance,
) => <String, dynamic>{
  'code': instance.code,
  'codeSystem': instance.codeSystem,
  'codeVersion': instance.codeVersion,
  'favourite': instance.favourite,
  'inVisit': instance.inVisit,
  'lateral': instance.lateral,
  'listVersion': instance.listVersion,
  'match': instance.match,
  'nameAr': instance.nameAr,
  'nameEn': instance.nameEn,
};
