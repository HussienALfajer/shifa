// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'verification_state.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VerificationState _$VerificationStateFromJson(
  Map<String, dynamic> json,
) => VerificationState(
  allowed: (json['allowed'] as List<dynamic>)
      .map((e) => $enumDecode(_$VerificationActionEnumMap, e))
      .toList(),
  approved: json['approved'] == null
      ? null
      : VerificationDetails.fromJson(json['approved'] as Map<String, dynamic>),
  licenceEndsIn: (json['licenceEndsIn'] as num?)?.toInt(),
  papers: (json['papers'] as List<dynamic>)
      .map((e) => VerificationPaper.fromJson(e as Map<String, dynamic>))
      .toList(),
  pending: json['pending'] == null
      ? null
      : PendingVerification.fromJson(json['pending'] as Map<String, dynamic>),
  reason: json['reason'] as String?,
  state: $enumDecode(_$VerificationStateKeyEnumMap, json['state']),
  submittedAt: json['submittedAt'] == null
      ? null
      : DateTime.parse(json['submittedAt'] as String),
  verifiedAt: json['verifiedAt'] == null
      ? null
      : DateTime.parse(json['verifiedAt'] as String),
  version: (json['version'] as num).toInt(),
);

Map<String, dynamic> _$VerificationStateToJson(VerificationState instance) =>
    <String, dynamic>{
      'allowed': instance.allowed,
      'approved': instance.approved,
      'licenceEndsIn': instance.licenceEndsIn,
      'papers': instance.papers,
      'pending': instance.pending,
      'reason': instance.reason,
      'state': instance.state,
      'submittedAt': instance.submittedAt?.toIso8601String(),
      'verifiedAt': instance.verifiedAt?.toIso8601String(),
      'version': instance.version,
    };

const _$VerificationActionEnumMap = {
  VerificationAction.upload: 'upload',
  VerificationAction.send: 'send',
};

const _$VerificationStateKeyEnumMap = {
  VerificationStateKey.notSent: 'not_sent',
  VerificationStateKey.inReview: 'in_review',
  VerificationStateKey.returned: 'returned',
  VerificationStateKey.verified: 'verified',
  VerificationStateKey.stopped: 'stopped',
};
