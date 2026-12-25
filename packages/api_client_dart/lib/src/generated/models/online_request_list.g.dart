// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'online_request_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OnlineRequestList _$OnlineRequestListFromJson(Map<String, dynamic> json) =>
    OnlineRequestList(
      items: (json['items'] as List<dynamic>)
          .map((e) => OnlineRequest.fromJson(e as Map<String, dynamic>))
          .toList(),
      nextCursor: json['nextCursor'] as String?,
    );

Map<String, dynamic> _$OnlineRequestListToJson(OnlineRequestList instance) =>
    <String, dynamic>{
      'items': instance.items,
      'nextCursor': instance.nextCursor,
    };
