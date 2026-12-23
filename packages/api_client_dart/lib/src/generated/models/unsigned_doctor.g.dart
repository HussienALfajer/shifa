// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'unsigned_doctor.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

UnsignedDoctor _$UnsignedDoctorFromJson(Map<String, dynamic> json) =>
    UnsignedDoctor(
      active: json['active'] as bool,
      count: (json['count'] as num).toInt(),
      memberId: json['memberId'] as String,
      name: json['name'] as String,
      oldestHours: (json['oldestHours'] as num).toInt(),
    );

Map<String, dynamic> _$UnsignedDoctorToJson(UnsignedDoctor instance) =>
    <String, dynamic>{
      'active': instance.active,
      'count': instance.count,
      'memberId': instance.memberId,
      'name': instance.name,
      'oldestHours': instance.oldestHours,
    };
