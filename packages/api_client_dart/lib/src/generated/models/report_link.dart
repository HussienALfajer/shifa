// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'report_link_kind.dart';

part 'report_link.g.dart';

@JsonSerializable()
class ReportLink {
  const ReportLink({required this.id, required this.kind});

  factory ReportLink.fromJson(Map<String, Object?> json) =>
      _$ReportLinkFromJson(json);

  final String id;
  final ReportLinkKind kind;

  Map<String, Object?> toJson() => _$ReportLinkToJson(this);
}
