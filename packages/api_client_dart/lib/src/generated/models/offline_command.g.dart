// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'offline_command.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OfflineCommand _$OfflineCommandFromJson(Map<String, dynamic> json) =>
    OfflineCommand(
      commandId: json['commandId'] as String,
      deviceTime: DateTime.parse(json['deviceTime'] as String),
      payload: OfflineCommandPayload.fromJson(
        json['payload'] as Map<String, dynamic>,
      ),
      type: $enumDecode(_$OfflineCommandTypeEnumMap, json['type']),
    );

Map<String, dynamic> _$OfflineCommandToJson(OfflineCommand instance) =>
    <String, dynamic>{
      'commandId': instance.commandId,
      'deviceTime': instance.deviceTime.toIso8601String(),
      'payload': instance.payload,
      'type': instance.type,
    };

const _$OfflineCommandTypeEnumMap = {
  OfflineCommandType.registerPatient: 'register_patient',
  OfflineCommandType.addWalkIn: 'add_walk_in',
  OfflineCommandType.arrive: 'arrive',
  OfflineCommandType.noShow: 'no_show',
  OfflineCommandType.undoNoShow: 'undo_no_show',
  OfflineCommandType.next: 'next',
  OfflineCommandType.recall: 'recall',
  OfflineCommandType.call: 'call',
  OfflineCommandType.backToWaiting: 'back_to_waiting',
  OfflineCommandType.reopen: 'reopen',
  OfflineCommandType.emergency: 'emergency',
  OfflineCommandType.move: 'move',
  OfflineCommandType.delay: 'delay',
  OfflineCommandType.clearDelay: 'clear_delay',
  OfflineCommandType.room: 'room',
  OfflineCommandType.issueInvoice: 'issue_invoice',
  OfflineCommandType.pay: 'pay',
  OfflineCommandType.deposit: 'deposit',
  OfflineCommandType.refund: 'refund',
};
