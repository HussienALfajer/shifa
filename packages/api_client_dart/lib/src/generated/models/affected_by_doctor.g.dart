// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'affected_by_doctor.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AffectedByDoctor _$AffectedByDoctorFromJson(Map<String, dynamic> json) =>
    AffectedByDoctor(
      count: (json['count'] as num).toInt(),
      memberId: json['memberId'] as String,
      name: json['name'] as String,
    );

Map<String, dynamic> _$AffectedByDoctorToJson(AffectedByDoctor instance) =>
    <String, dynamic>{
      'count': instance.count,
      'memberId': instance.memberId,
      'name': instance.name,
    };
