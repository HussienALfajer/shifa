// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'paper_detail.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PaperDetail _$PaperDetailFromJson(Map<String, dynamic> json) => PaperDetail(
  clinicName: json['clinicName'] as String,
  clinicPhone: json['clinicPhone'] as String?,
  date: json['date'] as String,
  doctorName: json['doctorName'] as String?,
  editedAt: json['editedAt'] == null
      ? null
      : DateTime.parse(json['editedAt'] as String),
  file: json['file'] == null
      ? null
      : PaperFile.fromJson(json['file'] as Map<String, dynamic>),
  id: json['id'] as String,
  isNew: json['isNew'] as bool,
  kind: $enumDecode(_$MyPaperKindEnumMap, json['kind']),
  lines: (json['lines'] as List<dynamic>)
      .map((e) => PaperLine.fromJson(e as Map<String, dynamic>))
      .toList(),
  linkId: json['linkId'] as String,
  mark: $enumDecodeNullable(_$PaperMarkEnumMap, json['mark']),
  mouth: json['mouth'] == null
      ? null
      : MouthCopy.fromJson(json['mouth'] as Map<String, dynamic>),
  number: json['number'] as String?,
  personId: json['personId'] as String,
  plan: json['plan'] == null
      ? null
      : PlanCopy.fromJson(json['plan'] as Map<String, dynamic>),
  replacedBy: json['replacedBy'] as String?,
  state: $enumDecode(_$MyPaperStateEnumMap, json['state']),
  summary: json['summary'] == null
      ? null
      : PaperSummary.fromJson(json['summary'] as Map<String, dynamic>),
  title: json['title'] as String?,
);

Map<String, dynamic> _$PaperDetailToJson(PaperDetail instance) =>
    <String, dynamic>{
      'clinicName': instance.clinicName,
      'clinicPhone': instance.clinicPhone,
      'date': instance.date,
      'doctorName': instance.doctorName,
      'editedAt': instance.editedAt?.toIso8601String(),
      'file': instance.file,
      'id': instance.id,
      'isNew': instance.isNew,
      'kind': instance.kind,
      'lines': instance.lines,
      'linkId': instance.linkId,
      'mark': instance.mark,
      'mouth': instance.mouth,
      'number': instance.number,
      'personId': instance.personId,
      'plan': instance.plan,
      'replacedBy': instance.replacedBy,
      'state': instance.state,
      'summary': instance.summary,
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
