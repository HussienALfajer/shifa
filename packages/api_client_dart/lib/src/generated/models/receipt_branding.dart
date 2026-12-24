// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'print_image_url.dart';

part 'receipt_branding.g.dart';

@JsonSerializable()
class ReceiptBranding {
  const ReceiptBranding({required this.logo, required this.printedName});

  factory ReceiptBranding.fromJson(Map<String, Object?> json) =>
      _$ReceiptBrandingFromJson(json);

  @JsonKey(includeIfNull: true)
  final PrintImageUrl? logo;
  final String printedName;

  Map<String, Object?> toJson() => _$ReceiptBrandingToJson(this);
}
