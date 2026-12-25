// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'chart_file.dart';
import 'chart_file_why.dart';
import 'linked_clinic.dart';

part 'chart_link.g.dart';

@JsonSerializable()
class ChartLink {
  const ChartLink({
    required this.clinic,
    required this.consentAt,
    required this.file,
    required this.id,
    required this.since,
    required this.why,
  });

  factory ChartLink.fromJson(Map<String, Object?> json) =>
      _$ChartLinkFromJson(json);

  final LinkedClinic clinic;
  @JsonKey(includeIfNull: true)
  final DateTime? consentAt;
  final ChartFile file;
  final String id;
  final DateTime since;
  @JsonKey(includeIfNull: true)
  final ChartFileWhy? why;

  Map<String, Object?> toJson() => _$ChartLinkToJson(this);
}
