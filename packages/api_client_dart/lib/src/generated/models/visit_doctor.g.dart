// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'visit_doctor.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VisitDoctor _$VisitDoctorFromJson(Map<String, dynamic> json) => VisitDoctor(
  active: json['active'] as bool,
  memberId: json['memberId'] as String,
  name: json['name'] as String,
);

Map<String, dynamic> _$VisitDoctorToJson(VisitDoctor instance) =>
    <String, dynamic>{
      'active': instance.active,
      'memberId': instance.memberId,
      'name': instance.name,
    };
