// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'compared_chart.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ComparedChart _$ComparedChartFromJson(Map<String, dynamic> json) =>
    ComparedChart(
      birthDate: json['birthDate'] as String,
      birthDateEstimated: json['birthDateEstimated'] as bool,
      fileNumber: (json['fileNumber'] as num).toInt(),
      lastVisitAt: json['lastVisitAt'] == null
          ? null
          : DateTime.parse(json['lastVisitAt'] as String),
      name: json['name'] as String?,
      noShows: (json['noShows'] as num).toInt(),
      patientId: json['patientId'] as String,
      phone: json['phone'] as String?,
      sex: $enumDecode(_$SexEnumMap, json['sex']),
    );

Map<String, dynamic> _$ComparedChartToJson(ComparedChart instance) =>
    <String, dynamic>{
      'birthDate': instance.birthDate,
      'birthDateEstimated': instance.birthDateEstimated,
      'fileNumber': instance.fileNumber,
      'lastVisitAt': instance.lastVisitAt?.toIso8601String(),
      'name': instance.name,
      'noShows': instance.noShows,
      'patientId': instance.patientId,
      'phone': instance.phone,
      'sex': instance.sex,
    };

const _$SexEnumMap = {Sex.male: 'male', Sex.female: 'female'};
