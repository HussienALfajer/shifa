// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'phone_claim_chart.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PhoneClaimChart _$PhoneClaimChartFromJson(Map<String, dynamic> json) =>
    PhoneClaimChart(
      birthDate: json['birthDate'] as String,
      birthDateEstimated: json['birthDateEstimated'] as bool,
      fileNumber: (json['fileNumber'] as num).toInt(),
      name: json['name'] as String,
      patientId: json['patientId'] as String,
      sex: $enumDecode(_$SexEnumMap, json['sex']),
    );

Map<String, dynamic> _$PhoneClaimChartToJson(PhoneClaimChart instance) =>
    <String, dynamic>{
      'birthDate': instance.birthDate,
      'birthDateEstimated': instance.birthDateEstimated,
      'fileNumber': instance.fileNumber,
      'name': instance.name,
      'patientId': instance.patientId,
      'sex': instance.sex,
    };

const _$SexEnumMap = {Sex.male: 'male', Sex.female: 'female'};
