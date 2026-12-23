// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'unsigned_visit.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

UnsignedVisit _$UnsignedVisitFromJson(Map<String, dynamic> json) =>
    UnsignedVisit(
      ageHours: (json['ageHours'] as num).toInt(),
      branchId: json['branchId'] as String,
      patient: UnsignedPatient.fromJson(
        json['patient'] as Map<String, dynamic>,
      ),
      ready: json['ready'] as bool,
      startedAt: DateTime.parse(json['startedAt'] as String),
      visitId: json['visitId'] as String,
      visitType: json['visitType'] as String,
    );

Map<String, dynamic> _$UnsignedVisitToJson(UnsignedVisit instance) =>
    <String, dynamic>{
      'ageHours': instance.ageHours,
      'branchId': instance.branchId,
      'patient': instance.patient,
      'ready': instance.ready,
      'startedAt': instance.startedAt.toIso8601String(),
      'visitId': instance.visitId,
      'visitType': instance.visitType,
    };
