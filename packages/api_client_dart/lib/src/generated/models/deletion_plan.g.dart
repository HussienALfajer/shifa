// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'deletion_plan.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DeletionPlan _$DeletionPlanFromJson(Map<String, dynamic> json) => DeletionPlan(
  cancellable: (json['cancellable'] as num).toInt(),
  days: (json['days'] as num).toInt(),
  inOneClinic: json['inOneClinic'] as bool,
  upcoming: (json['upcoming'] as num).toInt(),
);

Map<String, dynamic> _$DeletionPlanToJson(DeletionPlan instance) =>
    <String, dynamic>{
      'cancellable': instance.cancellable,
      'days': instance.days,
      'inOneClinic': instance.inOneClinic,
      'upcoming': instance.upcoming,
    };
