// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'public_hours.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PublicHours _$PublicHoursFromJson(Map<String, dynamic> json) => PublicHours(
  ranges: (json['ranges'] as List<dynamic>)
      .map((e) => OpenRange.fromJson(e as Map<String, dynamic>))
      .toList(),
  weekday: (json['weekday'] as num).toInt(),
);

Map<String, dynamic> _$PublicHoursToJson(PublicHours instance) =>
    <String, dynamic>{'ranges': instance.ranges, 'weekday': instance.weekday};
