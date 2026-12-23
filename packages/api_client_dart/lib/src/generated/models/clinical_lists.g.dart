// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinical_lists.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicalLists _$ClinicalListsFromJson(Map<String, dynamic> json) =>
    ClinicalLists(
      lists: (json['lists'] as List<dynamic>)
          .map((e) => ClinicalList.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$ClinicalListsToJson(ClinicalLists instance) =>
    <String, dynamic>{'lists': instance.lists};
