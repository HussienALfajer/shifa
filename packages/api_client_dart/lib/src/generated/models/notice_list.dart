// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'notice.dart';

part 'notice_list.g.dart';

@JsonSerializable()
class NoticeList {
  const NoticeList({required this.items, required this.nextCursor});

  factory NoticeList.fromJson(Map<String, Object?> json) =>
      _$NoticeListFromJson(json);

  final List<Notice> items;
  @JsonKey(includeIfNull: true)
  final String? nextCursor;

  Map<String, Object?> toJson() => _$NoticeListToJson(this);
}
