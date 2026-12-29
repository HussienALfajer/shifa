// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'ready_treatment.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReadyTreatment _$ReadyTreatmentFromJson(Map<String, dynamic> json) =>
    ReadyTreatment(
      dental: ServiceDental.fromJson(json['dental'] as Map<String, dynamic>),
      group: $enumDecode(_$ReadyGroupEnumMap, json['group']),
      key: json['key'] as String,
      name: json['name'] as String,
      taken: json['taken'] as bool,
    );

Map<String, dynamic> _$ReadyTreatmentToJson(ReadyTreatment instance) =>
    <String, dynamic>{
      'dental': instance.dental,
      'group': instance.group,
      'key': instance.key,
      'name': instance.name,
      'taken': instance.taken,
    };

const _$ReadyGroupEnumMap = {
  ReadyGroup.fillings: 'fillings',
  ReadyGroup.roots: 'roots',
  ReadyGroup.crowns: 'crowns',
  ReadyGroup.dentures: 'dentures',
  ReadyGroup.cosmetic: 'cosmetic',
  ReadyGroup.surgery: 'surgery',
  ReadyGroup.implants: 'implants',
  ReadyGroup.gums: 'gums',
  ReadyGroup.children: 'children',
  ReadyGroup.orthodontics: 'orthodontics',
  ReadyGroup.xray: 'xray',
  ReadyGroup.other: 'other',
};
