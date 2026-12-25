// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'paper.dart';

part 'paper_list.g.dart';

@JsonSerializable()
class PaperList {
  const PaperList({
    required this.closed,
    required this.items,
    required this.nextCursor,
    required this.unavailable,
  });

  factory PaperList.fromJson(Map<String, Object?> json) =>
      _$PaperListFromJson(json);

  final List<String> closed;
  final List<Paper> items;
  @JsonKey(includeIfNull: true)
  final String? nextCursor;
  final List<String> unavailable;

  Map<String, Object?> toJson() => _$PaperListToJson(this);
}
