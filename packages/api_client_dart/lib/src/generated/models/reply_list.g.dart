// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'reply_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReplyList _$ReplyListFromJson(Map<String, dynamic> json) => ReplyList(
  items: (json['items'] as List<dynamic>)
      .map((e) => Reply.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$ReplyListToJson(ReplyList instance) => <String, dynamic>{
  'items': instance.items,
};
