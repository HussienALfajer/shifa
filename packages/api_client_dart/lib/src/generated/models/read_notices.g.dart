// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'read_notices.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReadNotices _$ReadNoticesFromJson(Map<String, dynamic> json) => ReadNotices(
  ids: (json['ids'] as List<dynamic>?)?.map((e) => e as String).toList(),
  upTo: json['upTo'] as String?,
);

Map<String, dynamic> _$ReadNoticesToJson(ReadNotices instance) =>
    <String, dynamic>{'ids': ?instance.ids, 'upTo': ?instance.upTo};
