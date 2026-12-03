// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'public_queue_status.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PublicQueueStatus _$PublicQueueStatusFromJson(Map<String, dynamic> json) =>
    PublicQueueStatus(
      ahead: (json['ahead'] as num?)?.toInt(),
      branchName: json['branchName'] as String,
      clinicName: json['clinicName'] as String,
      clinicPhone: json['clinicPhone'] as String?,
      delayMinutes: (json['delayMinutes'] as num?)?.toInt(),
      expectedAt: json['expectedAt'] == null
          ? null
          : DateTime.parse(json['expectedAt'] as String),
      label: json['label'] as String,
      nowNumber: (json['nowNumber'] as num?)?.toInt(),
      provisionalOrigin: json['provisionalOrigin'] as bool,
      refreshSeconds: (json['refreshSeconds'] as num).toInt(),
      state: $enumDecode(_$PublicQueueStateEnumMap, json['state']),
      ticketNumber: (json['ticketNumber'] as num).toInt(),
    );

Map<String, dynamic> _$PublicQueueStatusToJson(PublicQueueStatus instance) =>
    <String, dynamic>{
      'ahead': instance.ahead,
      'branchName': instance.branchName,
      'clinicName': instance.clinicName,
      'clinicPhone': instance.clinicPhone,
      'delayMinutes': instance.delayMinutes,
      'expectedAt': instance.expectedAt?.toIso8601String(),
      'label': instance.label,
      'nowNumber': instance.nowNumber,
      'provisionalOrigin': instance.provisionalOrigin,
      'refreshSeconds': instance.refreshSeconds,
      'state': instance.state,
      'ticketNumber': instance.ticketNumber,
    };

const _$PublicQueueStateEnumMap = {
  PublicQueueState.waiting: 'waiting',
  PublicQueueState.called: 'called',
  PublicQueueState.done: 'done',
  PublicQueueState.cancelled: 'cancelled',
};
