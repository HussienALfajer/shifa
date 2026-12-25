// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'inbox_also.dart';
import 'inbox_event.dart';
import 'inbox_subject.dart';
import 'inbox_target.dart';

part 'inbox_item.g.dart';

@JsonSerializable()
class InboxItem {
  const InboxItem({
    required this.also,
    required this.at,
    required this.clinicName,
    required this.event,
    required this.id,
    required this.personId,
    required this.readAt,
    required this.subject,
    required this.target,
  });

  factory InboxItem.fromJson(Map<String, Object?> json) =>
      _$InboxItemFromJson(json);

  final List<InboxAlso> also;
  final DateTime at;
  @JsonKey(includeIfNull: true)
  final String? clinicName;
  final InboxEvent event;
  final String id;
  @JsonKey(includeIfNull: true)
  final String? personId;
  @JsonKey(includeIfNull: true)
  final DateTime? readAt;
  @JsonKey(includeIfNull: true)
  final InboxSubject? subject;
  @JsonKey(includeIfNull: true)
  final InboxTarget? target;

  Map<String, Object?> toJson() => _$InboxItemToJson(this);
}
