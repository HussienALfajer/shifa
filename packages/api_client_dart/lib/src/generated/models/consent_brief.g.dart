// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'consent_brief.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ConsentBrief _$ConsentBriefFromJson(Map<String, dynamic> json) => ConsentBrief(
  id: json['id'] as String,
  kind: $enumDecode(_$ConsentKindEnumMap, json['kind']),
  onValue: json['on'] as String?,
  state: $enumDecode(_$ConsentStateEnumMap, json['state']),
);

Map<String, dynamic> _$ConsentBriefToJson(ConsentBrief instance) =>
    <String, dynamic>{
      'id': instance.id,
      'kind': instance.kind,
      'on': instance.onValue,
      'state': instance.state,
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
