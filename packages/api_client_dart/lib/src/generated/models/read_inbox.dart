// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'read_inbox.g.dart';

@JsonSerializable()
class ReadInbox {
  const ReadInbox({this.all, this.ids});

  factory ReadInbox.fromJson(Map<String, Object?> json) =>
      _$ReadInboxFromJson(json);

  @JsonKey(includeIfNull: false)
  final bool? all;
  @JsonKey(includeIfNull: false)
  final List<String>? ids;

  Map<String, Object?> toJson() => _$ReadInboxToJson(this);
}
