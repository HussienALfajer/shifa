// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'diagnosis_list_item.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DiagnosisListItem _$DiagnosisListItemFromJson(Map<String, dynamic> json) =>
    DiagnosisListItem(
      code: json['code'] as String,
      codeSystem: json['codeSystem'] as String,
      codeVersion: json['codeVersion'] as String,
      lateral: json['lateral'] as bool,
      listVersion: json['listVersion'] as String,
      nameAr: json['nameAr'] as String,
      nameEn: json['nameEn'] as String,
    );

Map<String, dynamic> _$DiagnosisListItemToJson(DiagnosisListItem instance) =>
    <String, dynamic>{
      'code': instance.code,
      'codeSystem': instance.codeSystem,
      'codeVersion': instance.codeVersion,
      'lateral': instance.lateral,
      'listVersion': instance.listVersion,
      'nameAr': instance.nameAr,
      'nameEn': instance.nameEn,
    };
