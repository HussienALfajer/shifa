// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'file_opening_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

FileOpeningList _$FileOpeningListFromJson(Map<String, dynamic> json) =>
    FileOpeningList(
      items: (json['items'] as List<dynamic>)
          .map((e) => FileOpening.fromJson(e as Map<String, dynamic>))
          .toList(),
      nextCursor: json['nextCursor'] as String?,
      unavailable: (json['unavailable'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
    );

Map<String, dynamic> _$FileOpeningListToJson(FileOpeningList instance) =>
    <String, dynamic>{
      'items': instance.items,
      'nextCursor': instance.nextCursor,
      'unavailable': instance.unavailable,
    };
