// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'test_queue_screen.g.dart';

@JsonSerializable()
class TestQueueScreen {
  const TestQueueScreen({this.sound});

  factory TestQueueScreen.fromJson(Map<String, Object?> json) =>
      _$TestQueueScreenFromJson(json);

  @JsonKey(includeIfNull: false)
  final bool? sound;

  Map<String, Object?> toJson() => _$TestQueueScreenToJson(this);
}
