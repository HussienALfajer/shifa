// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'tooth_record_ended.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ToothRecordEnded _$ToothRecordEndedFromJson(Map<String, dynamic> json) =>
    ToothRecordEnded(
      byName: json['byName'] as String?,
      byRecordId: json['byRecordId'] as String?,
      how: $enumDecode(_$ToothEndKindEnumMap, json['how']),
      onValue: json['on'] as String,
      reason: json['reason'] as String?,
    );

Map<String, dynamic> _$ToothRecordEndedToJson(ToothRecordEnded instance) =>
    <String, dynamic>{
      'byName': instance.byName,
      'byRecordId': instance.byRecordId,
      'how': instance.how,
      'on': instance.onValue,
      'reason': instance.reason,
    };

const _$ToothEndKindEnumMap = {
  ToothEndKind.replaced: 'replaced',
  ToothEndKind.done: 'done',
  ToothEndKind.wrong: 'wrong',
  ToothEndKind.undone: 'undone',
};
