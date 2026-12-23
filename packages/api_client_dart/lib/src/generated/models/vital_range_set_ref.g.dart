// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'vital_range_set_ref.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VitalRangeSetRef _$VitalRangeSetRefFromJson(Map<String, dynamic> json) =>
    VitalRangeSetRef(
      source: $enumDecode(_$VitalRangeSetSourceEnumMap, json['source']),
      version: json['version'] as String,
    );

Map<String, dynamic> _$VitalRangeSetRefToJson(VitalRangeSetRef instance) =>
    <String, dynamic>{'source': instance.source, 'version': instance.version};

const _$VitalRangeSetSourceEnumMap = {
  VitalRangeSetSource.platform: 'platform',
  VitalRangeSetSource.clinic: 'clinic',
};
