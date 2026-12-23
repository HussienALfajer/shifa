// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'vitals_previous.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VitalsPrevious _$VitalsPreviousFromJson(Map<String, dynamic> json) =>
    VitalsPrevious(
      takenAt: DateTime.parse(json['takenAt'] as String),
      values: VitalValues.fromJson(json['values'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$VitalsPreviousToJson(VitalsPrevious instance) =>
    <String, dynamic>{
      'takenAt': instance.takenAt.toIso8601String(),
      'values': instance.values,
    };
