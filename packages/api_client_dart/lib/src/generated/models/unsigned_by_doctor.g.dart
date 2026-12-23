// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'unsigned_by_doctor.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

UnsignedByDoctor _$UnsignedByDoctorFromJson(Map<String, dynamic> json) =>
    UnsignedByDoctor(
      afterHours: (json['afterHours'] as num).toInt(),
      doctors: (json['doctors'] as List<dynamic>)
          .map((e) => UnsignedDoctor.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$UnsignedByDoctorToJson(UnsignedByDoctor instance) =>
    <String, dynamic>{
      'afterHours': instance.afterHours,
      'doctors': instance.doctors,
    };
