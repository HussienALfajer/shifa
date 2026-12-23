// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinical_list_versions.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicalListVersions _$ClinicalListVersionsFromJson(
  Map<String, dynamic> json,
) => ClinicalListVersions(
  list: ClinicalList.fromJson(json['list'] as Map<String, dynamic>),
  versions: (json['versions'] as List<dynamic>)
      .map((e) => ClinicalListVersion.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$ClinicalListVersionsToJson(
  ClinicalListVersions instance,
) => <String, dynamic>{'list': instance.list, 'versions': instance.versions};
