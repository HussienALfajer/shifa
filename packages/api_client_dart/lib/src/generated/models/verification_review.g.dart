// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'verification_review.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VerificationReview _$VerificationReviewFromJson(Map<String, dynamic> json) =>
    VerificationReview(
      approved: json['approved'] == null
          ? null
          : VerificationDetails.fromJson(
              json['approved'] as Map<String, dynamic>,
            ),
      clinics: (json['clinics'] as List<dynamic>)
          .map((e) => ReviewClinic.fromJson(e as Map<String, dynamic>))
          .toList(),
      decided: json['decided'] == null
          ? null
          : AlreadyDecided.fromJson(json['decided'] as Map<String, dynamic>),
      id: json['id'] as String,
      kind: $enumDecode(_$VerificationItemKindEnumMap, json['kind']),
      onlineBookings: (json['onlineBookings'] as num).toInt(),
      openedBy: json['openedBy'] == null
          ? null
          : OpenedBy.fromJson(json['openedBy'] as Map<String, dynamic>),
      papers: (json['papers'] as List<dynamic>)
          .map((e) => ReviewPaper.fromJson(e as Map<String, dynamic>))
          .toList(),
      reason: json['reason'] as String?,
      sameLicence: (json['sameLicence'] as List<dynamic>)
          .map((e) => SameLicence.fromJson(e as Map<String, dynamic>))
          .toList(),
      sent: json['sent'] == null
          ? null
          : VerificationDetails.fromJson(json['sent'] as Map<String, dynamic>),
      sentAt: json['sentAt'] == null
          ? null
          : DateTime.parse(json['sentAt'] as String),
      state: $enumDecode(_$VerificationStateKeyEnumMap, json['state']),
      verifiedAt: json['verifiedAt'] == null
          ? null
          : DateTime.parse(json['verifiedAt'] as String),
      version: (json['version'] as num).toInt(),
    );

Map<String, dynamic> _$VerificationReviewToJson(VerificationReview instance) =>
    <String, dynamic>{
      'approved': instance.approved,
      'clinics': instance.clinics,
      'decided': instance.decided,
      'id': instance.id,
      'kind': instance.kind,
      'onlineBookings': instance.onlineBookings,
      'openedBy': instance.openedBy,
      'papers': instance.papers,
      'reason': instance.reason,
      'sameLicence': instance.sameLicence,
      'sent': instance.sent,
      'sentAt': instance.sentAt?.toIso8601String(),
      'state': instance.state,
      'verifiedAt': instance.verifiedAt?.toIso8601String(),
      'version': instance.version,
    };

const _$VerificationItemKindEnumMap = {
  VerificationItemKind.first: 'first',
  VerificationItemKind.resent: 'resent',
  VerificationItemKind.change: 'change',
  VerificationItemKind.place: 'place',
  VerificationItemKind.licence: 'licence',
};

const _$VerificationStateKeyEnumMap = {
  VerificationStateKey.notSent: 'not_sent',
  VerificationStateKey.inReview: 'in_review',
  VerificationStateKey.returned: 'returned',
  VerificationStateKey.verified: 'verified',
  VerificationStateKey.stopped: 'stopped',
};
