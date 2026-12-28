// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'tooth_event_end.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ToothEventEnd _$ToothEventEndFromJson(Map<String, dynamic> json) =>
    ToothEventEnd(
      byRecordId: json['byRecordId'] as String?,
      how: $enumDecode(_$ToothEndKindEnumMap, json['how']),
      reason: json['reason'] as String?,
      surfaces: (json['surfaces'] as List<dynamic>?)
          ?.map((e) => $enumDecode(_$ToothSurfaceEnumMap, e))
          .toList(),
    );

Map<String, dynamic> _$ToothEventEndToJson(ToothEventEnd instance) =>
    <String, dynamic>{
      'byRecordId': instance.byRecordId,
      'how': instance.how,
      'reason': instance.reason,
      'surfaces': instance.surfaces,
    };

const _$ToothEndKindEnumMap = {
  ToothEndKind.replaced: 'replaced',
  ToothEndKind.done: 'done',
  ToothEndKind.wrong: 'wrong',
  ToothEndKind.undone: 'undone',
};

const _$ToothSurfaceEnumMap = {
  ToothSurface.m: 'M',
  ToothSurface.o: 'O',
  ToothSurface.d: 'D',
  ToothSurface.b: 'B',
  ToothSurface.l: 'L',
  ToothSurface.v: 'V',
};
