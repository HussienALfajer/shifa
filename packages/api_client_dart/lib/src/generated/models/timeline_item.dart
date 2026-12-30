// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'attachment_summary.dart';
import 'chart_visit.dart';
import 'consent_brief.dart';
import 'document_head.dart';
import 'timeline_item_kind.dart';

part 'timeline_item.g.dart';

@JsonSerializable()
class TimelineItem {
  const TimelineItem({
    required this.at,
    required this.attachment,
    required this.consent,
    required this.document,
    required this.drugs,
    required this.kind,
    required this.visit,
  });

  factory TimelineItem.fromJson(Map<String, Object?> json) =>
      _$TimelineItemFromJson(json);

  final DateTime at;
  @JsonKey(includeIfNull: true)
  final AttachmentSummary? attachment;
  @JsonKey(includeIfNull: true)
  final ConsentBrief? consent;
  @JsonKey(includeIfNull: true)
  final DocumentHead? document;
  final List<String> drugs;
  final TimelineItemKind kind;
  @JsonKey(includeIfNull: true)
  final ChartVisit? visit;

  Map<String, Object?> toJson() => _$TimelineItemToJson(this);
}
