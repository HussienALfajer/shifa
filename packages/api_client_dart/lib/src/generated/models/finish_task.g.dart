// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'finish_task.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

FinishTask _$FinishTaskFromJson(Map<String, dynamic> json) => FinishTask(
  commandId: json['commandId'] as String,
  way: $enumDecode(_$TaskWayEnumMap, json['way']),
);

Map<String, dynamic> _$FinishTaskToJson(FinishTask instance) =>
    <String, dynamic>{'commandId': instance.commandId, 'way': instance.way};

const _$TaskWayEnumMap = {TaskWay.whatsapp: 'whatsapp', TaskWay.call: 'call'};
