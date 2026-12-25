// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'online_requests_count.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OnlineRequestsCount _$OnlineRequestsCountFromJson(Map<String, dynamic> json) =>
    OnlineRequestsCount(
      count: (json['count'] as num).toInt(),
      showValue: json['show'] as bool,
    );

Map<String, dynamic> _$OnlineRequestsCountToJson(
  OnlineRequestsCount instance,
) => <String, dynamic>{'count': instance.count, 'show': instance.showValue};
