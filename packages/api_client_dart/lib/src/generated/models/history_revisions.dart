// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'history_revision.dart';

part 'history_revisions.g.dart';

@JsonSerializable()
class HistoryRevisions {
  const HistoryRevisions({required this.revisions});

  factory HistoryRevisions.fromJson(Map<String, Object?> json) =>
      _$HistoryRevisionsFromJson(json);

  final List<HistoryRevision> revisions;

  Map<String, Object?> toJson() => _$HistoryRevisionsToJson(this);
}
