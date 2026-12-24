// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'pending_verification.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PendingVerification _$PendingVerificationFromJson(Map<String, dynamic> json) =>
    PendingVerification(
      details: VerificationDetails.fromJson(
        json['details'] as Map<String, dynamic>,
      ),
      sentAt: DateTime.parse(json['sentAt'] as String),
      state: $enumDecode(_$PendingStateEnumMap, json['state']),
    );

Map<String, dynamic> _$PendingVerificationToJson(
  PendingVerification instance,
) => <String, dynamic>{
  'details': instance.details,
  'sentAt': instance.sentAt.toIso8601String(),
  'state': instance.state,
};

const _$PendingStateEnumMap = {
  PendingState.inReview: 'in_review',
  PendingState.returned: 'returned',
};
