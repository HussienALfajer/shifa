// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'tooth_consent.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ToothConsent _$ToothConsentFromJson(Map<String, dynamic> json) => ToothConsent(
  id: json['id'] as String,
  kind: $enumDecode(_$ConsentKindEnumMap, json['kind']),
  number: json['number'] as DocumentNumber?,
  onValue: json['on'] as String?,
  recordIds: (json['recordIds'] as List<dynamic>)
      .map((e) => e as String)
      .toList(),
  state: $enumDecode(_$ConsentStateEnumMap, json['state']),
  teeth: (json['teeth'] as List<dynamic>)
      .map((e) => (e as num).toInt())
      .toList(),
);

Map<String, dynamic> _$ToothConsentToJson(ToothConsent instance) =>
    <String, dynamic>{
      'id': instance.id,
      'kind': instance.kind,
      'number': instance.number,
      'on': instance.onValue,
      'recordIds': instance.recordIds,
      'state': instance.state,
      'teeth': instance.teeth,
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
