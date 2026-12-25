// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'public_free_time.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PublicFreeTime _$PublicFreeTimeFromJson(Map<String, dynamic> json) =>
    PublicFreeTime(
      days: (json['days'] as List<dynamic>)
          .map((e) => PublicFreeDay.fromJson(e as Map<String, dynamic>))
          .toList(),
      nearest: NextFree.fromJson(json['nearest'] as Map<String, dynamic>),
      needsApproval: json['needsApproval'] as bool,
      searchedUntil: json['searchedUntil'] as PublicDay,
      timeZone: json['timeZone'] as String,
    );

Map<String, dynamic> _$PublicFreeTimeToJson(PublicFreeTime instance) =>
    <String, dynamic>{
      'days': instance.days,
      'nearest': instance.nearest,
      'needsApproval': instance.needsApproval,
      'searchedUntil': instance.searchedUntil,
      'timeZone': instance.timeZone,
    };
