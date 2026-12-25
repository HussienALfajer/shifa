// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'inbox_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

InboxList _$InboxListFromJson(Map<String, dynamic> json) => InboxList(
  items: (json['items'] as List<dynamic>)
      .map((e) => InboxItem.fromJson(e as Map<String, dynamic>))
      .toList(),
  nextCursor: json['nextCursor'] as String?,
  unread: (json['unread'] as num).toInt(),
);

Map<String, dynamic> _$InboxListToJson(InboxList instance) => <String, dynamic>{
  'items': instance.items,
  'nextCursor': instance.nextCursor,
  'unread': instance.unread,
};
