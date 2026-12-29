// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'page_data.dart';
import 'page_images.dart';

part 'offer_preview.g.dart';

@JsonSerializable()
class OfferPreview {
  const OfferPreview({required this.images, required this.page});

  factory OfferPreview.fromJson(Map<String, Object?> json) =>
      _$OfferPreviewFromJson(json);

  @JsonKey(includeIfNull: true)
  final PageImages? images;
  final PageData page;

  Map<String, Object?> toJson() => _$OfferPreviewToJson(this);
}
