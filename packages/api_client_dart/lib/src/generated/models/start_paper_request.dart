// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'paper_kind.dart';

part 'start_paper_request.g.dart';

@JsonSerializable()
class StartPaperRequest {
  const StartPaperRequest({
    required this.kind,
    required this.sha256,
    required this.size,
    required this.type,
  });

  factory StartPaperRequest.fromJson(Map<String, Object?> json) =>
      _$StartPaperRequestFromJson(json);

  final PaperKind kind;
  final String sha256;
  final int size;
  final String type;

  Map<String, Object?> toJson() => _$StartPaperRequestToJson(this);
}
