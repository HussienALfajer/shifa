// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'paper_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PaperList _$PaperListFromJson(Map<String, dynamic> json) => PaperList(
  closed: (json['closed'] as List<dynamic>).map((e) => e as String).toList(),
  items: (json['items'] as List<dynamic>)
      .map((e) => Paper.fromJson(e as Map<String, dynamic>))
      .toList(),
  nextCursor: json['nextCursor'] as String?,
  unavailable: (json['unavailable'] as List<dynamic>)
      .map((e) => e as String)
      .toList(),
);

Map<String, dynamic> _$PaperListToJson(PaperList instance) => <String, dynamic>{
  'closed': instance.closed,
  'items': instance.items,
  'nextCursor': instance.nextCursor,
  'unavailable': instance.unavailable,
};
