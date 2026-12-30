// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'page_data.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PageData _$PageDataFromJson(Map<String, dynamic> json) => PageData(
  clinic: FrozenClinic.fromJson(json['clinic'] as Map<String, dynamic>),
  consent: json['consent'] == null
      ? null
      : ConsentPaper.fromJson(json['consent'] as Map<String, dynamic>),
  content: PrescriptionContent.fromJson(
    json['content'] as Map<String, dynamic>,
  ),
  customFields: (json['customFields'] as List<dynamic>)
      .map((e) => FrozenField.fromJson(e as Map<String, dynamic>))
      .toList(),
  diagnosis: json['diagnosis'] as String?,
  doctor: FrozenDoctor.fromJson(json['doctor'] as Map<String, dynamic>),
  issuedOn: json['issuedOn'] as String,
  kind: $enumDecode(_$DocumentKindEnumMap, json['kind']),
  layout: PrintLayout.fromJson(json['layout'] as Map<String, dynamic>),
  layoutVersion: (json['layoutVersion'] as num).toInt(),
  mark: json['mark'] == null
      ? null
      : DocumentMark.fromJson(json['mark'] as Map<String, dynamic>),
  mouth: json['mouth'] == null
      ? null
      : MouthCopy.fromJson(json['mouth'] as Map<String, dynamic>),
  number: json['number'] as DocumentNumber?,
  offer: json['offer'] == null
      ? null
      : PlanPaper.fromJson(json['offer'] as Map<String, dynamic>),
  patient: FrozenPatient.fromJson(json['patient'] as Map<String, dynamic>),
  replacesNumber: json['replacesNumber'] as DocumentNumber?,
  report: json['report'] == null
      ? null
      : ReportContent.fromJson(json['report'] as Map<String, dynamic>),
  signing: $enumDecode(_$SigningChoiceEnumMap, json['signing']),
  stamped: json['stamped'] as bool,
  template: DocumentTemplate.fromJson(json['template'] as Map<String, dynamic>),
  timeZone: json['timeZone'] as String,
);

Map<String, dynamic> _$PageDataToJson(PageData instance) => <String, dynamic>{
  'clinic': instance.clinic,
  'consent': instance.consent,
  'content': instance.content,
  'customFields': instance.customFields,
  'diagnosis': instance.diagnosis,
  'doctor': instance.doctor,
  'issuedOn': instance.issuedOn,
  'kind': instance.kind,
  'layout': instance.layout,
  'layoutVersion': instance.layoutVersion,
  'mark': instance.mark,
  'mouth': instance.mouth,
  'number': instance.number,
  'offer': instance.offer,
  'patient': instance.patient,
  'replacesNumber': instance.replacesNumber,
  'report': instance.report,
  'signing': instance.signing,
  'stamped': instance.stamped,
  'template': instance.template,
  'timeZone': instance.timeZone,
};

const _$DocumentKindEnumMap = {
  DocumentKind.prescription: 'prescription',
  DocumentKind.sickLeave: 'sick_leave',
  DocumentKind.medicalReport: 'medical_report',
  DocumentKind.referral: 'referral',
  DocumentKind.dentalChart: 'dental_chart',
  DocumentKind.dentalOffer: 'dental_offer',
  DocumentKind.dentalConsent: 'dental_consent',
};

const _$SigningChoiceEnumMap = {
  SigningChoice.hand: 'hand',
  SigningChoice.image: 'image',
};
