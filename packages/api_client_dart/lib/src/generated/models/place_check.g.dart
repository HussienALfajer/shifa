// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'place_check.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlaceCheck _$PlaceCheckFromJson(Map<String, dynamic> json) => PlaceCheck(
  note: json['note'] as String?,
  state: $enumDecode(_$PlaceCheckStateEnumMap, json['state']),
);

Map<String, dynamic> _$PlaceCheckToJson(PlaceCheck instance) =>
    <String, dynamic>{'note': instance.note, 'state': instance.state};

const _$PlaceCheckStateEnumMap = {
  PlaceCheckState.waiting: 'waiting',
  PlaceCheckState.checked: 'checked',
  PlaceCheckState.returned: 'returned',
};
