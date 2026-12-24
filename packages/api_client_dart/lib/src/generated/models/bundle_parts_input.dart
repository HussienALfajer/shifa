// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'bundle_diagnosis_input.dart';
import 'bundle_follow_up.dart';
import 'rx_template_line_input.dart';

part 'bundle_parts_input.g.dart';

@JsonSerializable()
class BundlePartsInput {
  const BundlePartsInput({
    required this.advice,
    required this.diagnoses,
    required this.followUp,
    required this.lines,
  });

  factory BundlePartsInput.fromJson(Map<String, Object?> json) =>
      _$BundlePartsInputFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? advice;
  final List<BundleDiagnosisInput> diagnoses;
  @JsonKey(includeIfNull: true)
  final BundleFollowUp? followUp;
  final List<RxTemplateLineInput> lines;

  Map<String, Object?> toJson() => _$BundlePartsInputToJson(this);
}
