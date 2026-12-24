// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'reply.dart';

part 'reply_list.g.dart';

@JsonSerializable()
class ReplyList {
  const ReplyList({required this.items});

  factory ReplyList.fromJson(Map<String, Object?> json) =>
      _$ReplyListFromJson(json);

  final List<Reply> items;

  Map<String, Object?> toJson() => _$ReplyListToJson(this);
}
