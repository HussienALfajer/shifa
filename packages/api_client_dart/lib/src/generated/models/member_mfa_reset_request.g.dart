// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'member_mfa_reset_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MemberMfaResetRequest _$MemberMfaResetRequestFromJson(
  Map<String, dynamic> json,
) => MemberMfaResetRequest(
  phone: json['phone'] as String,
  reason: $enumDecode(_$AccountHelpReasonEnumMap, json['reason']),
);

Map<String, dynamic> _$MemberMfaResetRequestToJson(
  MemberMfaResetRequest instance,
) => <String, dynamic>{'phone': instance.phone, 'reason': instance.reason};

const _$AccountHelpReasonEnumMap = {
  AccountHelpReason.lostAccess: 'lost_access',
  AccountHelpReason.suspectedMisuse: 'suspected_misuse',
  AccountHelpReason.other: 'other',
};
