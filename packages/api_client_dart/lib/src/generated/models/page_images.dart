// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'print_image_url.dart';

part 'page_images.g.dart';

@JsonSerializable()
class PageImages {
  const PageImages({
    required this.logo,
    required this.signature,
    required this.stamp,
  });

  factory PageImages.fromJson(Map<String, Object?> json) =>
      _$PageImagesFromJson(json);

  @JsonKey(includeIfNull: true)
  final PrintImageUrl? logo;
  @JsonKey(includeIfNull: true)
  final PrintImageUrl? signature;
  @JsonKey(includeIfNull: true)
  final PrintImageUrl? stamp;

  Map<String, Object?> toJson() => _$PageImagesToJson(this);
}
