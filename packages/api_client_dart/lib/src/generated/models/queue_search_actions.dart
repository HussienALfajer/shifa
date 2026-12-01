// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'queue_search_actions.g.dart';

@JsonSerializable()
class QueueSearchActions {
  const QueueSearchActions({required this.arrive});

  factory QueueSearchActions.fromJson(Map<String, Object?> json) =>
      _$QueueSearchActionsFromJson(json);

  final bool arrive;

  Map<String, Object?> toJson() => _$QueueSearchActionsToJson(this);
}
