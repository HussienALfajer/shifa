// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'queue_screen.dart';

part 'queue_screen_list.g.dart';

@JsonSerializable()
class QueueScreenList {
  const QueueScreenList({required this.items});

  factory QueueScreenList.fromJson(Map<String, Object?> json) =>
      _$QueueScreenListFromJson(json);

  final List<QueueScreen> items;

  Map<String, Object?> toJson() => _$QueueScreenListToJson(this);
}
