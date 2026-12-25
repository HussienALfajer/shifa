// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'inbox_item.dart';

part 'inbox_list.g.dart';

@JsonSerializable()
class InboxList {
  const InboxList({
    required this.items,
    required this.nextCursor,
    required this.unread,
  });

  factory InboxList.fromJson(Map<String, Object?> json) =>
      _$InboxListFromJson(json);

  final List<InboxItem> items;
  @JsonKey(includeIfNull: true)
  final String? nextCursor;
  final int unread;

  Map<String, Object?> toJson() => _$InboxListToJson(this);
}
