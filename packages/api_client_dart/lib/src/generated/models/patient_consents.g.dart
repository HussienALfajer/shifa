// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'patient_consents.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PatientConsents _$PatientConsentsFromJson(Map<String, dynamic> json) =>
    PatientConsents(
      consents: (json['consents'] as List<dynamic>)
          .map((e) => Consent.fromJson(e as Map<String, dynamic>))
          .toList(),
      kinds: (json['kinds'] as List<dynamic>)
          .map((e) => $enumDecode(_$ConsentKindEnumMap, e))
          .toList(),
      mayStart: json['mayStart'] as bool,
      mayWriteTexts: json['mayWriteTexts'] as bool,
      needs: (json['needs'] as List<dynamic>)
          .map((e) => ConsentNeed.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$PatientConsentsToJson(PatientConsents instance) =>
    <String, dynamic>{
      'consents': instance.consents,
      'kinds': instance.kinds,
      'mayStart': instance.mayStart,
      'mayWriteTexts': instance.mayWriteTexts,
      'needs': instance.needs,
    };

const _$ConsentKindEnumMap = {
  ConsentKind.general: 'general',
  ConsentKind.extraction: 'extraction',
  ConsentKind.rootCanal: 'root_canal',
  ConsentKind.implant: 'implant',
  ConsentKind.orthodontics: 'orthodontics',
  ConsentKind.whitening: 'whitening',
};
