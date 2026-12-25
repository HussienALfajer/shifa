// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'decline_online_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DeclineOnlineRequest _$DeclineOnlineRequestFromJson(
  Map<String, dynamic> json,
) => DeclineOnlineRequest(
  commandId: json['commandId'] as String,
  expectedUpdatedAt: DateTime.parse(json['expectedUpdatedAt'] as String),
  reason: $enumDecode(_$DeclineReasonEnumMap, json['reason']),
);

Map<String, dynamic> _$DeclineOnlineRequestToJson(
  DeclineOnlineRequest instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'expectedUpdatedAt': instance.expectedUpdatedAt.toIso8601String(),
  'reason': instance.reason,
};

const _$DeclineReasonEnumMap = {
  DeclineReason.doctorUnavailable: 'doctor_unavailable',
  DeclineReason.otherDoctor: 'other_doctor',
  DeclineReason.callUs: 'call_us',
  DeclineReason.dayFull: 'day_full',
};
