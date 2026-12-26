// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'owner_action_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OwnerActionRequest _$OwnerActionRequestFromJson(Map<String, dynamic> json) =>
    OwnerActionRequest(
      membershipId: json['membershipId'] as String,
      reason: $enumDecode(_$AccountHelpReasonEnumMap, json['reason']),
    );

Map<String, dynamic> _$OwnerActionRequestToJson(OwnerActionRequest instance) =>
    <String, dynamic>{
      'membershipId': instance.membershipId,
      'reason': instance.reason,
    };

const _$AccountHelpReasonEnumMap = {
  AccountHelpReason.lostAccess: 'lost_access',
  AccountHelpReason.suspectedMisuse: 'suspected_misuse',
  AccountHelpReason.other: 'other',
};
