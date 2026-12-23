// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'addendum_author.dart';
import 'addendum_reason.dart';

part 'addendum.g.dart';

@JsonSerializable()
class Addendum {
  const Addendum({
    required this.at,
    required this.author,
    required this.id,
    required this.linkId,
    required this.otherReason,
    required this.reason,
    required this.text,
  });

  factory Addendum.fromJson(Map<String, Object?> json) =>
      _$AddendumFromJson(json);

  final DateTime at;
  final AddendumAuthor author;
  final String id;
  @JsonKey(includeIfNull: true)
  final String? linkId;
  @JsonKey(includeIfNull: true)
  final String? otherReason;
  final AddendumReason reason;
  final String text;

  Map<String, Object?> toJson() => _$AddendumToJson(this);
}
