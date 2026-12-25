// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'read_inbox.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReadInbox _$ReadInboxFromJson(Map<String, dynamic> json) => ReadInbox(
  all: json['all'] as bool?,
  ids: (json['ids'] as List<dynamic>?)?.map((e) => e as String).toList(),
);

Map<String, dynamic> _$ReadInboxToJson(ReadInbox instance) => <String, dynamic>{
  'all': ?instance.all,
  'ids': ?instance.ids,
};
