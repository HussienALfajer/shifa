// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'screen_column.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ScreenColumn _$ScreenColumnFromJson(Map<String, dynamic> json) => ScreenColumn(
  delayMinutes: (json['delayMinutes'] as num?)?.toInt(),
  doctorName: json['doctorName'] as String?,
  label: json['label'] as String,
  next: (json['next'] as List<dynamic>).map((e) => (e as num).toInt()).toList(),
  nowNumber: (json['nowNumber'] as num?)?.toInt(),
  startsAt: json['startsAt'] == null
      ? null
      : DateTime.parse(json['startsAt'] as String),
  state: $enumDecode(_$ScreenColumnStateEnumMap, json['state']),
  waitingCount: (json['waitingCount'] as num).toInt(),
);

Map<String, dynamic> _$ScreenColumnToJson(ScreenColumn instance) =>
    <String, dynamic>{
      'delayMinutes': instance.delayMinutes,
      'doctorName': instance.doctorName,
      'label': instance.label,
      'next': instance.next,
      'nowNumber': instance.nowNumber,
      'startsAt': instance.startsAt?.toIso8601String(),
      'state': instance.state,
      'waitingCount': instance.waitingCount,
    };

const _$ScreenColumnStateEnumMap = {
  ScreenColumnState.before: 'before',
  ScreenColumnState.live: 'live',
  ScreenColumnState.ended: 'ended',
};
