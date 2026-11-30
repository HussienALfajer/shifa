// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'starter_set_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StarterSetRequest _$StarterSetRequestFromJson(Map<String, dynamic> json) =>
    StarterSetRequest(setValue: $enumDecode(_$StarterSetEnumMap, json['set']));

Map<String, dynamic> _$StarterSetRequestToJson(StarterSetRequest instance) =>
    <String, dynamic>{'set': instance.setValue};

const _$StarterSetEnumMap = {
  StarterSet.general: 'general',
  StarterSet.dental: 'dental',
  StarterSet.orthopedics: 'orthopedics',
};
