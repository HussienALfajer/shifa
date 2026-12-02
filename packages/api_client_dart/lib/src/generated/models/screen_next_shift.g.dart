// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'screen_next_shift.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ScreenNextShift _$ScreenNextShiftFromJson(Map<String, dynamic> json) =>
    ScreenNextShift(
      label: json['label'] as String,
      startsAt: DateTime.parse(json['startsAt'] as String),
    );

Map<String, dynamic> _$ScreenNextShiftToJson(ScreenNextShift instance) =>
    <String, dynamic>{
      'label': instance.label,
      'startsAt': instance.startsAt.toIso8601String(),
    };
