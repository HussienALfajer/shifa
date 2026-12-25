// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'file_opening.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

FileOpening _$FileOpeningFromJson(Map<String, dynamic> json) => FileOpening(
  clinicName: json['clinicName'] as String,
  day: json['day'] as String,
  role: $enumDecode(_$OpeningRoleEnumMap, json['role']),
);

Map<String, dynamic> _$FileOpeningToJson(FileOpening instance) =>
    <String, dynamic>{
      'clinicName': instance.clinicName,
      'day': instance.day,
      'role': instance.role,
    };

const _$OpeningRoleEnumMap = {
  OpeningRole.doctor: 'doctor',
  OpeningRole.assistant: 'assistant',
  OpeningRole.reception: 'reception',
  OpeningRole.owner: 'owner',
  OpeningRole.accountant: 'accountant',
  OpeningRole.support: 'support',
};
