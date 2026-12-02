// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'pair_queue_screen.g.dart';

@JsonSerializable()
class PairQueueScreen {
  const PairQueueScreen({required this.code});

  factory PairQueueScreen.fromJson(Map<String, Object?> json) =>
      _$PairQueueScreenFromJson(json);

  final String code;

  Map<String, Object?> toJson() => _$PairQueueScreenToJson(this);
}
