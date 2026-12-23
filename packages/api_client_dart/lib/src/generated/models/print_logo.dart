// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'print_logo.g.dart';

@JsonSerializable()
class PrintLogo {
  const PrintLogo({
    required this.fileId,
    required this.height,
    required this.width,
  });

  factory PrintLogo.fromJson(Map<String, Object?> json) =>
      _$PrintLogoFromJson(json);

  final String fileId;
  final int height;
  final int width;

  Map<String, Object?> toJson() => _$PrintLogoToJson(this);
}
