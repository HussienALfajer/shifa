// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'page_data.dart';
import 'page_images.dart';
import 'signing_offer.dart';
import 'tooth_version.dart';

part 'teeth_preview.g.dart';

@JsonSerializable()
class TeethPreview {
  const TeethPreview({
    required this.images,
    required this.page,
    required this.signing,
    required this.versions,
  });

  factory TeethPreview.fromJson(Map<String, Object?> json) =>
      _$TeethPreviewFromJson(json);

  @JsonKey(includeIfNull: true)
  final PageImages? images;
  final PageData page;
  final SigningOffer signing;
  final List<ToothVersion> versions;

  Map<String, Object?> toJson() => _$TeethPreviewToJson(this);
}
