// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'rx_template_line_input.dart';

part 'change_rx_template_request.g.dart';

@JsonSerializable()
class ChangeRxTemplateRequest {
  const ChangeRxTemplateRequest({
    required this.expectVersion,
    required this.lines,
    required this.name,
  });

  factory ChangeRxTemplateRequest.fromJson(Map<String, Object?> json) =>
      _$ChangeRxTemplateRequestFromJson(json);

  final int expectVersion;
  final List<RxTemplateLineInput> lines;
  final String name;

  Map<String, Object?> toJson() => _$ChangeRxTemplateRequestToJson(this);
}
