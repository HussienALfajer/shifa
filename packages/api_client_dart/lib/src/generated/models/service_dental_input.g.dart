// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'service_dental_input.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ServiceDentalInput _$ServiceDentalInputFromJson(Map<String, dynamic> json) =>
    ServiceDentalInput(
      consentKind: $enumDecodeNullable(
        _$ConsentKindEnumMap,
        json['consentKind'],
      ),
      fits: (json['fits'] as List<dynamic>)
          .map((e) => TreatmentFit.fromJson(e as Map<String, dynamic>))
          .toList(),
      lab: json['lab'] as bool,
      minutes: (json['minutes'] as num).toInt(),
      nameEn: json['nameEn'] as String?,
      per: $enumDecode(_$TreatmentPerEnumMap, json['per']),
      plain: json['plain'] as String,
      teeth: (json['teeth'] as List<dynamic>)
          .map((e) => $enumDecode(_$ToothKindEnumMap, e))
          .toList(),
    );

Map<String, dynamic> _$ServiceDentalInputToJson(ServiceDentalInput instance) =>
    <String, dynamic>{
      'consentKind': instance.consentKind,
      'fits': instance.fits,
      'lab': instance.lab,
      'minutes': instance.minutes,
      'nameEn': instance.nameEn,
      'per': instance.per,
      'plain': instance.plain,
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

const _$TreatmentPerEnumMap = {
  TreatmentPer.tooth: 'tooth',
  TreatmentPer.unit: 'unit',
  TreatmentPer.quadrant: 'quadrant',
  TreatmentPer.arch: 'arch',
  TreatmentPer.mouth: 'mouth',
  TreatmentPer.visit: 'visit',
};

const _$ToothKindEnumMap = {
  ToothKind.front: 'front',
  ToothKind.premolar: 'premolar',
  ToothKind.molar: 'molar',
  ToothKind.milk: 'milk',
};
