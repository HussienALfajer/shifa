// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'rx_line_content.dart';

part 'my_rx_template.g.dart';

@JsonSerializable()
class MyRxTemplate {
  const MyRxTemplate({
    required this.id,
    required this.lastUsedAt,
    required this.lines,
    required this.name,
    required this.useCount,
    required this.version,
  });

  factory MyRxTemplate.fromJson(Map<String, Object?> json) =>
      _$MyRxTemplateFromJson(json);

  final String id;
  @JsonKey(includeIfNull: true)
  final DateTime? lastUsedAt;
  final List<RxLineContent> lines;
  final String name;
  final int useCount;
  final int version;

  Map<String, Object?> toJson() => _$MyRxTemplateToJson(this);
}
