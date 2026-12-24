// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'print_document_request.g.dart';

@JsonSerializable()
class PrintDocumentRequest {
  const PrintDocumentRequest({required this.commandId});

  factory PrintDocumentRequest.fromJson(Map<String, Object?> json) =>
      _$PrintDocumentRequestFromJson(json);

  final String commandId;

  Map<String, Object?> toJson() => _$PrintDocumentRequestToJson(this);
}
