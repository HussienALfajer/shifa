// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'image_contrast.dart';

part 'signing_previews.g.dart';

@JsonSerializable()
class SigningPreviews {
  const SigningPreviews({
    required this.cleaned,
    required this.contrast,
    required this.original,
  });

  factory SigningPreviews.fromJson(Map<String, Object?> json) =>
      _$SigningPreviewsFromJson(json);

  final String cleaned;
  final ImageContrast contrast;
  final String original;

  Map<String, Object?> toJson() => _$SigningPreviewsToJson(this);
}
