// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'hold.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Hold _$HoldFromJson(Map<String, dynamic> json) => Hold(
  expectedAt: json['expectedAt'] == null
      ? null
      : DateTime.parse(json['expectedAt'] as String),
  extendable: json['extendable'] as bool,
  id: json['id'] as String,
  kind: $enumDecode(_$HoldKindEnumMap, json['kind']),
  nearest: (json['nearest'] as List<dynamic>)
      .map((e) => NextFree.fromJson(e as Map<String, dynamic>))
      .toList(),
  number: (json['number'] as num?)?.toInt(),
  startsAt: json['startsAt'] == null
      ? null
      : DateTime.parse(json['startsAt'] as String),
  state: $enumDecode(_$HoldStateEnumMap, json['state']),
  until: DateTime.parse(json['until'] as String),
);

Map<String, dynamic> _$HoldToJson(Hold instance) => <String, dynamic>{
  'expectedAt': instance.expectedAt?.toIso8601String(),
  'extendable': instance.extendable,
  'id': instance.id,
  'kind': instance.kind,
  'nearest': instance.nearest,
  'number': instance.number,
  'startsAt': instance.startsAt?.toIso8601String(),
  'state': instance.state,
  'until': instance.until.toIso8601String(),
};

const _$HoldKindEnumMap = {HoldKind.slot: 'slot', HoldKind.queue: 'queue'};

const _$HoldStateEnumMap = {
  HoldState.held: 'held',
  HoldState.takenByClinic: 'taken_by_clinic',
  HoldState.ended: 'ended',
};
