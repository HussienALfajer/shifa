// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'home_branch_queue.g.dart';

@JsonSerializable()
class HomeBranchQueue {
  const HomeBranchQueue({required this.done, required this.waiting});

  factory HomeBranchQueue.fromJson(Map<String, Object?> json) =>
      _$HomeBranchQueueFromJson(json);

  final int done;
  final int waiting;

  Map<String, Object?> toJson() => _$HomeBranchQueueToJson(this);
}
