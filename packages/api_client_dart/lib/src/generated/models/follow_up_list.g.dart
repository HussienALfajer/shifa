// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'follow_up_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

FollowUpList _$FollowUpListFromJson(Map<String, dynamic> json) => FollowUpList(
  eventOn: json['eventOn'] as bool,
  items: (json['items'] as List<dynamic>)
      .map((e) => UnbookedFollowUp.fromJson(e as Map<String, dynamic>))
      .toList(),
  nextCursor: json['nextCursor'] as String?,
  total: (json['total'] as num).toInt(),
);

Map<String, dynamic> _$FollowUpListToJson(FollowUpList instance) =>
    <String, dynamic>{
      'eventOn': instance.eventOn,
      'items': instance.items,
      'nextCursor': instance.nextCursor,
      'total': instance.total,
    };
