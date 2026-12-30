// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'document_mark_kind.dart';

part 'document_mark.g.dart';

@JsonSerializable()
class DocumentMark {
  const DocumentMark({
    required this.cancelledAt,
    required this.kind,
    required this.printedAt,
    required this.withdrawnOn,
  });

  factory DocumentMark.fromJson(Map<String, Object?> json) =>
      _$DocumentMarkFromJson(json);

  @JsonKey(includeIfNull: true)
  final DateTime? cancelledAt;
  final DocumentMarkKind kind;
  @JsonKey(includeIfNull: true)
  final DateTime? printedAt;
  @JsonKey(includeIfNull: true)
  final String? withdrawnOn;

  Map<String, Object?> toJson() => _$DocumentMarkToJson(this);
}
