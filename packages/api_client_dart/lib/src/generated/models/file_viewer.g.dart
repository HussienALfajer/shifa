// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'file_viewer.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

FileViewer _$FileViewerFromJson(Map<String, dynamic> json) => FileViewer(
  clinics: (json['clinics'] as List<dynamic>).map((e) => e as String).toList(),
  id: json['id'] as String,
  name: json['name'] as String?,
  relation: $enumDecode(_$PersonRelationEnumMap, json['relation']),
  since: DateTime.parse(json['since'] as String),
  way: $enumDecode(_$ConsentWayEnumMap, json['way']),
);

Map<String, dynamic> _$FileViewerToJson(FileViewer instance) =>
    <String, dynamic>{
      'clinics': instance.clinics,
      'id': instance.id,
      'name': instance.name,
      'relation': instance.relation,
      'since': instance.since.toIso8601String(),
      'way': instance.way,
    };

const _$PersonRelationEnumMap = {
  PersonRelation.self: 'self',
  PersonRelation.child: 'child',
  PersonRelation.parent: 'parent',
  PersonRelation.spouse: 'spouse',
  PersonRelation.sibling: 'sibling',
  PersonRelation.other: 'other',
};

const _$ConsentWayEnumMap = {
  ConsentWay.inPerson: 'in_person',
  ConsentWay.ownPhone: 'own_phone',
};
