// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'reverse_payout_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReversePayoutRequest _$ReversePayoutRequestFromJson(
  Map<String, dynamic> json,
) => ReversePayoutRequest(
  commandId: json['commandId'] as String,
  reason: json['reason'] as String,
);

Map<String, dynamic> _$ReversePayoutRequestToJson(
  ReversePayoutRequest instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'reason': instance.reason,
};
