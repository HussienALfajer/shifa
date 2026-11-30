// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'needs_moving_doctor_count.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

NeedsMovingDoctorCount _$NeedsMovingDoctorCountFromJson(
  Map<String, dynamic> json,
) => NeedsMovingDoctorCount(
  count: (json['count'] as num).toInt(),
  memberId: json['memberId'] as String,
  name: json['name'] as String,
);

Map<String, dynamic> _$NeedsMovingDoctorCountToJson(
  NeedsMovingDoctorCount instance,
) => <String, dynamic>{
  'count': instance.count,
  'memberId': instance.memberId,
  'name': instance.name,
};
