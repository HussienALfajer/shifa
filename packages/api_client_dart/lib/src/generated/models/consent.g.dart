// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'consent.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Consent _$ConsentFromJson(Map<String, dynamic> json) => Consent(
  allowed: (json['allowed'] as List<dynamic>)
      .map((e) => $enumDecode(_$ConsentActionEnumMap, e))
      .toList(),
  dentistName: json['dentistName'] as String,
  documentId: json['documentId'] as String?,
  id: json['id'] as String,
  items: (json['items'] as List<dynamic>)
      .map((e) => ConsentTreatment.fromJson(e as Map<String, dynamic>))
      .toList(),
  kind: $enumDecode(_$ConsentKindEnumMap, json['kind']),
  line: json['line'] as String?,
  number: json['number'] as DocumentNumber?,
  onValue: json['on'] as String?,
  patientId: json['patientId'] as String,
  photoId: json['photoId'] as String?,
  presentName: json['presentName'] as String?,
  reason: json['reason'] as String?,
  signedAt: json['signedAt'] == null
      ? null
      : DateTime.parse(json['signedAt'] as String),
  signedBy: json['signedBy'] == null
      ? null
      : ConsentSigner.fromJson(json['signedBy'] as Map<String, dynamic>),
  signedOn: json['signedOn'] as String?,
  startedAt: DateTime.parse(json['startedAt'] as String),
  state: $enumDecode(_$ConsentStateEnumMap, json['state']),
  text: json['text'] == null
      ? null
      : ConsentWords.fromJson(json['text'] as Map<String, dynamic>),
  validUntil: json['validUntil'] as String?,
  version: (json['version'] as num).toInt(),
);

Map<String, dynamic> _$ConsentToJson(Consent instance) => <String, dynamic>{
  'allowed': instance.allowed,
  'dentistName': instance.dentistName,
  'documentId': instance.documentId,
  'id': instance.id,
  'items': instance.items,
  'kind': instance.kind,
  'line': instance.line,
  'number': instance.number,
  'on': instance.onValue,
  'patientId': instance.patientId,
  'photoId': instance.photoId,
  'presentName': instance.presentName,
  'reason': instance.reason,
  'signedAt': instance.signedAt?.toIso8601String(),
  'signedBy': instance.signedBy,
  'signedOn': instance.signedOn,
  'startedAt': instance.startedAt.toIso8601String(),
  'state': instance.state,
  'text': instance.text,
  'validUntil': instance.validUntil,
  'version': instance.version,
};

const _$ConsentActionEnumMap = {
  ConsentAction.handOver: 'hand_over',
  ConsentAction.print: 'print',
  ConsentAction.attachPaper: 'attach_paper',
  ConsentAction.refuse: 'refuse',
  ConsentAction.withdraw: 'withdraw',
  ConsentAction.cancel: 'cancel',
};

const _$ConsentKindEnumMap = {
  ConsentKind.general: 'general',
  ConsentKind.extraction: 'extraction',
  ConsentKind.rootCanal: 'root_canal',
  ConsentKind.implant: 'implant',
  ConsentKind.orthodontics: 'orthodontics',
  ConsentKind.whitening: 'whitening',
};

const _$ConsentStateEnumMap = {
  ConsentState.draft: 'draft',
  ConsentState.withPatient: 'with_patient',
  ConsentState.signed: 'signed',
  ConsentState.onPaper: 'on_paper',
  ConsentState.refused: 'refused',
  ConsentState.withdrawn: 'withdrawn',
  ConsentState.cancelled: 'cancelled',
};
