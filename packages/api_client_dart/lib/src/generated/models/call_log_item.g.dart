// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'call_log_item.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CallLogItem _$CallLogItemFromJson(Map<String, dynamic> json) => CallLogItem(
  at: DateTime.parse(json['at'] as String),
  callId: json['callId'] as String,
  calledBy: json['calledBy'] as String?,
  destination: json['destination'] as String,
  doctorName: json['doctorName'] as String,
  kind: $enumDecode(_$CallLogKindEnumMap, json['kind']),
  results: (json['results'] as List<dynamic>)
      .map((e) => CallResult.fromJson(e as Map<String, dynamic>))
      .toList(),
  state: $enumDecode(_$CallConfirmStateEnumMap, json['state']),
  ticketNumber: (json['ticketNumber'] as num).toInt(),
  undone: json['undone'] as bool,
);

Map<String, dynamic> _$CallLogItemToJson(CallLogItem instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'callId': instance.callId,
      'calledBy': instance.calledBy,
      'destination': instance.destination,
      'doctorName': instance.doctorName,
      'kind': instance.kind,
      'results': instance.results,
      'state': instance.state,
      'ticketNumber': instance.ticketNumber,
      'undone': instance.undone,
    };

const _$CallLogKindEnumMap = {
  CallLogKind.call: 'call',
  CallLogKind.recall: 'recall',
};

const _$CallConfirmStateEnumMap = {
  CallConfirmState.waiting: 'waiting',
  CallConfirmState.heard: 'heard',
  CallConfirmState.unconfirmed: 'unconfirmed',
  CallConfirmState.notExpected: 'not_expected',
};
