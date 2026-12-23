// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'signing_image.g.dart';

@JsonSerializable()
class SigningImage {
  const SigningImage({required this.clean, required this.fileId});

  factory SigningImage.fromJson(Map<String, Object?> json) =>
      _$SigningImageFromJson(json);

  final bool clean;
  final String fileId;

  Map<String, Object?> toJson() => _$SigningImageToJson(this);
}
