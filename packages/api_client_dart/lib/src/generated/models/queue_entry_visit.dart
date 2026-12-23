// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'visit_state.dart';

part 'queue_entry_visit.g.dart';

@JsonSerializable()
class QueueEntryVisit {
  const QueueEntryVisit({
    required this.hasVitals,
    required this.id,
    required this.state,
  });

  factory QueueEntryVisit.fromJson(Map<String, Object?> json) =>
      _$QueueEntryVisitFromJson(json);

  final bool hasVitals;
  final String id;
  final VisitState state;

  Map<String, Object?> toJson() => _$QueueEntryVisitToJson(this);
}
