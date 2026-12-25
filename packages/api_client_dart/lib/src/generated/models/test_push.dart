// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'test_push.g.dart';

@JsonSerializable()
class TestPush {
  const TestPush({required this.messageId, required this.sentAt});

  factory TestPush.fromJson(Map<String, Object?> json) =>
      _$TestPushFromJson(json);

  final String messageId;
  final DateTime sentAt;

  Map<String, Object?> toJson() => _$TestPushToJson(this);
}
