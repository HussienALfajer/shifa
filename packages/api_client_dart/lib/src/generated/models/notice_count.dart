// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'notice_count.g.dart';

@JsonSerializable()
class NoticeCount {
  const NoticeCount({required this.unread});

  factory NoticeCount.fromJson(Map<String, Object?> json) =>
      _$NoticeCountFromJson(json);

  final int unread;

  Map<String, Object?> toJson() => _$NoticeCountToJson(this);
}
