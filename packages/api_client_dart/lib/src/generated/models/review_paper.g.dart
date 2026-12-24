// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'review_paper.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReviewPaper _$ReviewPaperFromJson(Map<String, dynamic> json) => ReviewPaper(
  deleteAfter: json['deleteAfter'] == null
      ? null
      : DateTime.parse(json['deleteAfter'] as String),
  deletedAt: json['deletedAt'] == null
      ? null
      : DateTime.parse(json['deletedAt'] as String),
  id: json['id'] as String,
  kind: $enumDecode(_$PaperKindEnumMap, json['kind']),
  note: json['note'] as String?,
  pages: (json['pages'] as num).toInt(),
  state: $enumDecode(_$PaperStateEnumMap, json['state']),
  uploadedAt: DateTime.parse(json['uploadedAt'] as String),
);

Map<String, dynamic> _$ReviewPaperToJson(ReviewPaper instance) =>
    <String, dynamic>{
      'deleteAfter': instance.deleteAfter?.toIso8601String(),
      'deletedAt': instance.deletedAt?.toIso8601String(),
      'id': instance.id,
      'kind': instance.kind,
      'note': instance.note,
      'pages': instance.pages,
      'state': instance.state,
      'uploadedAt': instance.uploadedAt.toIso8601String(),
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
