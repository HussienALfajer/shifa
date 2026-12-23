// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'rx_template_line_input.dart';

part 'add_rx_template_request.g.dart';

@JsonSerializable()
class AddRxTemplateRequest {
  const AddRxTemplateRequest({
    required this.commandId,
    required this.lines,
    required this.name,
  });

  factory AddRxTemplateRequest.fromJson(Map<String, Object?> json) =>
      _$AddRxTemplateRequestFromJson(json);

  final String commandId;
  final List<RxTemplateLineInput> lines;
  final String name;

  Map<String, Object?> toJson() => _$AddRxTemplateRequestToJson(this);
}
