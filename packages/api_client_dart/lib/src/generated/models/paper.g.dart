// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'paper.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Paper _$PaperFromJson(Map<String, dynamic> json) => Paper(
  clinicName: json['clinicName'] as String,
  date: json['date'] as String,
  doctorName: json['doctorName'] as String?,
  editedAt: json['editedAt'] == null
      ? null
      : DateTime.parse(json['editedAt'] as String),
  id: json['id'] as String,
  isNew: json['isNew'] as bool,
  kind: $enumDecode(_$MyPaperKindEnumMap, json['kind']),
  linkId: json['linkId'] as String,
  mark: $enumDecodeNullable(_$PaperMarkEnumMap, json['mark']),
  personId: json['personId'] as String,
  replacedBy: json['replacedBy'] as String?,
  state: $enumDecode(_$MyPaperStateEnumMap, json['state']),
  title: json['title'] as String?,
);

Map<String, dynamic> _$PaperToJson(Paper instance) => <String, dynamic>{
  'clinicName': instance.clinicName,
  'date': instance.date,
  'doctorName': instance.doctorName,
  'editedAt': instance.editedAt?.toIso8601String(),
  'id': instance.id,
  'isNew': instance.isNew,
  'kind': instance.kind,
  'linkId': instance.linkId,
  'mark': instance.mark,
  'personId': instance.personId,
  'replacedBy': instance.replacedBy,
  'state': instance.state,
  'title': instance.title,
};

const _$MyPaperKindEnumMap = {
  MyPaperKind.prescription: 'prescription',
  MyPaperKind.sickLeave: 'sick_leave',
  MyPaperKind.report: 'report',
  MyPaperKind.referral: 'referral',
  MyPaperKind.summary: 'summary',
  MyPaperKind.attachment: 'attachment',
  MyPaperKind.teeth: 'teeth',
  MyPaperKind.plan: 'plan',
  MyPaperKind.consent: 'consent',
};

const _$PaperMarkEnumMap = {
  PaperMark.waitsForAnswer: 'waits_for_answer',
  PaperMark.valueNew: 'new',
  PaperMark.expired: 'expired',
};

const _$MyPaperStateEnumMap = {
  MyPaperState.valid: 'valid',
  MyPaperState.cancelled: 'cancelled',
};
