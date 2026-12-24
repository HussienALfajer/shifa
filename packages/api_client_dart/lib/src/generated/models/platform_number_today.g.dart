// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'platform_number_today.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlatformNumberToday _$PlatformNumberTodayFromJson(Map<String, dynamic> json) =>
    PlatformNumberToday(
      hidden: (json['hidden'] as num).toInt(),
      incomplete: (json['incomplete'] as num).toInt(),
      verified: (json['verified'] as num).toInt(),
    );

Map<String, dynamic> _$PlatformNumberTodayToJson(
  PlatformNumberToday instance,
) => <String, dynamic>{
  'hidden': instance.hidden,
  'incomplete': instance.incomplete,
  'verified': instance.verified,
};
