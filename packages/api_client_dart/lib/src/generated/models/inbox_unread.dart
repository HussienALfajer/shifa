// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'inbox_unread.g.dart';

@JsonSerializable()
class InboxUnread {
  const InboxUnread({required this.unread});

  factory InboxUnread.fromJson(Map<String, Object?> json) =>
      _$InboxUnreadFromJson(json);

  final int unread;

  Map<String, Object?> toJson() => _$InboxUnreadToJson(this);
}
