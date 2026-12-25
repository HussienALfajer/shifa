// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'inbox_target_kind.dart';

part 'inbox_target.g.dart';

@JsonSerializable()
class InboxTarget {
  const InboxTarget({required this.id, required this.kind});

  factory InboxTarget.fromJson(Map<String, Object?> json) =>
      _$InboxTargetFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? id;
  final InboxTargetKind kind;

  Map<String, Object?> toJson() => _$InboxTargetToJson(this);
}
