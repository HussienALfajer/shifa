// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'bundle_preview_advice.g.dart';

@JsonSerializable()
class BundlePreviewAdvice {
  const BundlePreviewAdvice({
    required this.already,
    required this.fits,
    required this.text,
  });

  factory BundlePreviewAdvice.fromJson(Map<String, Object?> json) =>
      _$BundlePreviewAdviceFromJson(json);

  final bool already;
  final bool fits;
  final String text;

  Map<String, Object?> toJson() => _$BundlePreviewAdviceToJson(this);
}
