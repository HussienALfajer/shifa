// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'my_patients_impact.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MyPatientsImpact _$MyPatientsImpactFromJson(Map<String, dynamic> json) =>
    MyPatientsImpact(
      chartsWithoutDoctor: (json['chartsWithoutDoctor'] as num).toInt(),
      doctorsCovered: (json['doctorsCovered'] as num).toInt(),
      doctorsTotal: (json['doctorsTotal'] as num).toInt(),
      ownerDoctors: (json['ownerDoctors'] as num).toInt(),
    );

Map<String, dynamic> _$MyPatientsImpactToJson(MyPatientsImpact instance) =>
    <String, dynamic>{
      'chartsWithoutDoctor': instance.chartsWithoutDoctor,
      'doctorsCovered': instance.doctorsCovered,
      'doctorsTotal': instance.doctorsTotal,
      'ownerDoctors': instance.ownerDoctors,
    };
