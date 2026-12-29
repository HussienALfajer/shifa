// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'visit_release.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VisitRelease _$VisitReleaseFromJson(Map<String, dynamic> json) => VisitRelease(
  account: $enumDecode(_$PatientAppAccountEnumMap, json['account']),
  addendumAfter: json['addendumAfter'] == null
      ? null
      : DateTime.parse(json['addendumAfter'] as String),
  attachments: (json['attachments'] as List<dynamic>)
      .map((e) => ReleasedAttachment.fromJson(e as Map<String, dynamic>))
      .toList(),
  documents: (json['documents'] as List<dynamic>)
      .map((e) => IssuedDocument.fromJson(e as Map<String, dynamic>))
      .toList(),
  older: (json['older'] as List<dynamic>)
      .map((e) => IssuedDocument.fromJson(e as Map<String, dynamic>))
      .toList(),
  summary: json['summary'] == null
      ? null
      : SentSummary.fromJson(json['summary'] as Map<String, dynamic>),
  teeth: json['teeth'] == null
      ? null
      : ReleasedTeeth.fromJson(json['teeth'] as Map<String, dynamic>),
);

Map<String, dynamic> _$VisitReleaseToJson(VisitRelease instance) =>
    <String, dynamic>{
      'account': instance.account,
      'addendumAfter': instance.addendumAfter?.toIso8601String(),
      'attachments': instance.attachments,
      'documents': instance.documents,
      'older': instance.older,
      'summary': instance.summary,
      'teeth': instance.teeth,
    };

const _$PatientAppAccountEnumMap = {
  PatientAppAccount.none: 'none',
  PatientAppAccount.linked: 'linked',
};
