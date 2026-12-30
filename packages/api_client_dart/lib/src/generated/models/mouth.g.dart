// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'mouth.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Mouth _$MouthFromJson(Map<String, dynamic> json) => Mouth(
  ageYears: (json['ageYears'] as num).toInt(),
  consents: (json['consents'] as List<dynamic>)
      .map((e) => ToothConsent.fromJson(e as Map<String, dynamic>))
      .toList(),
  dentition: $enumDecode(_$DentitionEnumMap, json['dentition']),
  dentitionBy: $enumDecode(_$DentitionByEnumMap, json['dentitionBy']),
  dentitions: (json['dentitions'] as List<dynamic>)
      .map((e) => MouthDentition.fromJson(e as Map<String, dynamic>))
      .toList(),
  diagnoses: (json['diagnoses'] as List<dynamic>)
      .map((e) => ToothDiagnosis.fromJson(e as Map<String, dynamic>))
      .toList(),
  diagnosisList: json['diagnosisList'] == null
      ? null
      : DentalDiagnosisList.fromJson(
          json['diagnosisList'] as Map<String, dynamic>,
        ),
  mayPrint: json['mayPrint'] as bool,
  merges: (json['merges'] as List<dynamic>)
      .map((e) => MouthMerge.fromJson(e as Map<String, dynamic>))
      .toList(),
  milkTeeth: (json['milkTeeth'] as List<dynamic>)
      .map((e) => (e as num).toInt())
      .toList(),
  notes: (json['notes'] as List<dynamic>)
      .map((e) => ToothNote.fromJson(e as Map<String, dynamic>))
      .toList(),
  patientId: json['patientId'] as String,
  photos: (json['photos'] as List<dynamic>)
      .map((e) => AttachmentSummary.fromJson(e as Map<String, dynamic>))
      .toList(),
  records: (json['records'] as List<dynamic>)
      .map((e) => ToothRecord.fromJson(e as Map<String, dynamic>))
      .toList(),
  settle: (json['settle'] as List<dynamic>)
      .map((e) => ToothQuestion.fromJson(e as Map<String, dynamic>))
      .toList(),
  settlements: (json['settlements'] as List<dynamic>)
      .map((e) => MouthSettlement.fromJson(e as Map<String, dynamic>))
      .toList(),
  timeZone: json['timeZone'] as String,
  today: json['today'] as String,
  versions: (json['versions'] as List<dynamic>)
      .map((e) => ToothVersion.fromJson(e as Map<String, dynamic>))
      .toList(),
  withoutConsent: (json['withoutConsent'] as List<dynamic>)
      .map((e) => WorkWithoutConsent.fromJson(e as Map<String, dynamic>))
      .toList(),
  writing: json['writing'] == null
      ? null
      : MouthWriting.fromJson(json['writing'] as Map<String, dynamic>),
);

Map<String, dynamic> _$MouthToJson(Mouth instance) => <String, dynamic>{
  'ageYears': instance.ageYears,
  'consents': instance.consents,
  'dentition': instance.dentition,
  'dentitionBy': instance.dentitionBy,
  'dentitions': instance.dentitions,
  'diagnoses': instance.diagnoses,
  'diagnosisList': instance.diagnosisList,
  'mayPrint': instance.mayPrint,
  'merges': instance.merges,
  'milkTeeth': instance.milkTeeth,
  'notes': instance.notes,
  'patientId': instance.patientId,
  'photos': instance.photos,
  'records': instance.records,
  'settle': instance.settle,
  'settlements': instance.settlements,
  'timeZone': instance.timeZone,
  'today': instance.today,
  'versions': instance.versions,
  'withoutConsent': instance.withoutConsent,
  'writing': instance.writing,
};

const _$DentitionEnumMap = {
  Dentition.primary: 'primary',
  Dentition.mixed: 'mixed',
  Dentition.permanent: 'permanent',
};

const _$DentitionByEnumMap = {
  DentitionBy.age: 'age',
  DentitionBy.dentist: 'dentist',
};
