// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'read_notices.g.dart';

@JsonSerializable()
class ReadNotices {
  const ReadNotices({this.ids, this.upTo});

  factory ReadNotices.fromJson(Map<String, Object?> json) =>
      _$ReadNoticesFromJson(json);

  @JsonKey(includeIfNull: false)
  final List<String>? ids;
  @JsonKey(includeIfNull: false)
  final String? upTo;

  Map<String, Object?> toJson() => _$ReadNoticesToJson(this);
}
