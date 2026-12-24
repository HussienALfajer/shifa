// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'verification_paper.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VerificationPaper _$VerificationPaperFromJson(Map<String, dynamic> json) =>
    VerificationPaper(
      kind: $enumDecode(_$PaperKindEnumMap, json['kind']),
      note: json['note'] as String?,
      state: $enumDecode(_$PaperStateEnumMap, json['state']),
      uploadedAt: json['uploadedAt'] == null
          ? null
          : DateTime.parse(json['uploadedAt'] as String),
    );

Map<String, dynamic> _$VerificationPaperToJson(VerificationPaper instance) =>
    <String, dynamic>{
      'kind': instance.kind,
      'note': instance.note,
      'state': instance.state,
      'uploadedAt': instance.uploadedAt?.toIso8601String(),
    };

const _$PaperKindEnumMap = {
  PaperKind.identity: 'identity',
  PaperKind.degree: 'degree',
  PaperKind.licence: 'licence',
};

const _$PaperStateEnumMap = {
  PaperState.missing: 'missing',
  PaperState.ready: 'ready',
  PaperState.inReview: 'in_review',
  PaperState.accepted: 'accepted',
  PaperState.returned: 'returned',
};
