// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'section_copied_from.g.dart';

@JsonSerializable()
class SectionCopiedFrom {
  const SectionCopiedFrom({
    required this.doctorName,
    required this.signedAt,
    required this.visitId,
  });

  factory SectionCopiedFrom.fromJson(Map<String, Object?> json) =>
      _$SectionCopiedFromFromJson(json);

  final String doctorName;
  final DateTime signedAt;
  final String visitId;

  Map<String, Object?> toJson() => _$SectionCopiedFromToJson(this);
}
