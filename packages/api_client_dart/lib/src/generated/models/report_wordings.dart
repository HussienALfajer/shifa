// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'platform_list_state.dart';
import 'report_wording.dart';

part 'report_wordings.g.dart';

@JsonSerializable()
class ReportWordings {
  const ReportWordings({required this.items, required this.listState});

  factory ReportWordings.fromJson(Map<String, Object?> json) =>
      _$ReportWordingsFromJson(json);

  final List<ReportWording> items;
  final PlatformListState listState;

  Map<String, Object?> toJson() => _$ReportWordingsToJson(this);
}
