// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'frozen_licence.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

FrozenLicence _$FrozenLicenceFromJson(Map<String, dynamic> json) =>
    FrozenLicence(
      kind: $enumDecode(_$LicenceKindEnumMap, json['kind']),
      number: json['number'] as String,
    );

Map<String, dynamic> _$FrozenLicenceToJson(FrozenLicence instance) =>
    <String, dynamic>{'kind': instance.kind, 'number': instance.number};

const _$LicenceKindEnumMap = {
  LicenceKind.licence: 'licence',
  LicenceKind.syndicate: 'syndicate',
};
